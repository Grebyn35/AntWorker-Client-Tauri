//! The sender: the one module of the shell that sends every request to the API, and holds the
//! API's address that the app was built for (ARCH-03). The window sends an operation of the copy
//! of the contract through the command [`send`] (ARCH-04), which ends for the window as the
//! answer or as a [`SendFailure`] (ARCH-05), after the tries of [`tries`], and after the answers
//! that the sender asks for ([`Answers`]), with which it may send the request again once.

mod address;
mod answer;
mod answered;
mod cleared;
mod device_tokens;
mod held;
mod installation;
mod session;
mod store;
mod telemetry;
mod tries;
mod unanswered;

use std::future::{Future, poll_fn};
use std::path::PathBuf;
use std::pin::{Pin, pin};
use std::sync::{Arc, OnceLock};
use std::task::Poll;
use std::time::{Duration, SystemTime};

use reqwest::header::{AUTHORIZATION, CONTENT_TYPE, HeaderName, HeaderValue, IF_MATCH};
use reqwest::redirect::Policy;
use rustls::ClientConfig;
use rustls_platform_verifier::BuilderVerifierExt;
use serde::de::Error as _;
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager, Runtime, Url};
use zeroize::Zeroizing;

use super::answers::{Answers, Stamp};
use super::device::Device;
use super::failure::FailureKind;
use super::log::Log;
use super::telemetry::Telemetry;
use crate::contract::operations::{OPERATIONS, Operation, OperationAccess};
use crate::contract::requests::{AnswerBody, OperationRequest};
use crate::contract::{FromObject, Secret};

pub use answer::Refusal;
pub use session::{Ending, TimeLeft};

use address::{is_loopback, method, url};
use answer::{Success, Unread};
use cleared::ClearedBuffer;
use device_tokens::DeviceTokens;
use held::DeviceFields;
use installation::Installation;
use session::Session;
use store::Store;
use tries::Keys;
use unanswered::{NoAnswer, Unanswered, unanswered};

/// The most bytes of the body of an answer that the sender reads into memory (SEC-18): an answer
/// whose body is longer is no answer that the copy of the contract documents.
pub const ANSWER_BOUND: usize = 4 * 1024 * 1024;

/// How long the sender waits for an answer, from the start of a request's first try to the end
/// of the answer's body, before the request ends with no answer, and with no further try.
pub const ANSWER_WAIT: Duration = Duration::from_secs(30);

/// The header that carries the key of a request of an operation that takes one (SHELL-038).
const IDEMPOTENCY_KEY: HeaderName = HeaderName::from_static("idempotency-key");

/// The area's settings in the build's settings, `plugins.shell`.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Settings {
    /// The API's address, which the path of each request follows.
    pub api: Url,
}

/// An answer that is no problem, as the window gets it: the operation's name, the status, the
/// body that the copy of the contract documents for the status (ARCH-05), and the entity tag of
/// the answer's `ETag`, where the copy documents that header for the status and the answer
/// carries one (ARCH-13). The window doesn't get the time of the answer's `date`, which the sender
/// keeps the time left of the session's access token by (SHELL-053).
#[derive(Debug, Clone, Serialize)]
pub struct OperationAnswer {
    operation: &'static str,
    status: u16,
    body: AnswerBody,
    #[serde(skip_serializing_if = "Option::is_none")]
    etag: Option<String>,
    #[serde(skip)]
    date: Option<SystemTime>,
}

impl OperationAnswer {
    /// The answer's body, as the type that the copy of the contract gives its status.
    #[must_use]
    pub fn into_body(self) -> AnswerBody {
        self.body
    }
}

impl Success for OperationAnswer {
    fn status(&self) -> u16 {
        self.status
    }
}

/// How a request that the window sent ends where it doesn't succeed: one of the four kinds of
/// ARCH-05.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum SendFailure {
    /// A refusal: an answer of 400 or more whose body is a problem, and whose `Retry-After`,
    /// where it has one, is a number of seconds ([`answer::read`]).
    Refusal(Refusal),
    /// No answer: the request reached no API, or its answer never came, as where the shell
    /// couldn't make its last try, the try reached no API or got no answer, or its answer didn't
    /// end within [`ANSWER_WAIT`].
    NoAnswer,
    /// An answer that is neither a refusal nor a success that the copy of the contract documents
    /// for the operation, which [`answer`] says the forms of.
    Undocumented,
    /// A general refusal, by its code, that an area answered ([`Answers`]), or that came for a
    /// session that has ended since, of which nothing more comes (SHELL-044, SHELL-045).
    Answered {
        /// The refusal's code.
        code: &'static str,
    },
}

/// A request that the window sends: a request of [`OperationRequest`], but for one of
/// `POST /v1/sessions/refresh`, which `startup` alone sends (SHELL-021, ADR-0034). It is read
/// from an object alone ([`FromObject`]).
pub struct WindowRequest(OperationRequest);

