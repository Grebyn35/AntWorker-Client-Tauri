//! The sender: the one module of the shell that sends every request to the API, and holds the
//! API's address that the app was built for (ARCH-03). The window sends an operation of the copy
//! of the contract through the command [`send`] (ARCH-04), which ends for the window as the
//! answer or as a [`SendFailure`] (ARCH-05), after the tries of [`tries`].

mod answer;
mod cleared;
mod device_tokens;
mod held;
mod installation;
mod session;
mod store;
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
use url::form_urlencoded;
use zeroize::Zeroizing;

use super::device::Device;
use super::failure::FailureKind;
use super::log::Log;
use crate::contract::operations::{Method, OPERATIONS, Operation, OperationAccess};
use crate::contract::requests::{AnswerBody, OperationRequest};
use crate::contract::{FromObject, Secret};

use answer::{Refusal, Unread};
use cleared::ClearedBuffer;
use device_tokens::DeviceTokens;
use held::DeviceFields;
use installation::Installation;
use session::Session;
use store::Store;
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

/// An answer that is no problem, as the window gets it: the operation's name, the status, the
/// body that the copy of the contract documents for the status (ARCH-05), and the entity tag of
/// the answer's `ETag`, where the copy documents that header for the status and the answer
/// carries one (ARCH-13).
#[derive(Debug, Clone, Serialize)]
pub struct OperationAnswer {
    operation: &'static str,
    status: u16,
    body: AnswerBody,
    #[serde(skip_serializing_if = "Option::is_none")]
    etag: Option<String>,
}

/// How a request that the window sent ends where it doesn't succeed: one of the three kinds of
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
}

/// The one module of the shell that sends requests to the API (ARCH-03).
pub struct Sender {
    client: reqwest::Client,
    address: Url,
    session: Session,
    device_tokens: DeviceTokens,
    installation: Installation,
    keys: Keys,
}

