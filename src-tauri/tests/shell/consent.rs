//! When the shell asks whether the person consents to the sending of their telemetry
//! (SHELL-049), and what it holds of a consent that `startup` tells it (SHELL-054).

use std::sync::mpsc::Receiver;

use serde_json::{Value, json};
use test_support::{Events, Received, Reply};

use crate::support::telemetry::{
    CAPABILITIES, CONSENT, SEND_EVERY, TRACES, consent, consent_levels, consent_lines,
    consent_reads, fail_to_read_capabilities, offered_with_consent, path, read_capabilities,
    read_sessions, records, refuse_batch, sending, sent_after_a_read, wait_for_waits,
};
use crate::support::{
    FIRST, SECOND, Started, next_message, opened, refused, renew, send_line, signed_in, started,
    started_with_a_session, wait_for, with_a_stream,
};

/// An app that keeps a session's tokens, whose stream the stand-in answers with `events`, and
/// whose reads of the consent it answers with `replies`: the shell has asked for the consent, and
/// the stream is open. It gives what the window gets of the frames, too.
fn asking_with_a_stream(events: &Events, replies: Vec<Reply>) -> (Started, Receiver<Value>) {
    let (started, frames) = with_a_stream(events);
    offered_with_consent(&started, replies, Some(true));
    wait_for("the shell asks for the consent", || {
        (!consent_reads(&started).is_empty()).then_some(())
    });
    assert_eq!(started.api.wait_for_opens(1).len(), 1);
    (started, frames)
}

/// An app whose store of secrets held a session's tokens, whose read of the consent, once the
/// capabilities offered the telemetry, `startup` couldn't read, and whose next the stand-in answers
/// with the person's consent.
fn unread_at_first() -> Started {
    let started = started_with_a_session();
    offered_with_consent(
        &started,
        vec![refused(500, "request.internal_error"), consent(true)],
        Some(true),
    );
    assert_eq!(consent_lines(&started, 1), [json!("unread")]);
    started
}

/// Waits until the shell of `started` waits to send, and gives each request that the stand-in
/// took, in their order.
fn requests_once_waiting(started: &Started) -> Vec<Received> {
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    started.api.requests()
}

/// Waits until the shell of `started` waits to send, and gives the `Authorization` of each read of
/// the consent that the stand-in took, in their order, or an empty text where a read carried none.
fn asked_once_waiting(started: &Started) -> Vec<String> {
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    consent_reads(started)
        .iter()
        .map(|read| read.header("authorization").unwrap_or_default().to_owned())
        .collect()
}

#[test]
fn shell_049_the_shell_asks_once_the_capabilities_offer_the_telemetry_while_a_session_is_kept() {
    let started = started_with_a_session();
    offered_with_consent(&started, vec![consent(true)], Some(false));
    read_capabilities(&started, None, &Value::Null);
    read_capabilities(&started, Some(true), &Value::Null);

    let requests = requests_once_waiting(&started);
    let paths: Vec<&str> = requests
        .iter()
        .map(|request| request.path.as_str())
        .collect();
    let capabilities = "/v1/capabilities";
    assert_eq!(
        paths,
        [capabilities, capabilities, capabilities, path(CONSENT)]
    );
    assert_eq!(requests[3].header("authorization"), Some("Bearer A0"));
    assert_eq!(consent_lines(&started, 1), [json!("given")]);
    assert_eq!(consent_levels(&started, 1), [json!("info")]);
}

#[test]
fn shell_049_the_shell_asks_nothing_while_no_session_is_kept() {
    let started = started();
    offered_with_consent(&started, vec![consent(true)], Some(true));
    signed_in(&started, "A1", "R1");

    assert_eq!(asked_once_waiting(&started), ["Bearer A1"]);
}

#[test]
fn shell_049_the_shell_asks_nothing_more_while_an_answer_is_under_way() {
    let started = started_with_a_session();
    offered_with_consent(&started, vec![consent(true).held()], Some(true));
    assert_eq!(started.api.wait_for_requests(2).len(), 2);
    read_capabilities(&started, Some(true), &Value::Null);
    started.api.release();

    started.device.wait_until_shell_waits_for(SEND_EVERY);
    assert_eq!(consent_reads(&started).len(), 1);
}

#[test]
fn shell_049_a_further_answer_of_the_capabilities_asks_nothing_where_the_shell_knows_the_consent() {
    let started = sending();
    assert_eq!(consent_reads(&started).len(), 1);

    read_capabilities(&started, Some(true), &Value::Null);

    // The answer ends the shell's wait to send, and the shell begins another once it has dealt
    // with the answer.
    wait_for_waits(&started, 2);
    assert_eq!(consent_reads(&started).len(), 1);
}

#[test]
fn shell_049_a_consent_that_couldnt_be_read_is_asked_again_at_the_next_capabilities() {
    let started = unread_at_first();
    read_sessions(&started, 1);
    assert_eq!(consent_reads(&started).len(), 1);

    read_capabilities(&started, Some(true), &Value::Null);

    started.device.wait_until_shell_waits_for(SEND_EVERY);
    assert_eq!(consent_reads(&started).len(), 2);
    assert_eq!(
        consent_lines(&started, 2),
        [json!("unread"), json!("given")]
    );
    assert_eq!(consent_levels(&started, 2), [json!("info"), json!("info")]);
}

