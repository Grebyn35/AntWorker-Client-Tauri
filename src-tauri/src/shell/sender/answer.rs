//! What the sender reads of an answer: the answer that the window gets, or the failure, and the
//! line of the log about the request (ARCH-05, SEC-09, CODE-21).

use std::time::SystemTime;

use reqwest::header::{CONTENT_TYPE, DATE, ETAG, HeaderMap, HeaderName, RETRY_AFTER};
use serde::Serialize;
use zeroize::Zeroizing;

use super::{Body, OperationAnswer, SendFailure, Sent};
use crate::contract::operations::Operation;
use crate::contract::schemas::Problem;
use crate::contract::{self, requests};
use crate::shell::failure::FailureKind;
use crate::shell::log::{Level, Log};
use crate::shell::telemetry::{Ids, Link};

/// The media type of a problem.
const PROBLEM: &str = "application/problem+json";

/// The header that holds the request's trace context, as `trace;desc=<traceparent>`.
const SERVER_TIMING: &str = "server-timing";

/// An answer that the sender read as a success of the operation, of its status.
pub trait Success {
    /// The answer's status.
    fn status(&self) -> u16;
}

/// What came back of a request: its status, its headers, and its body, or `None` where the body
/// was longer than [`super::ANSWER_BOUND`], or its connection, where the answer is the stream's,
/// whose body the stream's reader reads ([`super::stream`]), or a download's, whose body goes to a
/// file ([`super::download`]).
pub struct Answered {
    pub status: u16,
    pub headers: HeaderMap,
    pub body: Option<Zeroizing<Vec<u8>>>,
    pub open: Option<reqwest::Response>,
}

/// A refusal, as the window gets it: the answer's status, the problem's code and trace ID, the
/// field and the code of each of its field errors, where it has them, and the seconds that the
/// answer's `Retry-After` asks to wait, where it has one. It holds no `title`, `detail` or
/// `message`, which are for humans (ARCH-06).
#[derive(Serialize)]
pub struct Refusal {
    status: u16,
    code: String,
    trace_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    errors: Option<Vec<FieldError>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    retry_after: Option<u64>,
}

impl Refusal {
    /// The answer's status.
    pub const fn status(&self) -> u16 {
        self.status
    }

    /// The problem's code.
    pub fn code(&self) -> &str {
        &self.code
    }

    /// The seconds that the answer's `Retry-After` asks to wait, where it has one.
    pub const fn retry_after(&self) -> Option<u64> {
        self.retry_after
    }
}

/// A field error of a refusal: the JSON Pointer of the field that the API refused, and why.
#[derive(Serialize)]
pub struct FieldError {
    field: String,
    code: String,
}

/// How a request ended where the window gets no answer.
pub enum Unread {
    /// No answer came to a try that the shell made, by the kind of the failure.
    NoAnswer(FailureKind),
    /// The shell couldn't make the try, by the kind of the failure, so that it reached no API
    /// (SHELL-024).
    Unsent(FailureKind),
    /// The answer is a refusal.
    Refused(Refusal),
    /// The answer, of the status, is no answer that the copy documents: [`read`] says which.
    Undocumented(u16),
}

impl Unread {
    /// The failure that the window gets.
    pub fn failure(self) -> SendFailure {
        match self {
            Self::NoAnswer(_) | Self::Unsent(_) => SendFailure::NoAnswer,
            Self::Refused(refusal) => SendFailure::Refusal(refusal),
            Self::Undocumented(_) => SendFailure::Undocumented,
        }
    }
}

/// Reads `answered`, the answer to a request of `operation`. An answer of 400 or more is a
/// refusal where its body is a problem, of the media type [`PROBLEM`], that reads as the copy's
/// `Problem`, and whose `Retry-After`, where it has one, is a number of seconds ([`seconds`]). An
/// answer of less than 400 is the operation's where the copy documents that status as no problem
/// of the operation, its body reads as the type that the copy gives the status, where the copy
/// documents a body for the status its media type is one that the copy documents, and where the
/// copy documents the header `ETag` for the status its `ETag`, where it has one, is an entity
/// tag ([`etag`]), which the window gets. Any other answer is undocumented, as one whose body was
/// longer than [`super::ANSWER_BOUND`] is, and one whose `Content-Type` comes twice, or is no text
/// of visible ASCII, also where the copy documents no body ([`media_type`]).
pub fn read(operation: &'static Operation, answered: &Answered) -> Result<OperationAnswer, Unread> {
    let undocumented = || Unread::Undocumented(answered.status);
    let Some(body) = &answered.body else {
        return Err(undocumented());
    };
    let Some(media) = media_type(&answered.headers) else {
        return Err(undocumented());
    };
    if answered.status >= 400 {
        let refusal = (media.as_deref() == Some(PROBLEM))
            .then(|| refusal(answered.status, &answered.headers, body))
            .flatten();
        return Err(refusal.map_or_else(undocumented, Unread::Refused));
    }
    let documented: Vec<&str> = operation
        .media
        .iter()
        .filter(|(status, _)| *status == answered.status)
        .map(|(_, kind)| *kind)
        .collect();
    let is_media =
        documented.is_empty() || media.is_some_and(|kind| documented.contains(&kind.as_str()));
    let etag = if operation.etags.contains(&answered.status) {
        etag(&answered.headers).ok_or_else(undocumented)?
    } else {
        None
    };
    match requests::answer(operation.name, answered.status, body) {
        Some(Ok(read)) if is_media => Ok(OperationAnswer {
            operation: operation.name,
            status: answered.status,
            body: read,
            etag,
            date: date(&answered.headers),
        }),
        _ => Err(undocumented()),
    }
}

