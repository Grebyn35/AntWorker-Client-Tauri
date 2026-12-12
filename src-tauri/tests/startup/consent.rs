//! The answer of `startup` to whether the person consents to the sending of their telemetry
//! (STARTUP-010).

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::telemetry::{
    CONSENT, SEND_EVERY, consent, path, read_capabilities, started_with_a_session, taking,
};
use crate::support::{Started, refused};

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
