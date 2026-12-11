//! The sender: the one module of the shell that sends every request to the API, and holds the
//! API's address that the app was built for (ARCH-03). The window sends an operation of the copy
//! of the contract through the command [`send`] (ARCH-04), which ends for the window as the
//! answer or as a [`SendFailure`] (ARCH-05), after the tries of [`tries`].

mod answer;
mod installation;
mod session;
mod tries;

use std::future::{Future, poll_fn};
use std::net::IpAddr;
use std::path::PathBuf;
use std::pin::{Pin, pin};
use std::sync::Arc;
use std::task::Poll;
use std::time::Duration;

use reqwest::header::{AUTHORIZATION, CONTENT_TYPE, HeaderName, HeaderValue, IF_MATCH};
use reqwest::redirect::Policy;
use rustls::ClientConfig;
use rustls_platform_verifier::BuilderVerifierExt;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager, Runtime, Url};
use zeroize::Zeroizing;

use super::device::Device;
use super::failure::FailureKind;
use super::log::Log;
use crate::contract::Secret;
use crate::contract::operations::{Method, OPERATIONS, Operation, OperationAccess};
use crate::contract::requests::{AnswerBody, OperationRequest};
use crate::contract::schemas::{DeviceId, DeviceName};

use answer::{Refusal, Unread};
pub use installation::DEVICE_STORE;
use installation::Installation;
use session::Session;
use tries::Keys;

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

/// An answer that is no problem, as the window gets it: the operation's name, the status, and
/// the body that the copy of the contract documents for the status (ARCH-05).
#[derive(Debug, Clone, Serialize)]
pub struct OperationAnswer {
    operation: &'static str,
    status: u16,
    body: AnswerBody,
}

/// How a request that the window sent ends where it doesn't succeed (ARCH-05).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum SendFailure {
    /// An answer whose body is a problem.
    Refusal(Refusal),
    /// No answer: the request's last try reached no API, or got no answer, or its answer didn't
    /// end within [`ANSWER_WAIT`].
    NoAnswer,
    /// An answer that is no problem, and no answer that the copy of the contract documents for
    /// the operation, which [`answer`] says the forms of.
    Undocumented,
}

/// The operations whose answer 204 ends the session that sent them (SHELL-031).
const ENDING: [&str; 2] = [
    "DELETE /v1/users/me/sessions/current",
    "DELETE /v1/users/me",
];

/// The one module of the shell that sends requests to the API (ARCH-03).
pub struct Sender {
    client: reqwest::Client,
    address: Url,
    session: Session,
    installation: Installation,
    keys: Keys,
}

/// The fields of a body that the shell alone holds of the device: the installation's ID, and
/// the device's name where the system gives one (SHELL-034).
struct DeviceFields {
    id: DeviceId,
    name: Option<DeviceName>,
}

