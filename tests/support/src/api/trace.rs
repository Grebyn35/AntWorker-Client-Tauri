//! The trace ID of a request that the stand-in answers, which its reply gives: in its
//! `Server-Timing`, as `trace;desc=<traceparent>`, in its problem, and in the frames of the
//! stream's own.

use serde_json::Value;

use super::Reply;

/// The trace ID of a request that the stand-in answers, which the reply gives in its
/// `Server-Timing`, in its problem where it is one of [`Reply::problem`] to which the test gives no
/// `trace_id`, and as the `trace_id` of each frame of the stream's own where it is the stream's
/// ([`Events::frame`](super::Events::frame)). To a request whose `traceparent` holds a trace ID,
/// its second part, of 32 digits of hexadecimal in small letters, the reply gives that trace ID in
/// those places instead, whose trace it continues, as the copy says the API continues the trace of
/// a valid one. A reply of [`Reply::untraced`] gives what [`Reply::untraced`] says instead.
pub const TRACE_ID: &str = "4bf92f3577b34da6a3ce929d0e0e4736";

/// The span's ID that a reply's trace context gives, beside its trace ID.
pub const SPAN_ID: &str = "00f067aa0ba902b7";

/// The headers that a reply starts with, as the copy documents them on every answer: the date,
/// and the trace context, whose trace ID is [`TRACE_ID`].
pub fn traced() -> Vec<(String, String)> {
    vec![
        (
            "Date".to_owned(),
            "Fri, 11 Dec 2026 10:00:00 GMT".to_owned(),
        ),
        timing(TRACE_ID),
    ]
}

/// Gives `reply` the trace ID of the request that it answers, whose `traceparent` is `traceparent`
/// where it carried one, as [`TRACE_ID`] says: in place of its `Server-Timing` where the reply
/// continues the request's trace, and in its problem where it is one whose `trace_id` the
/// stand-in gives ([`Reply::problem`]). Gives that trace ID.
pub fn trace<'a>(reply: &mut Reply, traceparent: Option<&'a str>) -> &'a str {
    let continued = traceparent.and_then(continued).filter(|_| reply.continues);
    if let Some(trace_id) = continued {
        reply.headers.retain(|(name, _)| name != "Server-Timing");
        reply.headers.push(timing(trace_id));
    }
    let trace_id = continued.unwrap_or(TRACE_ID);
    if let Some(mut problem) = reply.problem.take() {
        if let Some(fields) = problem.as_object_mut() {
            fields.insert("trace_id".to_owned(), Value::from(trace_id));
        }
        reply.body = problem.to_string().into_bytes();
    }
    trace_id
}

/// The trace ID of `traceparent`, its second part, where it is 32 digits of hexadecimal in small
/// letters: the trace that the reply to a request that carried it continues, as the copy says
/// that the API continues the trace of a valid one. `None` where it is not.
fn continued(traceparent: &str) -> Option<&str> {
    let trace_id = traceparent.split('-').nth(1)?;
    let is_hex = trace_id.len() == 32
        && trace_id
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b));
    is_hex.then_some(trace_id)
}

/// The header `Server-Timing` of the trace context of `trace_id` and [`SPAN_ID`].
fn timing(trace_id: &str) -> (String, String) {
    (
        "Server-Timing".to_owned(),
        format!("trace;desc=00-{trace_id}-{SPAN_ID}-01"),
    )
}