impl<'de> Deserialize<'de> for WindowRequest {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let FromObject(request) = FromObject::<OperationRequest>::deserialize(deserializer)?;
        if matches!(request, OperationRequest::PostV1SessionsRefresh { .. }) {
            return Err(D::Error::custom(
                "the window sends no request of `POST /v1/sessions/refresh`, which `startup` alone sends",
            ));
        }
        Ok(Self(request))
    }
}

/// A request as the sender sends it: its operation, what its body is made of, its parts as JSON,
/// its key, where the operation takes one, and what reads its answer as a success or a failure.
struct Sent<'a, T> {
    operation: &'static Operation,
    body: Body<'a>,
    parts: &'a Value,
    key: Option<&'a str>,
    read: fn(&'static Operation, &answer::Answered) -> Result<T, Unread>,
}

/// What the body of a request that the sender sends is made of.
#[derive(Clone, Copy)]
enum Body<'a> {
    /// A request of [`OperationRequest`], with the fields that the sender adds of the device,
    /// where the operation takes them.
    Request {
        request: &'a OperationRequest,
        fields: Option<&'a DeviceFields>,
    },
    /// A batch of the shell's telemetry, as the bytes of its body.
    Batch(&'a [u8]),
}

/// How a request ended, and the stamp of the tokens whose access token its last try carried,
/// where it carried one.
type Attempted<T> = (Result<T, Unread>, Option<Stamp>);

/// The one module of the shell that sends requests to the API (ARCH-03).
pub struct Sender {
    client: reqwest::Client,
    address: Url,
    session: Session,
    device_tokens: DeviceTokens,
    installation: Installation,
    keys: Keys,
    /// The answers that the sender asks for, which the shell's composition file gives it as the
    /// app starts, before the window opens ([`Sender::answer_with`]).
    answers: OnceLock<Arc<dyn Answers>>,
    /// The shell's telemetry, which holds the span and the measure of each try of a request of
    /// [`Body::Request`] (SHELL-047).
    telemetry: Arc<Telemetry>,
}