#[test]
fn shell_049_a_consent_that_couldnt_be_read_is_asked_again_at_the_next_tokens_and_not_at_a_failed_read()
 {
    // The second app's read of the capabilities fails, which is no answer of 200 to them: the shell
    // asks nothing at it, and their last answer of 200 still offers the telemetry.
    for failed_read in [false, true] {
        let started = unread_at_first();
        if failed_read {
            fail_to_read_capabilities(&started);
        }

        renew(&started);

        let asked = asked_once_waiting(&started);
        assert_eq!(asked, ["Bearer A0", "Bearer A1"], "{failed_read}");
    }
}

#[test]
fn shell_049_new_tokens_ask_nothing_after_a_batch_is_refused_with_feature_disabled() {
    let started = sending();
    refuse_batch(&started, TRACES, refused(503, "request.feature_disabled"));
    renew(&started);

    read_capabilities(&started, Some(true), &Value::Null);

    // The person of the new tokens is asked only once the capabilities have been read again.
    let requests = requests_once_waiting(&started);
    let asked: Vec<&str> = requests
        .iter()
        .map(|request| request.path.as_str())
        .filter(|asked| [path(CAPABILITIES), path(CONSENT)].contains(asked))
        .collect();
    let (capabilities, read) = (path(CAPABILITIES), path(CONSENT));
    assert_eq!(asked, [capabilities, read, capabilities, read]);
    let reads = consent_reads(&started);
    assert_eq!(reads[1].header("authorization"), Some("Bearer A1"));
}

#[test]
fn shell_049_an_answer_for_tokens_that_the_shell_no_longer_keeps_tells_it_nothing() {
    let started = started_with_a_session();
    offered_with_consent(
        &started,
        vec![consent(true).held(), consent(false)],
        Some(true),
    );
    assert_eq!(started.api.wait_for_requests(2).len(), 2);
    renew(&started);
    started.api.release();

    assert_eq!(
        consent_lines(&started, 2),
        [json!("given"), json!("withheld")]
    );
    assert_eq!(consent_levels(&started, 2), [json!("info"), json!("info")]);
    assert_eq!(consent_reads(&started).len(), 2);
    assert_eq!(started.device.waits_begun(SEND_EVERY), 0);
}

#[test]
fn shell_054_a_consent_that_startup_tells_takes_the_place_of_the_answer_under_way() {
    let events = Events::new();
    let (started, frames) = asking_with_a_stream(&events, vec![consent(true).held()]);

    events.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": false }),
    );
    next_message(&frames, "frame");
    started.api.release();

    // The answer that came after the frame tells the shell nothing: it sends nothing, and holds
    // nothing, such as the window's line, until a frame tells that the person consents.
    assert_eq!(
        started.wait_for_line("telemetry.consent")["consent"],
        "given"
    );
    events.frame("stream.beat", None, &json!({}));
    next_message(&frames, "frame");
    assert_eq!(started.device.waits_begun(SEND_EVERY), 0);
    send_line(&started, "while.withheld");
    events.frame(
        "telemetry_consent.updated",
        Some(SECOND),
        &json!({ "consented": true }),
    );
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    let batches = sent_after_a_read(&started);
    let held = crate::support::telemetry::events(&records(&batches[2]));
    assert!(
        !held.iter().any(|event| event == "while.withheld"),
        "{held:?}"
    );
}

#[test]
fn shell_054_a_consent_that_may_be_old_is_asked_again_and_the_answer_under_way_tells_nothing() {
    let events = Events::new();
    let replies = vec![consent(true).held(), consent(false)];
    let (started, frames) = asking_with_a_stream(&events, replies);

    events.frame("stream.opened", None, &opened(true, 25));
    next_message(&frames, "frame");
    started.api.release();

    // The answer that came after the frame tells the shell nothing, and it asks again, whose
    // answer is that the person doesn't consent: it sends nothing.
    assert_eq!(
        consent_lines(&started, 2),
        [json!("given"), json!("withheld")]
    );
    assert_eq!(consent_reads(&started).len(), 2);
    assert_eq!(started.device.waits_begun(SEND_EVERY), 0);
}

#[test]
fn shell_054_a_consent_that_may_be_old_is_asked_again_where_the_shell_holds_it_withheld_or_unread()
{
    let unread = refused(500, "request.internal_error");
    for (first, known) in [(consent(false), "withheld"), (unread, "unread")] {
        let events = Events::new();
        let (started, frames) = asking_with_a_stream(&events, vec![first, consent(true)]);
        assert_eq!(consent_lines(&started, 1), [json!(known)]);

        events.frame("stream.opened", None, &opened(true, 25));
        next_message(&frames, "frame");

        assert_eq!(
            consent_lines(&started, 2),
            [json!(known), json!("given")],
            "{known}"
        );
        assert_eq!(consent_reads(&started).len(), 2, "{known}");
    }
}
