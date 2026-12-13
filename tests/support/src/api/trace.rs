//! The trace context that a reply of the stand-in gives in its `Server-Timing`, as
//! `trace;desc=<traceparent>`.

use super::TRACE_ID;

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
        (
            "Server-Timing".to_owned(),
            format!("trace;desc=00-{TRACE_ID}-{SPAN_ID}-01"),
        ),
    ]
}

/// Gives `headers`, a reply's, the trace context of a reply that continues the trace of a request
/// whose `traceparent` is `traceparent`, as the copy says that the API continues a valid one: of
/// the request's trace ID, and of [`SPAN_ID`], in place of their `Server-Timing`. Leaves them as
/// they are where the request carried no `traceparent`, or one whose trace ID, its second part,
/// is not 32 digits of hexadecimal in small letters.
pub fn continue_in(headers: &mut Vec<(String, String)>, traceparent: Option<&str>) {
    let Some(trace_id) = traceparent.and_then(|traceparent| traceparent.split('-').nth(1)) else {
        return;
    };
    let is_hex = trace_id.len() == 32
        && trace_id
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b));
    if is_hex {
        headers.retain(|(name, _)| name != "Server-Timing");
        let timing = format!("trace;desc=00-{trace_id}-{SPAN_ID}-01");
        headers.push(("Server-Timing".to_owned(), timing));
    }
}