impl Sender {
    /// A sender of requests to the API at `address`, for the app `app`, by its identifier, on
    /// `device`, whose store of secrets keeps the session's tokens and the device tokens, and
    /// whose device store, in `data_dir` where the system names it, keeps the installation's ID,
    /// which tells `telemetry` of the session's tokens and of the requests. Its connections check a
    /// server's certificate as the system does, with ring's cryptography (SEC-06, SEC-13), go
    /// through the proxy that the system names but to a loopback address (ADR-0025), and follow
    /// no redirect.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system's certificates can't be read, the
    /// client can't be made, or the system starts no thread for the writer of the store.
    pub fn new(
        address: Url,
        app: String,
        data_dir: Option<PathBuf>,
        device: Arc<dyn Device>,
        log: Arc<Log>,
        telemetry: Arc<Telemetry>,
    ) -> Result<Self, FailureKind> {
        #[expect(
            deprecated,
            reason = "SEC-13 holds TLS to ring, whose provider rustls deprecates as it has no post-quantum key exchange"
        )]
        let provider = Arc::new(rustls::crypto::ring::default_provider());
        let tls = ClientConfig::builder_with_provider(provider)
            .with_safe_default_protocol_versions()
            .map_err(|error| FailureKind::of(&error))?
            .with_platform_verifier()
            .map_err(|error| FailureKind::of(&error))?
            .with_no_client_auth();
        let mut builder = reqwest::Client::builder()
            .tls_backend_preconfigured(tls)
            .redirect(Policy::none());
        if is_loopback(&address) {
            builder = builder.no_proxy();
        }
        let client = builder.build().map_err(|error| FailureKind::of(&error))?;
        let store =
            Store::start(app, device, log).map_err(|error| FailureKind::of(&error.kind()))?;
        Ok(Self {
            client,
            address,
            session: Session::new(store.clone(), Arc::clone(&telemetry)),
            device_tokens: DeviceTokens::new(store),
            installation: Installation::new(data_dir),
            keys: Keys::default(),
            answers: OnceLock::new(),
            telemetry,
        })
    }

    /// Gives the sender `answers`, which it asks for from then on. Where it was given answers
    /// already, it keeps those.
    pub fn answer_with(&self, answers: Arc<dyn Answers>) {
        let _kept = self.answers.set(answers);
    }

    /// The stamp of the session's tokens that the sender keeps, where it keeps any, once it has
    /// read the store of secrets (SHELL-030).
    pub async fn session(&self, device: &Arc<dyn Device>, log: &Arc<Log>) -> Option<Stamp> {
        self.session.read(device, log).await;
        self.session.stamp()
    }

    /// What tells of the time that the access token of the session's tokens that the sender keeps
    /// has left, where an answer gave it, from its value now on (SHELL-053).
    pub fn time_left(&self) -> tokio::sync::watch::Receiver<Option<TimeLeft>> {
        self.session.time_left()
    }

    /// Ends the session where the sender keeps the tokens of `stamp`, with each key that it keeps
    /// (SHELL-038), and says what it did (STARTUP-007).
    pub fn end_session(&self, stamp: Stamp) -> Ending {
        let ending = self.session.end_of(stamp);
        if ending == Ending::Ended {
            self.keys.clear();
        }
        ending
    }

    /// Sends `request`, and reads its answer, as [`Sender::attempt`] does, and where its last try
    /// was refused with a code of [`Asked`](super::Asked), goes on as [`Sender::answered`] says, all through
    /// `device`. The keys keep the key that [`Keys::keep`] says, the shell keeps what
    /// [`Sender::take_held`] says of the answer, and the telemetry what [`Sender::noted`] says.
    async fn send(
        &self,
        request: &OperationRequest,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> Result<OperationAnswer, SendFailure> {
        let Some((operation, parts)) = parts(request) else {
            return Err(SendFailure::Undocumented);
        };
        self.session.read(device, log).await;
        self.device_tokens.read(device, log).await;
        let fields = match request {
            OperationRequest::PostV1Sessions { .. }
            | OperationRequest::PostV1SessionsProvider { .. }
            | OperationRequest::PostV1Users { .. } => Some(DeviceFields {
                id: self.installation.id(log).await,
                name: installation::device_name(device, log).await,
            }),
            _ => None,
        };
        let key = operation
            .idempotency_key
            .then(|| self.keys.take(operation, &parts));
        let sent = Sent {
            operation,
            body: Body::Request {
                request,
                fields: fields.as_ref(),
            },
            parts: &parts,
            key: key.as_deref(),
            read: answer::read,
        };
        let attempted = self.attempt(&sent, device, log).await;
        let (ended, carried) = self.answered(&sent, attempted, device, log).await;
        if let Some(key) = key {
            self.keys.keep(operation, &parts, key, &ended);
        }
        let mut ended = ended?;
        self.take_held(operation, request, &mut ended, (carried, device.now()), log);
        self.noted(&ended);
        Ok(ended)
    }

    /// Sends `sent`, and reads its answer as `sent` reads it, in as many tries as [`tries::again`]
    /// says, each with the key of `sent`, all within [`ANSWER_WAIT`] of the first try's start,
    /// through `device`. The log gets the line of each try that [`answer::log`] says, and the
    /// telemetry each try that [`Sender::tried`] says.
    async fn attempt<T: Success>(
        &self,
        sent: &Sent<'_, T>,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> Attempted<T> {
        let operation = sent.operation;
        let mut deadline = device.wait(ANSWER_WAIT);
        let mut tried = 1;
        loop {
            let carried = (operation.access != OperationAccess::Public)
                .then(|| self.session.access_token())
                .flatten();
            let token = carried.as_ref().map(|(token, _)| token);
            let stamp = carried.as_ref().map(|(_, stamp)| *stamp);
            let started = device.now();
            let Some(exchanged) = within(self.exchange(sent, token), deadline.as_mut()).await
            else {
                let ended = Err(Unread::NoAnswer(FailureKind::of(&Unanswered::Waited)));
                answer::log(log, sent, tried, &ended, None);
                self.tried(sent, (started, device.now()), tried, &ended, None);
                return (ended, stamp);
            };
            let (ended, traced, link, unconnected) = match exchanged {
                Ok(answered) => (
                    (sent.read)(operation, &answered),
                    answer::trace_id(&answered.headers),
                    answer::link(&answered.headers),
                    false,
                ),
                Err(NoAnswer::Unconnected) => (
                    Err(Unread::NoAnswer(FailureKind::of(&Unanswered::Connect))),
                    None,
                    None,
                    true,
                ),
                Err(NoAnswer::Lost(kind)) => (Err(Unread::NoAnswer(kind)), None, None, false),
                Err(NoAnswer::Unsent(kind)) => (Err(Unread::Unsent(kind)), None, None, false),
            };
            answer::log(log, sent, tried, &ended, traced.as_deref());
            self.tried(sent, (started, device.now()), tried, &ended, link);
            let Some(wait) = tries::again(operation, &ended, unconnected, tried, device.as_ref())
            else {
                return (ended, stamp);
            };
            if within(device.wait(wait), deadline.as_mut()).await.is_none() {
                return (ended, stamp);
            }
            tried += 1;
        }
    }

    /// Sends a try of the request `sent`, with its key as its `Idempotency-Key` where it has one,
    /// and with `token` as its access token where it has one, and reads its answer's status, its
    /// headers and at most [`ANSWER_BOUND`] bytes of its body. The try is [`NoAnswer::Unsent`]
    /// where it can't be made: where the address can hold no path, the body can't be written as
    /// JSON, or a header can't hold its value, as the access token, the window's `if_match` or
    /// the key.
    async fn exchange<T>(
        &self,
        sent: &Sent<'_, T>,
        token: Option<&Secret>,
    ) -> Result<answer::Answered, NoAnswer> {
        let (operation, parts, key) = (sent.operation, sent.parts, sent.key);
        let url = url(&self.address, operation, parts)?;
        let body = match sent.body {
            Body::Request { request, fields } => self.body(operation, request, parts, fields)?,
            Body::Batch(batch) => Some(batch.to_vec()),
        };
        let mut request = self.client.request(method(operation.method), url);
        if let (Some(media), Some(body)) = (operation.body.first(), body) {
            request = request
                .header(CONTENT_TYPE, HeaderValue::from_static(media))
                .body(body);
        }
        if let Some(token) = token {
            request = request.header(AUTHORIZATION, bearer(token)?);
        }
        if let Some(etag) = parts.get("if_match").and_then(Value::as_str) {
            let etag = HeaderValue::from_str(etag).map_err(|error| FailureKind::of(&error))?;
            request = request.header(IF_MATCH, etag);
        }
        if let Some(key) = key {
            let key = HeaderValue::from_str(key).map_err(|error| FailureKind::of(&error))?;
            request = request.header(IDEMPOTENCY_KEY, key);
        }
        let mut response = request.send().await.map_err(|error| unanswered(&error))?;
        let mut body = ClearedBuffer::default();
        let mut long = false;
        while let Some(chunk) = response.chunk().await.map_err(|error| unanswered(&error))? {
            if body.len() + chunk.len() > ANSWER_BOUND {
                long = true;
                break;
            }
            body.push(&chunk);
        }
        Ok(answer::Answered {
            status: response.status().as_u16(),
            headers: response.headers().clone(),
            body: (!long).then(|| body.bytes()),
        })
    }
}