impl Sender {
    /// A sender of requests to the API at `address`, for the app `app`, by its identifier, on
    /// `device`, whose store of secrets keeps the session's tokens, and whose device store, in
    /// `data_dir` where the system names it, keeps the installation's ID. Its connections check a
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
        let session =
            Session::start(app, device, log).map_err(|error| FailureKind::of(&error.kind()))?;
        Ok(Self {
            client,
            address,
            session,
            installation: Installation::new(data_dir),
            keys: Keys::default(),
        })
    }

    /// Sends `request`, and reads its answer, in as many tries as [`tries::again`] says, each
    /// with the key that [`Keys::take`] gives where the operation takes one, all within
    /// [`ANSWER_WAIT`] of the first try's start, through `device`. The log gets the line of each
    /// try that [`answer::log`] says, the keys keep the key that [`Keys::keep`] says, and the
    /// session takes what [`Sender::take_session`] says of the answer.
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
        let mut deadline = device.wait(ANSWER_WAIT);
        let mut tried = 1;
        let ended = loop {
            let exchange =
                self.exchange(operation, request, &parts, fields.as_ref(), key.as_deref());
            let Some(exchanged) = within(exchange, deadline.as_mut()).await else {
                let ended = Err(Unread::NoAnswer(FailureKind::of(&Unanswered::Waited)));
                answer::log(log, operation, tried, &ended, None);
                break ended;
            };
            let (ended, traced, unconnected) = match exchanged {
                Ok(answered) => (
                    answer::read(operation, &answered),
                    answer::trace_id(&answered.headers),
                    false,
                ),
                Err(NoAnswer::Unconnected) => (
                    Err(Unread::NoAnswer(FailureKind::of(&Unanswered::Connect))),
                    None,
                    true,
                ),
                Err(NoAnswer::Lost(kind)) => (Err(Unread::NoAnswer(kind)), None, false),
            };
            answer::log(log, operation, tried, &ended, traced.as_deref());
            let Some(wait) = tries::again(operation, &ended, unconnected, tried, device.as_ref())
            else {
                break ended;
            };
            if within(device.wait(wait), deadline.as_mut()).await.is_none() {
                break ended;
            }
            tried += 1;
        };
        if let Some(key) = key {
            self.keys.keep(operation, &parts, key, &ended);
        }
        let mut ended = ended.map_err(Unread::failure)?;
        self.take_session(operation, &mut ended);
        Ok(ended)
    }

    /// Takes the session's tokens out of `answered`, an answer of `operation` that is a
    /// `SessionResponse` holding both, and keeps them (SHELL-027), or ends the session where
    /// `operation` is one of [`ENDING`] and the answer's status is 204 (SHELL-031), with each key
    /// that the sender kept (SHELL-038).
    fn take_session(&self, operation: &Operation, answered: &mut OperationAnswer) {
        match &mut answered.body {
            AnswerBody::SessionResponse(response) => {
                let tokens = (response.access_token.take(), response.refresh_token.take());
                if let (Some(access_token), Some(refresh_token)) = tokens {
                    self.session.keep(access_token, refresh_token);
                }
            }
            _ if answered.status == 204 && ENDING.contains(&operation.name) => {
                self.session.end();
                self.keys.clear();
            }
            _ => {}
        }
    }

    /// The body of `request`, of `operation`, as JSON, where the operation takes one: `parts`'
    /// `body`, but for `POST /v1/sessions/refresh`, whose body is the request's with the refresh
    /// token that the session keeps (SHELL-029), and for the sign-ins and the registration, whose
    /// bodies are the request's with `fields` (SHELL-034).
    fn body(
        &self,
        operation: &Operation,
        request: &OperationRequest,
        parts: &Value,
        fields: Option<&DeviceFields>,
    ) -> Result<Option<Vec<u8>>, FailureKind> {
        let mut bytes = Zeroizing::new(Vec::new());
        let id = || fields.map(|fields| fields.id.clone());
        let name = || fields.and_then(|fields| fields.name.clone());
        let written = match (request, parts.get("body")) {
            _ if operation.body.is_empty() => return Ok(None),
            (OperationRequest::PostV1SessionsRefresh { body }, _) => {
                let mut body = body.clone();
                body.refresh_token = self.session.refresh_token();
                serde_json::to_writer(&mut *bytes, &body)
            }
            (OperationRequest::PostV1Sessions { body }, _) => {
                let mut body = body.clone();
                (body.device_id, body.device_name) = (id(), name());
                serde_json::to_writer(&mut *bytes, &body)
            }
            (OperationRequest::PostV1SessionsProvider { body }, _) => {
                let mut body = body.clone();
                (body.device_id, body.device_name) = (id(), name());
                serde_json::to_writer(&mut *bytes, &body)
            }
            (OperationRequest::PostV1Users { body }, _) => {
                let mut body = body.clone();
                (body.device_id, body.device_name) = (id(), name());
                serde_json::to_writer(&mut *bytes, &body)
            }
            (_, Some(body)) => serde_json::to_writer(&mut *bytes, body),
            (_, None) => return Ok(None),
        };
        written.map_err(|error| FailureKind::of(&error.classify()))?;
        Ok(Some(std::mem::take(&mut *bytes)))
    }

    /// Sends a try of the request of `operation` whose parts are `parts`, with `key` as its
    /// `Idempotency-Key` where it has one, and reads its answer's status, its headers and at most
    /// [`ANSWER_BOUND`] bytes of its body.
    async fn exchange(
        &self,
        operation: &'static Operation,
        request: &OperationRequest,
        parts: &Value,
        fields: Option<&DeviceFields>,
        key: Option<&str>,
    ) -> Result<answer::Answered, NoAnswer> {
        let url = url(&self.address, operation, parts);
        let body = self.body(operation, request, parts, fields)?;
        let mut request = self.client.request(method(operation.method), url);
        if let (Some(media), Some(body)) = (operation.body.first(), body) {
            request = request
                .header(CONTENT_TYPE, HeaderValue::from_static(media))
                .body(body);
        }
        if operation.access != OperationAccess::Public
            && let Some(token) = self.session.access_token()
        {
            request = request.header(AUTHORIZATION, bearer(&token)?);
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
        let mut body = Zeroizing::new(Vec::new());
        let mut long = false;
        while let Some(chunk) = response.chunk().await.map_err(|error| unanswered(&error))? {
            if body.len() + chunk.len() > ANSWER_BOUND {
                long = true;
                break;
            }
            body.extend_from_slice(&chunk);
        }
        Ok(answer::Answered {
            status: response.status().as_u16(),
            headers: response.headers().clone(),
            body: (!long).then_some(body),
        })
    }
}

