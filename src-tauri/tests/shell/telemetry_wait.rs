//! When the shell waits to send what it holds, and what ends the wait (SHELL-048).

use serde_json::json;
use test_support::Events;

use crate::support::telemetry::{
    CAPABILITIES, SEND_EVERY, consent_reads, read_capabilities, read_sessions, sending,
    sending_with_stream, sent, wait_for_waits,
};
use crate::support::{FIRST, Started, next_message, plain, refused, with_a_stream};

/// Ends the shell's wait to send of `started`, an app that [`sending`] or [`sending_with_stream`]
/// started, and reads that the shell, once it waits again, has begun 2 waits to send in all: the
/// one that ended as it sent, and the one that it began after it.
fn sent_after_the_first_wait(started: &Started) {
    sent(started, 3);
    wait_for_waits(started, 2);
    assert_eq!(started.device.waits_begun(SEND_EVERY), 2);
}

#[test]
fn shell_048_a_consent_that_startup_tells_and_that_the_shell_holds_ends_no_wait() {
    let events = Events::new();
    let (started, frames) = sending_with_stream(&events);
    events.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    next_message(&frames, "frame");

    sent_after_the_first_wait(&started);
}

#[test]
fn shell_048_a_read_of_the_capabilities_that_fails_ends_no_wait_and_leaves_the_sending() {
    let started = sending();
    started
        .api
        .reply(CAPABILITIES, refused(500, "request.internal_error"));
    assert!(started.send(plain(CAPABILITIES)).is_err());

    sent_after_the_first_wait(&started);
}

#[test]
fn shell_048_the_shell_waits_to_send_only_once_it_has_read_the_capabilities_though_a_frame_told_the_consent()
 {
    let events = Events::new();
    let (started, frames) = with_a_stream(&events);
    // The read of the session takes up the store's tokens, at which the stream opens
    // (STARTUP-013), before any answer of the capabilities.
    read_sessions(&started, 1);
    assert_eq!(started.api.wait_for_opens(1).len(), 1);
    events.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    next_message(&frames, "frame");

    read_sessions(&started, 1);

    // No try carried a `traceparent`, which a try carries while the shell may send what it holds
    // (SHELL-056), and the shell began no wait to send.
    let requests = started.api.requests();
    assert!(
        requests
            .iter()
            .all(|request| request.header("traceparent").is_none()),
        "{requests:?}"
    );
    assert_eq!(started.device.waits_begun(SEND_EVERY), 0);

    read_capabilities(&started, Some(true));

    // The shell holds the consent that the frame told it, so it waits to send, and asks nothing.
    wait_for_waits(&started, 1);
    assert!(consent_reads(&started).is_empty());
}
