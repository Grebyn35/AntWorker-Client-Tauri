//! What the sender's bounds of an answer hold of the stream's open, whose answer has no end: its
//! head within the request's 30 seconds (SHELL-024), and its body bounded by its frames alone
//! (SHELL-025).

use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Events, Reply};

use crate::support::{signed_in, started, wait_for};

/// The stream's operation.
const OPEN: &str = "GET /v1/users/me/events";

/// The request's 30 seconds.
const ANSWER_WAIT: Duration = Duration::from_secs(30);

#[test]
fn shell_024_the_streams_open_waits_30_seconds_for_its_head_and_none_for_its_body() {
    let started = started();
    let events = Events::new();
    started.api.replies(
        OPEN,
        vec![Reply::events(&Events::new()).held(), Reply::events(&events)],
    );
    signed_in(&started, "A1", "R1");
    assert_eq!(started.api.wait_for_opens(1).len(), 1);

    // The head of the first open doesn't come within its 30 seconds.
    started.device.wait_until_shell_waits_for(ANSWER_WAIT);
    started.device.pass_the_wait_of(ANSWER_WAIT);
    let unanswered = started.wait_for_line("request.unanswered");
    assert_eq!(unanswered["operation"], OPEN);
    started
        .device
        .wait_until_shell_waits_for(Duration::from_secs(1));
    started.device.pass_the_wait_of(Duration::from_secs(1));
    assert_eq!(started.api.wait_for_opens(2).len(), 2);

    // The second's head came, and no wait of 30 seconds bounds its body.
    started
        .device
        .wait_until_shell_waits_for(Duration::from_secs(45));
    assert_eq!(started.device.waits_of(ANSWER_WAIT), 0);
}

#[test]
fn shell_025_the_streams_body_is_bounded_by_its_frames_alone() {
    let started = started();
    let events = Events::new();
    started.api.reply(OPEN, Reply::events(&events));
    let frames = started.messages("frame");
    signed_in(&started, "A1", "R1");
    let more = "x".repeat(900 * 1024);

    // Five frames of 900 KiB each, more than 4,194,304 bytes in all.
    for _ in 0..5 {
        events.raw(
            format!(
                "event: telemetry_consent.updated\nid: 0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8\ndata: {{\"data\":{{\"consented\":true}},\"trace_id\":null,\"more\":\"{more}\"}}\n\n"
            )
            .as_bytes(),
        );
    }

    let read: Vec<Value> = (0..5)
        .map(|_| wait_for("a frame reaches the window", || frames.try_recv().ok()))
        .collect();
    assert!(
        read.iter()
            .all(|frame| frame["data"] == json!({ "consented": true }))
    );
}