/// Sends the operation of `request` to the API, as [`Sender`] does, and gives the window its
/// answer, or its failure (ARCH-05).
///
/// # Errors
///
/// Fails as [`SendFailure`] says.
#[tauri::command]
pub async fn send<R: Runtime>(
    app: AppHandle<R>,
    request: OperationRequest,
) -> Result<OperationAnswer, SendFailure> {
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    app.state::<Sender>().send(&request, &device, &log).await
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

/// The address of the request of `operation` whose parts are `parts`: `address`, the path of
/// `operation` with each parameter of the path in its place, and each parameter of the query
/// that has a value, each written by `url`'s writer of its place (SEC-17).
fn url(address: &Url, operation: &Operation, parts: &Value) -> Url {
    let mut url = address.clone();
    if let Ok(mut segments) = url.path_segments_mut() {
        segments.pop_if_empty();
        for segment in operation.path.trim_start_matches('/').split('/') {
            match segment.strip_prefix('{').and_then(|s| s.strip_suffix('}')) {
                Some(name) => segments.push(&text(&parts["path"][name])),
                None => segments.push(segment),
            };
        }
    }
    let query: Vec<(&String, &Value)> = parts
        .get("query")
        .and_then(Value::as_object)
        .map(|query| query.iter().filter(|(_, value)| !value.is_null()).collect())
        .unwrap_or_default();
    if !query.is_empty() {
        let mut pairs = url.query_pairs_mut();
        for (name, value) in query {
            pairs.append_pair(name, &text(value));
        }
    }
    url
}

/// `value`, a parameter's value, as the text of the URL: a list's values apart by commas, as a
/// query's parameter of the `style` `form` without `explode` takes them.
fn text(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        Value::Array(values) => values.iter().map(text).collect::<Vec<_>>().join(","),
        other => other.to_string(),
    }
}

/// The value of the header `Authorization` that carries `token` (SHELL-028), which marks itself
/// as sensitive, so that no debug form of it prints the token.
fn bearer(token: &Secret) -> Result<HeaderValue, FailureKind> {
    let text = Zeroizing::new(format!("Bearer {}", token.text()));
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

/// How a try got no answer.
enum NoAnswer {
    /// No connection to the API's address could be made, so none of the request reached the API.
    Unconnected,
    /// Another failure, of the kind, before the request was sent or after it may have reached the
    /// API.
    Lost(FailureKind),
}

impl From<FailureKind> for NoAnswer {
    fn from(kind: FailureKind) -> Self {
        Self::Lost(kind)
    }
}

/// How a try got no answer, which is the kind of its failure that the log names.
#[derive(Debug)]
enum Unanswered {
    /// No connection to the API.
    Connect,
    /// The request, or the reading of its answer, failed on its way.
    Request,
    /// The answer's body ended before its end.
    Body,
    /// The answer didn't end within [`ANSWER_WAIT`].
    Waited,
    /// Another failure of reqwest's.
    Other,
}

/// How `error`, a failure of a try, got no answer: [`NoAnswer::Unconnected`] where no connection
/// could be made, and otherwise of the kind that [`Unanswered`] names.
fn unanswered(error: &reqwest::Error) -> NoAnswer {
    let kind = if error.is_connect() {
        return NoAnswer::Unconnected;
    } else if error.is_body() || error.is_decode() {
        Unanswered::Body
    } else if error.is_request() {
        Unanswered::Request
    } else {
        Unanswered::Other
    };
    NoAnswer::Lost(FailureKind::of(&kind))
}

/// The method of HTTP of `method`.
const fn method(method: Method) -> reqwest::Method {
    match method {
        Method::Get => reqwest::Method::GET,
        Method::Post => reqwest::Method::POST,
        Method::Put => reqwest::Method::PUT,
        Method::Patch => reqwest::Method::PATCH,
        Method::Delete => reqwest::Method::DELETE,
    }
}

/// Whether `address` names a loopback address: `localhost`, or an address of IP that the system
/// keeps on the device.
fn is_loopback(address: &Url) -> bool {
    let host = address.host_str().unwrap_or_default();
    let ip = host.trim_start_matches('[').trim_end_matches(']');
    host == "localhost" || ip.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback())
}