/// Sends the operation of `request` to the API, as [`Sender`] does, and gives the window its
/// answer, or its failure (ARCH-05). Tauri reads `request` as [`WindowRequest`] says.
///
/// # Errors
///
/// Fails as [`SendFailure`] says.
#[tauri::command]
pub async fn send<R: Runtime>(
    app: AppHandle<R>,
    request: WindowRequest,
) -> Result<OperationAnswer, SendFailure> {
    send_of(&app, &request.0).await
}

/// Sends `request` through the app's sender, as [`Sender`] does, and gives its answer, or its
/// failure, which an area's part of the shell sends through the area's index file (ARCH-03).
///
/// # Errors
///
/// Fails as [`SendFailure`] says.
pub async fn send_of<R: Runtime>(
    app: &AppHandle<R>,
    request: &OperationRequest,
) -> Result<OperationAnswer, SendFailure> {
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    app.state::<Sender>().send(request, &device, &log).await
}

/// The operation that `request` names, and its parts as JSON: its `path`, `query`, `body` and
/// `if_match`, where it has them. `None` where the request can't be written as JSON, or names
/// no operation of the copy, which no request that the window's command parsed does.
fn parts(request: &OperationRequest) -> Option<(&'static Operation, Value)> {
    let parts = serde_json::to_value(request).ok()?;
    let name = parts.get("operation").and_then(Value::as_str)?;
    let operation = OPERATIONS.iter().find(|operation| operation.name == name)?;
    Some((operation, parts))
}

/// The value of the header `Authorization` that carries `token` (SHELL-028), which marks itself
/// as sensitive, so that no debug form of it prints the token. Its text is written into a buffer
/// of its whole length, so that no growth of it leaves a copy of the token that nothing clears.
fn bearer(token: &Secret) -> Result<HeaderValue, FailureKind> {
    const BEARER: &str = "Bearer ";
    let mut text = Zeroizing::new(String::with_capacity(BEARER.len() + token.text().len()));
    text.push_str(BEARER);
    text.push_str(token.text());
    let mut value = HeaderValue::from_str(&text).map_err(|error| FailureKind::of(&error))?;
    value.set_sensitive(true);
    Ok(value)
}

/// Completes as `future` does, or with `None` once `deadline` has passed, whichever is first.
async fn within<F: Future>(
    future: F,
    mut deadline: Pin<&mut (dyn Future<Output = ()> + Send)>,
) -> Option<F::Output> {
    let mut future = pin!(future);
    poll_fn(|context| match future.as_mut().poll(context) {
        Poll::Ready(output) => Poll::Ready(Some(output)),
        Poll::Pending => deadline.as_mut().poll(context).map(|()| None),
    })
    .await
}
