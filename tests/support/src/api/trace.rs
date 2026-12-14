//! The trace ID of a request that the stand-in answers, which its reply gives: in its
//! `Server-Timing`, as `trace;desc=<traceparent>`, in its problem, and in the frames of the
//! stream's own.

use serde_json::Value;

use super::Reply;

/// The trace ID of a request that the stand-in answers, which the reply gives in its
/// `Server-Timing`, in its problem where it is one of [`Reply::problem`] to which the test gives no
/// `trace_id`, and as the `trace_id` of each frame of the stream's own where it is the stream's
/// ([`Events::frame`](super::Events::frame)). To a request whose `traceparent` is a valid one of
/// the version `00` of the W3C's Trace Context, as `continued` says, the reply gives its trace ID,
/// its second part, in those places instead, whose trace it continues, as the copy says the API
/// continues the trace of a valid one. A reply of [`Reply::untraced`] gives what
/// [`Reply::untraced`] says instead.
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

/// The trace ID of `traceparent`, its second part, where it is a valid one of the version `00` of
/// the W3C's Trace Context: four parts between `-`, which are `00`, a trace ID of 32 digits of
/// hexadecimal in small letters, a parent's ID of 16 and flags of 2, where neither ID is all
/// zeros. That is the trace that the reply to a request that carried it continues, as the copy
/// says that the API continues the trace of a valid one. `None` otherwise, as for a `traceparent`
/// of another version, which no test sends.
fn continued(traceparent: &str) -> Option<&str> {
    let hex = |part: &str, digits: usize| {
        part.len() == digits
            && part
                .bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
    };
    let not_zeros = |part: &str| part.bytes().any(|b| b != b'0');
    let parts: Vec<&str> = traceparent.split('-').collect();
    let [version, trace_id, parent_id, flags] = parts.as_slice() else {
        return None;
    };
    let valid = *version == "00"
        && hex(trace_id, 32)
        && hex(parent_id, 16)
        && hex(flags, 2)
        && not_zeros(trace_id)
        && not_zeros(parent_id);
    valid.then_some(*trace_id)
}

/// The header `Server-Timing` of the trace context of `trace_id` and [`SPAN_ID`].
fn timing(trace_id: &str) -> (String, String) {
    (
        "Server-Timing".to_owned(),
        format!("trace;desc=00-{trace_id}-{SPAN_ID}-01"),
    )
}
