//! When the shell waits to send what it holds, and what ends the wait (SHELL-048).

use serde_json::{Value, json};
use test_support::Events;

use crate::support::telemetry::{
    CONSENT, SEND_EVERY, consent, consent_lines, consent_reads, fail_to_read_capabilities,
    read_capabilities, read_sessions, sending, sending_with_stream, sent_and_logged,
    wait_for_no_wait, wait_for_waits,
};
use crate::support::{FIRST, Started, next_message, opened, renew, with_a_stream};

/// Ends the shell's wait to send of `started`, an app that [`sending`] or [`sending_with_stream`]
/// started, and reads that the shell, once it waits again after the line of the try of its batch
/// of the lines, has begun 2 waits to send in all: the one that ended as it sent, and the one that
/// it began after it.
fn sent_after_the_first_wait(started: &Started) {
    sent_and_logged(started);
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    assert_eq!(started.device.waits_begun(SEND_EVERY), 2);
}

/// An app that [`sending_with_stream`] started, whose stream, while the shell is in its wait of
/// [`SEND_EVERY`], sent the frame `event`, of the ID `id` where it has one and of the payload
/// `data`, once the window has got the frame.
fn sending_after_a_frame(event: &str, id: Option<&str>, data: &Value) -> Started {
    let events = Events::new();
    let (started, frames) = sending_with_stream(&events);
    events.frame(event, id, data);
    next_message(&frames, "frame");
    started
}

#[test]
fn shell_048_a_consent_that_startup_tells_and_that_the_shell_holds_ends_no_wait() {
    let consented = json!({ "consented": true });
    let started = sending_after_a_frame("telemetry_consent.updated", Some(FIRST), &consented);

    sent_after_the_first_wait(&started);
}

#[test]
fn shell_048_a_frame_that_tells_that_the_person_doesnt_consent_ends_the_wait_and_begins_none() {
    let withheld = json!({ "consented": false });
    let started = sending_after_a_frame("telemetry_consent.updated", Some(FIRST), &withheld);

    wait_for_no_wait(&started);
    // The person of new tokens is asked, and doesn't consent either, so the shell begins no wait
    // after the answer's line: a wait that it began once the frame had ended the first came before
    // that line.
    started.api.reply(CONSENT, consent(false));
    renew(&started);
    assert_eq!(
        consent_lines(&started, 2),
        [json!("given"), json!("withheld")]
    );
    assert_eq!(started.device.waits_begun(SEND_EVERY), 1);
}

#[test]
fn shell_048_a_replay_cut_short_ends_the_wait_and_the_shell_asks_for_the_consent_again() {
    let started = sending_after_a_frame("stream.opened", None, &opened(true, 25));

    // The shell asks again, whose answer is that the person consents, and then waits again.
    assert_eq!(consent_lines(&started, 2), [json!("given"), json!("given")]);
    assert_eq!(consent_reads(&started).len(), 2);
    wait_for_waits(&started, 2);
}

#[test]
fn shell_048_a_read_of_the_capabilities_that_fails_ends_no_wait_and_leaves_the_sending() {
    let started = sending();
    fail_to_read_capabilities(&started);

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

    read_capabilities(&started, Some(true), &Value::Null);

    // The shell holds the consent that the frame told it, so it waits to send, and asks nothing.
    wait_for_waits(&started, 1);
    assert!(consent_reads(&started).is_empty());
}
