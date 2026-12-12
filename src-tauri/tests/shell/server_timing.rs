//! The trace ID of an answer whose `Server-Timing` comes in several lines, of which a list field
//! is one list (RFC 9110, 5.3) (SHELL-026).

use test_support::Reply;

use crate::support::{CHANGE_ROLE, OTHER_TRACE_ID, change_role, member, started};

#[test]
fn shell_026_a_trace_id_in_the_second_line_of_server_timing_is_the_lines() {
    let started = started();
    started.api.reply(
        CHANGE_ROLE,
        Reply::json(200, &member())
            .untraced()
            .header("Server-Timing", "cache;dur=2")
            .header(
                "Server-Timing",
                &format!("trace;desc=00-{OTHER_TRACE_ID}-00f067aa0ba902b7-01"),
            ),
    );

    started
        .send(change_role("admin"))
        .expect("the request succeeds");
    let line = started.wait_for_line("request.answered");

    assert_eq!(line["trace_id"], OTHER_TRACE_ID);
}
