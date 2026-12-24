//! The trace ID of an answer's `Server-Timing`: one that comes in several lines, of which a list
//! field is one list (RFC 9110, 5.3), and one whose span's ID is none (SHELL-026).

use test_support::{Reply, SPAN_ID};

use crate::support::{OTHER_TRACE_ID, line_of_a_change, member};

#[test]
fn shell_026_a_trace_id_in_the_second_line_of_server_timing_is_the_lines() {
    let line = line_of_a_change(
        Reply::json(200, &member())
            .untraced()
            .header("Server-Timing", "cache;dur=2")
            .header(
                "Server-Timing",
                &format!("trace;desc=00-{OTHER_TRACE_ID}-{SPAN_ID}-01"),
            ),
    );

    assert_eq!(line["trace_id"], OTHER_TRACE_ID);
}

#[test]
fn shell_026_the_trace_id_of_a_traceparent_whose_spans_id_is_none_is_the_lines() {
    // TEST-04's exception: the copy gives `Server-Timing` a `traceparent`, in whose form, of the
    // Trace Context of the World Wide Web Consortium (W3C), a span's ID is 16 digits of
    // hexadecimal in small letters, not all of them zeros.
    for span_id in ["0000000000000000", "00F067AA0BA902B7", "f067aa0ba902b7"] {
        let line = line_of_a_change(Reply::json(200, &member()).untraced().header(
            "Server-Timing",
            &format!("trace;desc=00-{OTHER_TRACE_ID}-{span_id}-01"),
        ));

        assert_eq!(line["trace_id"], OTHER_TRACE_ID, "{span_id}");
    }
}