/// The value of the field `name` of `headers`, where the answer has the field, or `Some(None)`
/// where it has none. `None` where it has the field more than once, whose values are then one
/// list, and where its value is no text of visible ASCII.
pub fn field<'a>(headers: &'a HeaderMap, name: &HeaderName) -> Option<Option<&'a str>> {
    let mut values = headers.get_all(name).iter();
    let Some(first) = values.next() else {
        return Some(None);
    };
    match values.next() {
        Some(_) => None,
        None => first.to_str().ok().map(Some),
    }
}

/// The time of the `date` of the answer whose headers are `headers`, where it has one `date`, of
/// visible ASCII ([`field`]), that reads as an HTTP date of RFC 9110, in any of its three forms, as
/// the copy documents the `date` of every answer. `None` otherwise.
fn date(headers: &HeaderMap) -> Option<SystemTime> {
    let text = field(headers, &DATE).flatten()?;
    httpdate::parse_http_date(text).ok()
}

/// The seconds of `text`, the value of a `Retry-After`: its digits, between spaces or tabs,
/// where it holds nothing else, as RFC 9110's `delay-seconds`. `None` for any other text, such as
/// one with a sign, and for a number past what `u64` holds.
fn seconds(text: &str) -> Option<u64> {
    let digits = text.trim_matches([' ', '\t']);
    let is_digits = !digits.is_empty() && digits.bytes().all(|byte| byte.is_ascii_digit());
    is_digits.then(|| digits.parse().ok()).flatten()
}

/// The entity tag of the answer whose headers are `headers`, or `Some(None)` where it has no
/// `ETag`. `None` where the `ETag` is no entity tag of RFC 9110 of visible ASCII alone: `W/` where
/// the tag is weak, and a text between double quotes that holds no double quote and nothing but
/// the characters from `!` to `~`. It is `None` where the answer has the field twice too
/// ([`field`]).
pub fn etag(headers: &HeaderMap) -> Option<Option<String>> {
    let Some(value) = field(headers, &ETAG)? else {
        return Some(None);
    };
    let opaque = value.strip_prefix("W/").unwrap_or(value);
    let quoted = opaque
        .strip_prefix('"')
        .and_then(|rest| rest.strip_suffix('"'));
    let is_tag = quoted.is_some_and(|tag| {
        tag.bytes()
            .all(|byte| byte == b'!' || (b'#'..=b'~').contains(&byte))
    });
    is_tag.then(|| Some(value.to_owned()))
}

/// The refusal of the answer of `status`, whose headers are `headers` and whose body is `body`:
/// `None` where the body doesn't read as the copy's `Problem`, or the answer's `Retry-After` is no
/// number of seconds ([`seconds`]), as one that the answer has twice ([`field`]).
fn refusal(status: u16, headers: &HeaderMap, body: &[u8]) -> Option<Refusal> {
    let problem: Problem = contract::from_json(body).ok()?;
    let retry_after = match field(headers, &RETRY_AFTER)? {
        None => None,
        Some(text) => Some(seconds(text)?),
    };
    Some(Refusal {
        status,
        code: problem.code,
        trace_id: problem.trace_id,
        errors: problem.errors.map(|errors| {
            errors
                .into_iter()
                .map(|error| FieldError {
                    field: error.field,
                    code: error.code,
                })
                .collect()
        }),
        retry_after,
    })
}

/// The media type of the body of an answer whose headers are `headers`, without its parameters,
/// in small letters, or `Some(None)` where it has no `Content-Type`. `None` where the answer has
/// the field twice, or its value is no text of visible ASCII ([`field`]).
pub fn media_type(headers: &HeaderMap) -> Option<Option<String>> {
    let Some(value) = field(headers, &CONTENT_TYPE)? else {
        return Some(None);
    };
    let kind = value.split(';').next().unwrap_or_default().trim();
    Some(Some(kind.to_ascii_lowercase()))
}

