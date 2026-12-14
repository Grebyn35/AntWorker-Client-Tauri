//! What ends the shell's wait to send what it holds (SHELL-048).

use serde_json::json;
use test_support::Events;

use crate::support::telemetry::{SEND_EVERY, sending_with_stream, sent};
use crate::support::{FIRST, next_message, wait_for};

#[test]
fn shell_048_a_consent_that_startup_tells_and_that_the_shell_holds_ends_no_wait() {
    let events = Events::new();
    let started = sending_with_stream(&events);
    let frames = started.messages("frame");
    events.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    next_message(&frames, "frame");

    sent(&started, 3);

    // The wait that ended as the shell sent, and the one that it began after it.
    wait_for("the shell began 2 waits to send", || {
        (started.device.waits_begun(SEND_EVERY) >= 2).then_some(())
    });
    assert_eq!(started.device.waits_begun(SEND_EVERY), 2);
}
