//! The answer of `startup` to whether the person consents to the sending of their telemetry
//! (STARTUP-010), and what the stream's frames tell the shell of the consent (STARTUP-017).

use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Events, Reply};

use crate::support::telemetry::{
    CONSENT, SEND_EVERY, consent, consent_lines, consent_reads, path, read_capabilities, sending,
    sent, started_with_a_session, taking,
};
use crate::support::{OPEN, STREAM_FIRST_FRAME_WAIT, Started, opens, refused, send_line, wait_for};

/// The IDs of frames.
const FIRST: &str = "0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8";
const SECOND: &str = "1c2d3e4f-5061-4b72-9c83-a4b5c6d7e8f9";

/// Has the shell of `started` ask for the consent, which the stand-in answers with `reply`, and
/// gives what the log says that `startup` answered.
fn answered(started: &Started, reply: Reply) -> Value {
    started.api.reply(CONSENT, reply);
    taking(started);
    read_capabilities(started, Some(true));
    started.wait_for_line("telemetry.consent")["consent"].clone()
}

#[test]
fn startup_010_the_consent_is_read_through_the_sender_and_given_where_it_is_true() {
    let started = started_with_a_session();

    assert_eq!(answered(&started, consent(true)), json!("given"));
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    let read = started
        .api
        .requests()
        .into_iter()
        .find(|request| request.path == path(CONSENT))
        .expect("the consent is read");
    assert_eq!(read.method, "GET");
    assert_eq!(read.header("authorization"), Some("Bearer A0"));
}

#[test]
fn startup_010_the_consent_is_withheld_where_it_is_false() {
    let started = started_with_a_session();

    assert_eq!(answered(&started, consent(false)), json!("withheld"));
    assert_eq!(started.device.waits_begun(SEND_EVERY), 0);
}

#[test]
fn startup_010_a_read_that_ends_with_a_failure_is_unread() {
    let undocumented = Reply::undocumented(202, "application/json", b"{}".to_vec());
    for reply in [refused(500, "request.internal_error"), undocumented] {
        let started = started_with_a_session();

        assert_eq!(answered(&started, reply), json!("unread"));
    }
}

/// An app that sends its telemetry, as [`sending`] makes one, whose stream, which it opened again
/// once the first went quiet, sends `events`.
fn sending_on(events: &Events) -> Started {
    // `sending` opens the stream with the stand-in's stream of no frame, and the next open gets
    // `events`.
    let started = sending();
    assert_eq!(started.api.opens().len(), 1);
    started.api.reply(OPEN, Reply::events(events));
    // The shell takes the next stream once the first goes quiet.
    started.device.pass_the_wait_of(STREAM_FIRST_FRAME_WAIT);
    started
        .device
        .wait_until_shell_waits_for(Duration::from_secs(1));
    started.device.pass_the_wait_of(Duration::from_secs(1));
    assert_eq!(opens(&started, 2).len(), 2);
    started
}

#[test]
fn startup_017_a_frame_of_the_consent_tells_the_shell_whether_the_person_consents() {
    let events = Events::new();
    let started = sending_on(&events);

    events.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": false }),
    );
    wait_for("the shell stops sending", || {
        (started.device.waits_of(SEND_EVERY) == 0).then_some(())
    });
    events.frame(
        "telemetry_consent.updated",
        Some(SECOND),
        &json!({ "consented": true }),
    );
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    send_line(&started, "after.consent");

    let batches = sent(&started, 1);
    assert_eq!(batches[0].path, "/v1/users/me/telemetry/logs");
}

#[test]
fn startup_017_a_replay_cut_short_has_the_shell_ask_for_the_consent_again() {
    let events = Events::new();
    let started = sending_on(&events);
    started.api.reply(CONSENT, consent(false));
    let frames = started.messages("frame");

    events.frame(
        "stream.opened",
        None,
        &json!({ "truncated": true, "heartbeat_seconds": 25 }),
    );
    wait_for("the frame reaches the window", || frames.try_recv().ok());

    assert_eq!(
        consent_lines(&started, 2),
        [json!("given"), json!("withheld")]
    );
    assert_eq!(consent_reads(&started).len(), 2);
}

#[test]
fn startup_017_a_stream_opened_whose_replay_wasnt_cut_short_tells_the_shell_nothing_of_the_consent()
{
    let events = Events::new();
    let started = sending_on(&events);
    started.api.reply(CONSENT, consent(false));
    let frames = started.messages("frame");

    events.frame(
        "stream.opened",
        None,
        &json!({ "truncated": false, "heartbeat_seconds": 25 }),
    );
    wait_for("the frame reaches the window", || frames.try_recv().ok());

    // A consent that the shell knew nothing of would be asked for before what it holds is sent.
    send_line(&started, "after.frame");
    assert!(!sent(&started, 1).is_empty());
    assert_eq!(consent_reads(&started).len(), 1);
}
