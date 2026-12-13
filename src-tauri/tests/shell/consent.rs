//! When the shell asks whether the person consents to the sending of their telemetry
//! (SHELL-049), and what it holds of a consent that `startup` tells it (SHELL-054).

use serde_json::json;
use test_support::{Events, Reply};

use crate::support::telemetry::{
    CONSENT, SEND_EVERY, consent, consent_lines, consent_reads, path, read_capabilities,
    started_with_a_session, taking,
};
use crate::support::{
    CURRENT, REFRESH, Started, expired, refused, renewed, session, signed_in, started, wait_for,
};

/// Renews the session's tokens of `started` to `A1` and `R1`, by a read of the session that the
/// API refuses with `request.access_token_expired`, and a refresh.
fn renew(started: &Started) {
    started
        .api
        .replies(CURRENT, vec![expired(), Reply::json(200, &session())]);
    started.api.reply(REFRESH, renewed("A1", "R1"));
    started
        .send(json!({ "operation": CURRENT }))
        .expect("the session is read");
}

#[test]
fn shell_049_the_shell_asks_once_the_capabilities_offer_the_telemetry_while_a_session_is_kept() {
    let started = started_with_a_session();
    started.api.reply(CONSENT, consent(true));
    taking(&started);
    read_capabilities(&started, Some(false));
    read_capabilities(&started, None);
    read_capabilities(&started, Some(true));

    started.device.wait_until_shell_waits_for(SEND_EVERY);
    let requests = started.api.requests();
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
}

#[test]
fn shell_049_the_shell_asks_nothing_while_no_session_is_kept() {
    let started = started();
    started.api.reply(CONSENT, consent(true));
    taking(&started);
    read_capabilities(&started, Some(true));
    signed_in(&started, "A1", "R1");

    started.device.wait_until_shell_waits_for(SEND_EVERY);
    let reads = consent_reads(&started);
    assert_eq!(reads.len(), 1);
    assert_eq!(reads[0].header("authorization"), Some("Bearer A1"));
}

#[test]
fn shell_049_the_shell_asks_nothing_more_while_an_answer_is_under_way() {
    let started = started_with_a_session();
    started.api.reply(CONSENT, consent(true).held());
    taking(&started);
    read_capabilities(&started, Some(true));
    assert_eq!(started.api.wait_for_requests(2).len(), 2);
    read_capabilities(&started, Some(true));
    started.api.release();

    started.device.wait_until_shell_waits_for(SEND_EVERY);
    assert_eq!(consent_reads(&started).len(), 1);
}

#[test]
fn shell_049_a_consent_that_couldnt_be_read_is_asked_again_at_the_next_capabilities() {
    let started = started_with_a_session();
    started.api.replies(
        CONSENT,
        vec![refused(500, "request.internal_error"), consent(true)],
    );
    taking(&started);
    read_capabilities(&started, Some(true));
    assert_eq!(consent_lines(&started, 1), [json!("unread")]);
    started.api.reply(CURRENT, Reply::json(200, &session()));
    started
        .send(json!({ "operation": CURRENT }))
        .expect("the session is read");
    assert_eq!(consent_reads(&started).len(), 1);

    read_capabilities(&started, Some(true));

    started.device.wait_until_shell_waits_for(SEND_EVERY);
    assert_eq!(consent_reads(&started).len(), 2);
    assert_eq!(
        consent_lines(&started, 2),
        [json!("unread"), json!("given")]
    );
}

#[test]
fn shell_049_a_consent_that_couldnt_be_read_is_asked_again_at_the_next_tokens() {
    let started = started_with_a_session();
    started.api.replies(
        CONSENT,
        vec![refused(500, "request.internal_error"), consent(true)],
    );
    taking(&started);
    read_capabilities(&started, Some(true));
    assert_eq!(consent_lines(&started, 1), [json!("unread")]);

    renew(&started);

    started.device.wait_until_shell_waits_for(SEND_EVERY);
    let reads = consent_reads(&started);
    assert_eq!(reads.len(), 2);
    assert_eq!(reads[1].header("authorization"), Some("Bearer A1"));
}

#[test]
fn shell_049_an_answer_for_tokens_that_the_shell_no_longer_keeps_tells_it_nothing() {
    let started = started_with_a_session();
    started
        .api
        .replies(CONSENT, vec![consent(true).held(), consent(false)]);
    taking(&started);
    read_capabilities(&started, Some(true));
    assert_eq!(started.api.wait_for_requests(2).len(), 2);
    renew(&started);
    started.api.release();

    assert_eq!(
        consent_lines(&started, 2),
        [json!("given"), json!("withheld")]
    );
    assert_eq!(consent_reads(&started).len(), 2);
    assert_eq!(started.device.waits_begun(SEND_EVERY), 0);
}

#[test]
fn shell_054_a_consent_that_startup_tells_takes_the_place_of_the_answer_under_way() {
    let started = started_with_a_session();
    let events = Events::new();
    started
        .api
        .reply("GET /v1/users/me/events", Reply::events(&events));
    started.api.reply(CONSENT, consent(true).held());
    taking(&started);
    let frames = started.messages("frame");
    read_capabilities(&started, Some(true));
    wait_for("the shell asks for the consent", || {
        (!consent_reads(&started).is_empty()).then_some(())
    });
    assert_eq!(started.api.wait_for_opens(1).len(), 1);

    events.frame(
        "telemetry_consent.updated",
        Some("0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8"),
        &json!({ "consented": false }),
    );
    wait_for("the frame reaches the window", || frames.try_recv().ok());
    started.api.release();

    // The answer that came after the frame tells the shell nothing: it sends nothing.
    assert_eq!(
        started.wait_for_line("telemetry.consent")["consent"],
        "given"
    );
    events.frame("stream.beat", None, &json!({}));
    wait_for("the beat reaches the window", || frames.try_recv().ok());
    assert_eq!(started.device.waits_begun(SEND_EVERY), 0);
    events.frame(
        "telemetry_consent.updated",
        Some("1c2d3e4f-5061-4b72-9c83-a4b5c6d7e8f9"),
        &json!({ "consented": true }),
    );
    started.device.wait_until_shell_waits_for(SEND_EVERY);
}

#[test]
fn shell_054_a_consent_that_may_be_old_is_asked_again_and_the_answer_under_way_tells_nothing() {
    let started = started_with_a_session();
    let events = Events::new();
    started
        .api
        .reply("GET /v1/users/me/events", Reply::events(&events));
    started
        .api
        .replies(CONSENT, vec![consent(true).held(), consent(false)]);
    taking(&started);
    let frames = started.messages("frame");
    read_capabilities(&started, Some(true));
    wait_for("the shell asks for the consent", || {
        (!consent_reads(&started).is_empty()).then_some(())
    });
    assert_eq!(started.api.wait_for_opens(1).len(), 1);

    events.frame(
        "stream.opened",
        None,
        &json!({ "truncated": true, "heartbeat_seconds": 25 }),
    );
    wait_for("the frame reaches the window", || frames.try_recv().ok());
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
