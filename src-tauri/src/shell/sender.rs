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
mod download;
mod exchange;
mod held;
mod installation;
mod patience;
mod picture;
mod public_file;
mod served;
mod session;
mod store;
mod stream;
mod telemetry;
mod tries;
mod unanswered;
mod upload;
mod user_agent;

use std::future::{Future, poll_fn};
use std::pin::{Pin, pin};
use std::sync::{Arc, OnceLock};
use std::task::Poll;
use std::time::{Duration, SystemTime};

use reqwest::redirect::Policy;
use rustls::ClientConfig;
use rustls_platform_verifier::BuilderVerifierExt;
use serde::de::Error as _;
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager, Runtime, Url};

use super::answers::{Answers, Stamp};
use super::device::Device;
use super::device_store::DeviceStore;
use super::failure::FailureKind;
use super::log::Log;
use super::pages::Pages;
use super::telemetry::Telemetry;
use crate::contract::FromObject;
use crate::contract::operations::{OPERATIONS, Operation, OperationAccess};
use crate::contract::requests::{AnswerBody, OperationRequest};

pub use answer::Refusal;
pub use download::{Partial, Undownloaded};
pub use picture::PicturePath;
pub use public_file::PublicFile;
pub use session::{Ending, TimeLeft};
pub use stream::{Next, Stream};
pub use upload::UploadFile;
pub use user_agent::ThisApp;

pub(super) use address::is_loopback;
use answer::{Success, Unread};
use device_tokens::DeviceTokens;
use held::DeviceFields;
use patience::Patience;
use session::Session;
use store::Store;
use telemetry::Traced;
use tries::Keys;
use unanswered::{NoAnswer, Unanswered};

/// The most bytes of the body of an answer that the sender reads into memory (SEC-18): an answer
/// whose body is longer is no answer that the copy of the contract documents.
pub const ANSWER_BOUND: usize = 4 * 1024 * 1024;

/// How long the sender waits for an answer, from the start of a request's first try to the end
/// of the answer's body, or to the end of its head for the open of the stream, whose body is the
/// stream's, and for a download, whose body is a file's (SHELL-024), before the request ends with no
/// answer, and with no further try. An upload ends as [`patience::FILE_WAIT`] says.
pub const ANSWER_WAIT: Duration = Duration::from_secs(30);

/// The area's settings in the build's settings, `plugins.shell`.
#[derive(Deserialize)]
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
#[derive(Serialize)]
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
#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum SendFailure {
    /// A refusal: an answer of 400 or more whose body is a problem, and whose `Retry-After`,
    /// where it has one, is a number of seconds ([`answer::read`]).
    Refusal(Refusal),
    /// No answer: the request reached no API, or its answer never came, as where the shell
    /// couldn't make its last try, the try reached no API or got no answer, or its answer, or the
    /// head of the stream's or of a download's, didn't end within [`ANSWER_WAIT`], or nothing of an
    /// upload's file went for as long as [`patience::FILE_WAIT`] says.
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
    read: &'a Reads<'a, T>,
}