impl Sender {
    /// A sender of requests to the API at `address`, for the app `app`, by its identifier, on
    /// `device`, whose store of secrets keeps the session's tokens and the device tokens, and
    /// whose device store, in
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
        let store =
            Store::start(app, device, log).map_err(|error| FailureKind::of(&error.kind()))?;
        Ok(Self {
            client,
            address,
            session: Session::new(store.clone()),
            device_tokens: DeviceTokens::new(store),
            installation: Installation::new(data_dir),
            keys: Keys::default(),
        })
    }

    /// Sends `request`, and reads its answer, in as many tries as [`tries::again`] says, each
    /// with the key that [`Keys::take`] gives where the operation takes one, all within
    /// [`ANSWER_WAIT`] of the first try's start, through `device`. The log gets the line of each
    /// try that [`answer::log`] says, the keys keep the key that [`Keys::keep`] says, and the
    /// shell keeps what [`Sender::take_held`] says of the answer.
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
                Err(NoAnswer::Unsent(kind)) => (Err(Unread::Unsent(kind)), None, false),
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
        self.take_held(operation, request, &mut ended, log);
        Ok(ended)
    }

    /// Sends a try of the request of `operation` whose parts are `parts`, with `key` as its
    /// `Idempotency-Key` where it has one, and reads its answer's status, its headers and at most
    /// [`ANSWER_BOUND`] bytes of its body. The try is [`NoAnswer::Unsent`] where it can't be made:
    /// where the address can hold no path, the body can't be written as JSON, or a header can't
    /// hold its value, as the access token, the window's `if_match` or the key.
    async fn exchange(
        &self,
        operation: &'static Operation,
        request: &OperationRequest,
        parts: &Value,
        fields: Option<&DeviceFields>,
        key: Option<&str>,
    ) -> Result<answer::Answered, NoAnswer> {
        let url = url(&self.address, operation, parts)?;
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
/// answer, or its failure (ARCH-05). Tauri reads `request` from an object alone ([`FromObject`]).
///
/// # Errors
///
/// Fails as [`SendFailure`] says.
#[tauri::command]
pub async fn send<R: Runtime>(
    app: AppHandle<R>,
    request: FromObject<OperationRequest>,
) -> Result<OperationAnswer, SendFailure> {
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    app.state::<Sender>().send(&request.0, &device, &log).await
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
/// `operation` with each parameter of the path in its place, each written by `url`'s writer of a
/// part of a path, and after the query that `address` holds, where it holds one, the pairs of
/// [`query`] (SEC-17).
///
/// # Errors
///
/// Fails, with the kind [`Unanswered::Address`], where `address` can hold no path, as one of
/// `data:` can't.
fn url(address: &Url, operation: &Operation, parts: &Value) -> Result<Url, FailureKind> {
    let mut url = address.clone();
    let mut segments = url
        .path_segments_mut()
        .map_err(|()| FailureKind::of(&Unanswered::Address))?;
    segments.pop_if_empty();
    for segment in operation.path.trim_start_matches('/').split('/') {
        match segment.strip_prefix('{').and_then(|s| s.strip_suffix('}')) {
            Some(name) => segments.push(&text(&parts["path"][name])),
            None => segments.push(segment),
        };
    }
    drop(segments);
    if let Some(pairs) = query(parts) {
        let query = match url.query() {
            Some(held) if !held.is_empty() => format!("{held}&{pairs}"),
            _ => pairs,
        };
        url.set_query(Some(&query));
    }
    Ok(url)
}

/// The pairs of the parameters of `parts`' query that have a value, apart by `&`: each the
/// parameter's name, `=`, and its value's text, each written by the writer of
/// `application/x-www-form-urlencoded`, which writes a comma as `%2C`, and for a list the text of
/// each of its values, each so written, apart by commas, as a query's parameter of the `style`
/// `form` without `explode` takes them. `None` where no parameter has a value.
fn query(parts: &Value) -> Option<String> {
    let written = |text: &str| form_urlencoded::byte_serialize(text.as_bytes()).collect::<String>();
    let pairs: Vec<String> = parts
        .get("query")
        .and_then(Value::as_object)?
        .iter()
        .filter(|(_, value)| !value.is_null())
        .map(|(name, value)| {
            let value = match value {
                Value::Array(values) => values
                    .iter()
                    .map(|value| written(&text(value)))
                    .collect::<Vec<_>>()
                    .join(","),
                other => written(&text(other)),
            };
            format!("{}={value}", written(name))
        })
        .collect();
    (!pairs.is_empty()).then(|| pairs.join("&"))
}

/// `value`, the value of a parameter or of one of a list's values, as its text: a text as it is,
/// and any other value as JSON writes it, as a number.
fn text(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        other => other.to_string(),
    }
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

/// How a try got no answer.
enum NoAnswer {
    /// No connection to the API's address could be made, so none of the request reached the API.
    Unconnected,
    /// The try couldn't be made, by the kind of the failure, so that none of it reached the API.
    Unsent(FailureKind),
    /// Another failure, of the kind, after the request may have reached the API.
    Lost(FailureKind),
}

impl From<FailureKind> for NoAnswer {
    /// The try that couldn't be made, by `kind`, as where a part of the request can't be written.
    fn from(kind: FailureKind) -> Self {
        Self::Unsent(kind)
    }
}

/// How a try got no answer, which is the kind of its failure that the log names.
#[derive(Debug)]
enum Unanswered {
    /// The API's address can hold no path, as one of `data:` can't.
    Address,
    /// reqwest made no request of the try, as of an address of another scheme than `http` or
    /// `https`.
    Builder,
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
/// could be made, [`NoAnswer::Unsent`] where reqwest made no request, and otherwise of the kind
/// that [`Unanswered`] names.
fn unanswered(error: &reqwest::Error) -> NoAnswer {
    let kind = if error.is_connect() {
        return NoAnswer::Unconnected;
    } else if error.is_builder() {
        return NoAnswer::Unsent(FailureKind::of(&Unanswered::Builder));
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
