//! A try of a request: what the sender sends of it, its headers among them, and what came back of
//! it (SHELL-020, SHELL-024, SHELL-025).

use reqwest::header::{
    AUTHORIZATION, CONTENT_DISPOSITION, CONTENT_TYPE, HeaderName, HeaderValue, IF_MATCH, IF_RANGE,
    RANGE,
};
use serde_json::Value;
use zeroize::Zeroizing;

use super::address::{method, url};
use super::cleared::ClearedBuffer;
use super::unanswered::{NoAnswer, unanswered};
use super::{ANSWER_BOUND, Body, Sender, Sent, answer, download, stream};
use crate::contract::Secret;
use crate::shell::device::Device;
use crate::shell::failure::FailureKind;

/// The header that names the last frame of the stream that the shell read, of an open of the
/// stream that takes the stream up again after it (STARTUP-013).
const LAST_EVENT_ID: HeaderName = HeaderName::from_static("last-event-id");

/// The header that carries the key of a request of an operation that takes one (SHELL-038).
const IDEMPOTENCY_KEY: HeaderName = HeaderName::from_static("idempotency-key");

/// The header that carries the trace context of a try's span (SHELL-056).
const TRACEPARENT: HeaderName = HeaderName::from_static("traceparent");

impl Sender {
    /// Sends a try of the request `sent`, with its key as its `Idempotency-Key` where it has one,
    /// with `token` as its access token where it has one, with `traceparent` as its `traceparent`
    /// where it has one (SHELL-056), and with the file of an upload as its body, which `device`'s
    /// time may hold back ([`super::UploadFile::broke`]), and reads its answer's status, its
    /// headers and at most [`ANSWER_BOUND`] bytes of its body, but for the stream's open and a
    /// download, whose connection it gives where the answer's status opens the stream
    /// ([`stream::is_open`]) or is a file's ([`download::is_open`]). The
    /// try is [`NoAnswer::Unsent`] where it can't be made: where the address can hold no path, the
    /// body can't be written as JSON, or a header can't hold its value, as the access token, the
    /// window's `if_match`, the key or the last frame's ID, and where the file of an upload can't be
    /// opened.
    pub(super) async fn exchange<T>(
        &self,
        sent: &Sent<'_, T>,
        token: Option<&Secret>,
        traceparent: Option<&str>,
        device: &dyn Device,
    ) -> Result<answer::Answered, NoAnswer> {
        let (operation, parts, key) = (sent.operation, sent.parts, sent.key);
        let url = url(&self.address, operation, parts)?;
        let body = match sent.body {
            Body::Request { request, fields } => {
                self.body(request, parts, fields)?.map(reqwest::Body::from)
            }
            Body::Batch(batch, _) => Some(batch.to_vec().into()),
            Body::File(file) => Some(file.body(device).await?),
            Body::Empty => None,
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
        for (part, header) in [
            ("if_match", IF_MATCH),
            ("content_disposition", CONTENT_DISPOSITION),
            ("range", RANGE),
            ("if_range", IF_RANGE),
            ("last_event_id", LAST_EVENT_ID),
        ] {
            if let Some(value) = parts.get(part).and_then(Value::as_str) {
                let value =
                    HeaderValue::from_str(value).map_err(|error| FailureKind::of(&error))?;
                request = request.header(header, value);
            }
        }
        if let Some(key) = key {
            let key = HeaderValue::from_str(key).map_err(|error| FailureKind::of(&error))?;
            request = request.header(IDEMPOTENCY_KEY, key);
        }
        if let Some(traceparent) = traceparent {
            let traceparent =
                HeaderValue::from_str(traceparent).map_err(|error| FailureKind::of(&error))?;
            request = request.header(TRACEPARENT, traceparent);
        }
        let mut response = request.send().await.map_err(|error| unanswered(&error))?;
        let (status, headers) = (response.status().as_u16(), response.headers().clone());
        if stream::is_open(operation, status) || download::is_open(operation, status) {
            return Ok(answer::Answered {
                status,
                headers,
                body: None,
                open: Some(response),
            });
        }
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
            status,
            headers,
            body: (!long).then(|| body.bytes()),
            open: None,
        })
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