/// What reads the answer to a request of an operation as a success or a failure.
type Reads<'a, T> =
    dyn Fn(&'static Operation, answer::Answered) -> Result<T, Unread> + Send + Sync + 'a;

/// What the body of a request that the sender sends is made of.
enum Body<'a> {
    /// A request of [`OperationRequest`], with the fields that the sender adds of the device,
    /// where the operation takes them.
    Request {
        request: &'a OperationRequest,
        fields: Option<&'a DeviceFields>,
    },
    /// A batch of the shell's telemetry, as the bytes of its body, which the telemetry sent for the
    /// tokens of the stamp.
    Batch(&'a [u8], Stamp),
    /// The bytes of a file that the person chose.
    File(&'a Arc<UploadFile>),
    /// No body, as the stream's open, which the shell sends of itself, and the request of a picture and
    /// of a download have.
    Empty,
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
    /// The device store, which keeps the installation's ID (SHELL-033).
    device_store: Arc<DeviceStore>,
    keys: Keys,
    /// The answers that the sender asks for, and tells of the refusals that they answer by
    /// themselves, which the shell's composition file gives it as the app starts, before the
    /// window opens ([`Sender::answer_with`]).
    answers: OnceLock<Arc<dyn Answers>>,
    /// The shell's telemetry, which holds the span and the measure of each try of a request but
    /// a try of a batch of the telemetry, the open of the stream among them (SHELL-047).
    telemetry: Arc<Telemetry>,
    /// The last capabilities that the sender read, for the pages that open elsewhere (SHELL-072,
    /// SHELL-142).
    pages: Pages,
}

impl Sender {
    /// A sender of requests to the API at `address`, for the app `app`, which each request names
    /// (SHELL-153), on `device`, whose store of secrets keeps the session's tokens and the device
    /// tokens, and whose device store `device_store` keeps the installation's ID,
    /// which tells `telemetry` of the session's tokens and of the requests. Its connections check a
    /// server's certificate as the system does, with ring's cryptography (SEC-06, SEC-13), connect
    /// to a loopback address through no proxy, as the `shell` spec's Design says, and follow no
    /// redirect.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system's certificates can't be read, the
    /// client can't be made, or the system starts no thread for the writer of the store.
    pub fn new(
        address: Url,
        app: ThisApp<'_>,
        device_store: Arc<DeviceStore>,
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
            .user_agent(app.user_agent())
            .redirect(Policy::none());
        if is_loopback(&address) {
            builder = builder.no_proxy();
        }
        let client = builder.build().map_err(|error| FailureKind::of(&error))?;
        let store = Store::start(app.identifier, device, log)
            .map_err(|error| FailureKind::of(&error.kind()))?;
        Ok(Self {
            client,
            address,
            session: Session::new(store.clone(), Arc::clone(&telemetry)),
            device_tokens: DeviceTokens::new(store),
            device_store,
            keys: Keys::default(),
            answers: OnceLock::new(),
            telemetry,
            pages: Pages::default(),
        })
    }

    /// What the last capabilities that the sender read say of the pages that open elsewhere
    /// (SHELL-072, SHELL-142).
    pub const fn pages(&self) -> &Pages {
        &self.pages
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

    /// What tells of the stamp of the session's tokens that the sender keeps, where it keeps any,
    /// at each change of them, from its value now on: the newest stamp alone
    /// ([`Stamp::kept_none_since`]).
    pub fn tokens(&self) -> tokio::sync::watch::Receiver<Option<Stamp>> {
        self.session.stamps()
    }

    /// The stamp of the session's tokens that the sender keeps, where it keeps any.
    pub fn stamp(&self) -> Option<Stamp> {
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

    /// Reads what the store of secrets held at the app's start, once, before the first request that
    /// the sender sends, whichever it is: the session's tokens (SHELL-030) and the device tokens
    /// (SHELL-043).
    async fn read_secrets(&self, device: &Arc<dyn Device>, log: &Arc<Log>) {
        self.session.read(device, log).await;
        self.device_tokens.read(device, log).await;
    }

    /// Sends `request`, and reads its answer, as [`Sender::attempt`] does, and where its last try
    /// was refused with a code of [`Asked`](super::Asked) or [`Told`](super::Told), goes on as
    /// [`Sender::answered`] says, all through `device`. A request for whose key, or for whose
    /// installation's ID, `device` gives no random numbers is not made (SHELL-024). The keys keep the
    /// key that [`Keys::keep`] says, the shell keeps what [`Sender::take_held`] says of the answer, and
    /// the telemetry and the pages elsewhere what [`Sender::noted`] says.
    async fn send(
        &self,
        request: &OperationRequest,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> Result<OperationAnswer, SendFailure> {
        let Some((operation, parts)) = parts(request) else {
            return Err(SendFailure::Undocumented);
        };
        self.read_secrets(device, log).await;
        let unsent = |kind: FailureKind| answer::unsent(log, operation, &kind);
        let fields = installation::device_fields(request, &self.device_store, device, log)
            .await
            .map_err(unsent)?;
        let taken = operation
            .idempotency_key
            .then(|| self.keys.take(operation, &parts, device.as_ref()))
            .transpose()
            .map_err(unsent)?;
        let sent = Sent {
            operation,
            body: Body::Request {
                request,
                fields: fields.as_ref(),
            },
            parts: &parts,
            key: taken.as_ref().map(|taken| taken.key.as_str()),
            read: &|operation, answered| answer::read(operation, &answered),
        };
        let attempted = self.attempt(&sent, device, log).await;
        let (ended, carried) = self.answered(&sent, attempted, device, log).await;
        if let Some(taken) = taken {
            self.keys.keep(operation, &parts, taken, &ended);
        }
        let mut ended = ended?;
        self.take_held(operation, request, &mut ended, (carried, device.now()), log);
        self.noted(&ended);
        Ok(ended)
    }

    /// Sends `sent`, and reads its answer as `sent` reads it, in as many tries as [`tries::again`]
    /// says, but each try after the first only where [`Sender::may_try_again`] lets it, each with
    /// the key of `sent`, all for as long as [`Patience::of`] says, through `device`.
    /// The log gets the line of each try that [`answer::log`] says, and the telemetry each try that
    /// [`Sender::tried`] says.
    async fn attempt<T: Success>(
        &self,
        sent: &Sent<'_, T>,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> Attempted<T> {
        let operation = sent.operation;
        let mut patience = Patience::of(&sent.body, device.as_ref());
        let mut tried = 1;
        loop {
            let carried = (operation.access != OperationAccess::Public)
                .then(|| self.session.access_token())
                .flatten();
            let token = carried.as_ref().map(|(token, _)| token);
            let stamp = carried.as_ref().map(|(_, stamp)| *stamp);
            let begun = (!matches!(sent.body, Body::Batch(..)))
                .then(|| self.telemetry.begin(device.as_ref()))
                .flatten();
            let span = begun.map(|(ids, _)| ids);
            let traceparent = begun.and_then(|(ids, sending)| sending.then(|| ids.traceparent()));
            let started = device.now();
            let exchange = self.exchange(sent, token, traceparent.as_deref(), device.as_ref());
            let Some(exchanged) = patience.lets(exchange).await else {
                let ended = Err(Unread::NoAnswer(FailureKind::of(&Unanswered::Waited)));
                answer::log(log, sent, tried, &ended, None, span);
                let traced = Traced { span, link: None };
                self.tried(sent, (started, device.now()), tried, &ended, traced);
                return (ended, stamp);
            };
            let (ended, traced, link, unconnected) = match exchanged {
                Ok(answered) => {
                    let traced = answer::trace_id(&answered.headers);
                    let link = answer::link(&answered.headers);
                    ((sent.read)(operation, answered), traced, link, false)
                }
                Err(NoAnswer::Unconnected) => (
                    Err(Unread::NoAnswer(FailureKind::of(&Unanswered::Connect))),
                    None,
                    None,
                    true,
                ),
                Err(NoAnswer::Lost(kind)) => {
                    if let Body::File(file) = sent.body {
                        file.broke();
                    }
                    (Err(Unread::NoAnswer(kind)), None, None, false)
                }
                Err(NoAnswer::Unsent(kind)) => (Err(Unread::Unsent(kind)), None, None, false),
            };
            answer::log(log, sent, tried, &ended, traced.as_deref(), span);
            let traced = Traced { span, link };
            self.tried(sent, (started, device.now()), tried, &ended, traced);
            let Some(wait) = tries::again(operation, &ended, unconnected, tried, device.as_ref())
            else {
                return (ended, stamp);
            };
            if patience.lets(device.wait(wait)).await.is_none() || !self.may_try_again(sent) {
                return (ended, stamp);
            }
            tried += 1;
        }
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

/// The operation that `request` names, a request, an upload or a download of the window's, and its parts as JSON:
/// its `path`, `query`, `body` and `if_match`, where it has them. `None` where the request can't be
/// written as JSON, or names no operation of the copy, which no request that the window's command
/// parsed does.
fn parts(request: &impl Serialize) -> Option<(&'static Operation, Value)> {
    let parts = serde_json::to_value(request).ok()?;
    let name = parts.get("operation").and_then(Value::as_str)?;
    let operation = OPERATIONS.iter().find(|operation| operation.name == name)?;
    Some((operation, parts))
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