/// The traceparent of the answer whose headers are `headers`, which its `Server-Timing` holds as
/// the `desc` of its metric `trace`, as `trace;desc=<traceparent>`. The field is a list, which may
/// come in several lines, each read in turn, but one that is no text of visible ASCII.
fn traceparent(headers: &HeaderMap) -> Option<&str> {
    let trace = headers
        .get_all(SERVER_TIMING)
        .iter()
        .filter_map(|line| line.to_str().ok())
        .flat_map(|line| line.split(','))
        .map(str::trim)
        .find(|metric| metric.split(';').next() == Some("trace"))?;
    Some(
        trace
            .split(';')
            .find_map(|part| part.trim().strip_prefix("desc="))?
            .trim_matches('"'),
    )
}

/// Whether `id` is `length` digits of hexadecimal, in small letters.
fn is_hex(id: &str, length: usize) -> bool {
    id.len() == length
        && id
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

/// The trace ID of the answer whose headers are `headers`, which is the second part of its
/// [`traceparent`]: 32 digits of hexadecimal, in small letters.
pub fn trace_id(headers: &HeaderMap) -> Option<String> {
    let id = traceparent(headers)?.split('-').nth(1)?;
    is_hex(id, 32).then(|| id.to_owned())
}

/// The trace context of the answer whose headers are `headers`, which its [`traceparent`] holds:
/// the trace ID of [`trace_id`], and the span's ID, its third part, of 16 digits of hexadecimal in
/// small letters. `None` where either is another text, or all zeros, which the trace context of
/// the World Wide Web Consortium (W3C) holds no ID.
pub fn link(headers: &HeaderMap) -> Option<Link> {
    let trace_id = trace_id(headers)?;
    let span_id = traceparent(headers)?.split('-').nth(2)?;
    let is_id = |id: &str| id.bytes().any(|b| b != b'0');
    (is_hex(span_id, 16) && is_id(&trace_id) && is_id(span_id)).then(|| Link {
        trace_id,
        span_id: span_id.to_owned(),
    })
}

/// How a request of `operation` ends of which the shell can't make the first try, by `kind`, before
/// it has a try to make: with no answer (SHELL-024), and the line `request.unsent` in `log`
/// (SHELL-026).
pub fn unsent(log: &Log, operation: &Operation, kind: &FailureKind) -> SendFailure {
    let values = [
        ("operation", operation.name),
        ("try", "1"),
        ("kind", kind.name()),
    ];
    log.write(Level::Error, "shell", "request.unsent", &values);
    SendFailure::NoAnswer
}

/// Writes the line of the log about the try of a request of `operation` whose number among the
/// request's tries, from 1, is `tried`, and which ended as `ended`: at `info`,
/// `request.answered`, where an answer came that the copy documents, a refusal among them, at
/// `error`, `request.undocumented`, where an answer came that it doesn't, at `warn`,
/// `request.unanswered`, with the kind of the failure, where none came to a try that the shell
/// made, and at `error`, `request.unsent`, with the kind of the failure, where the shell couldn't
/// make the try (SHELL-026). Each names the operation
/// and the try, and one about an answer its status, and the trace ID that the answer gave, where
/// it gave one: a refusal's problem's, and otherwise `traced`, which the answer's `Server-Timing`
/// gave ([`trace_id`]) (CODE-21). The shell holds the line for its telemetry, with the IDs of
/// the try's span where `span` gives them (SHELL-051), but none of a try of a batch of its
/// telemetry (SHELL-046).
pub fn log<T: Success>(
    log: &Log,
    sent: &Sent<'_, T>,
    tried: u32,
    ended: &Result<T, Unread>,
    traced: Option<&str>,
    span: Option<Ids>,
) {
    let operation = sent.operation;
    let held = !matches!(sent.body, Body::Batch(..));
    let write = |level, event, values: &[(&str, &str)]| match (held, span) {
        (true, Some(span)) => log.write_in(span, level, event, values),
        (true, None) => log.write(level, "shell", event, values),
        (false, _) => log.write_unheld(level, event, values),
    };
    let tried = tried.to_string();
    let (status, trace_id) = match ended {
        Ok(answer) => (answer.status(), traced),
        Err(Unread::Refused(refusal)) => (refusal.status, Some(refusal.trace_id.as_str())),
        Err(Unread::Undocumented(status)) => (*status, traced),
        Err(Unread::NoAnswer(kind)) => {
            let values = [
                ("operation", operation.name),
                ("try", tried.as_str()),
                ("kind", kind.name()),
            ];
            write(Level::Warn, "request.unanswered", &values);
            return;
        }
        Err(Unread::Unsent(kind)) => {
            let values = [
                ("operation", operation.name),
                ("try", tried.as_str()),
                ("kind", kind.name()),
            ];
            write(Level::Error, "request.unsent", &values);
            return;
        }
    };
    let status = status.to_string();
    let mut values = vec![
        ("operation", operation.name),
        ("try", tried.as_str()),
        ("status", status.as_str()),
    ];
    if let Some(trace_id) = trace_id {
        values.push(("trace_id", trace_id));
    }
    match ended {
        Err(Unread::Undocumented(_)) => write(Level::Error, "request.undocumented", &values),
        _ => write(Level::Info, "request.answered", &values),
    }
}
