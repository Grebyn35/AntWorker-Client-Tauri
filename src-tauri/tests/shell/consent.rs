//! When the shell asks whether the person consents to the sending of their telemetry
//! (SHELL-049), and what it holds of a consent that `startup` tells it (SHELL-054).

use serde_json::json;
use test_support::{Events, Reply};

use crate::support::telemetry::{
    CAPABILITIES, CONSENT, SEND_EVERY, TRACES, consent, consent_levels, consent_lines,
    consent_reads, path, read_capabilities, sending, taking, wait_for_try,
};
use crate::support::{
    CURRENT, FIRST, OPEN, SECOND, current, opened, refused, renew, session, signed_in, started,
    started_with_a_session, wait_for,
};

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
    assert_eq!(consent_levels(&started, 1), [json!("info")]);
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
    started.send(current()).expect("the session is read");
    assert_eq!(consent_reads(&started).len(), 1);

    read_capabilities(&started, Some(true));

    started.device.wait_until_shell_waits_for(SEND_EVERY);
    assert_eq!(consent_reads(&started).len(), 2);
    assert_eq!(
        consent_lines(&started, 2),
        [json!("unread"), json!("given")]
    );
    assert_eq!(consent_levels(&started, 2), [json!("info"), json!("info")]);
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
fn shell_049_new_tokens_ask_nothing_after_a_batch_is_refused_with_feature_disabled() {
    let started = sending();
    started
        .api
        .reply(TRACES, refused(503, "request.feature_disabled"));
    started.device.pass_the_wait_of(SEND_EVERY);
    wait_for_try(&started, TRACES);
    renew(&started);

    read_capabilities(&started, Some(true));

    // The person of the new tokens is asked only once the capabilities have been read again.
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    let requests = started.api.requests();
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
    assert_eq!(consent_levels(&started, 2), [json!("info"), json!("info")]);
    assert_eq!(consent_reads(&started).len(), 2);
    assert_eq!(started.device.waits_begun(SEND_EVERY), 0);
}

#[test]
fn shell_054_a_consent_that_startup_tells_takes_the_place_of_the_answer_under_way() {
    let started = started_with_a_session();
    let events = Events::new();
    started.api.reply(OPEN, Reply::events(&events));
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
        Some(FIRST),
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
        Some(SECOND),
        &json!({ "consented": true }),
    );
    started.device.wait_until_shell_waits_for(SEND_EVERY);
}

#[test]
fn shell_054_a_consent_that_may_be_old_is_asked_again_and_the_answer_under_way_tells_nothing() {
    let started = started_with_a_session();
    let events = Events::new();
    started.api.reply(OPEN, Reply::events(&events));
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

    events.frame("stream.opened", None, &opened(true, 25));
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
