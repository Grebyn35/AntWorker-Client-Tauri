//! The session that the window asks for at its start (STARTUP-008).

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    CURRENT, SESSION, Started, app, expired, kept, refused, renewed, session, started,
    unauthenticated,
};

const REFRESH: &str = "POST /v1/sessions/refresh";

/// Asks the shell for the session, as the window's code would.
fn asked(started: &Started) -> Result<Value, Value> {
    started.command_of("startup", "session", json!({}))
}

/// An app that has started, whose store of secrets holds a session's tokens.
fn started_with_a_session() -> Started {
    let started = started();
    started
        .device
        .keep_secret(&app(&started), SESSION, &kept("A0", "R0"));
    started
}

#[test]
fn startup_008_the_session_is_none_where_no_tokens_are_kept() {
    let started = started();
    started.api.reply(CURRENT, Reply::json(200, &session()));

    assert_eq!(asked(&started), Ok(json!({ "kind": "none" })));
    assert!(started.api.requests().is_empty());
}

#[test]
fn startup_008_the_session_is_the_one_that_the_api_answered() {
    let started = started_with_a_session();
    started.api.reply(CURRENT, Reply::json(200, &session()));

    let read = asked(&started);

    assert_eq!(
        read,
        Ok(json!({ "kind": "signed_in", "session": session() }))
    );
    let requests = started.api.requests();
    assert_eq!(requests.len(), 1);
    assert_eq!(requests[0].path, "/v1/users/me/sessions/current");
    assert_eq!(requests[0].header("authorization"), Some("Bearer A0"));
}

#[test]
fn startup_008_a_read_that_ended_as_answered_is_a_session_that_ended() {
    let started = started_with_a_session();
    started.api.reply(CURRENT, unauthenticated());

    assert_eq!(asked(&started), Ok(json!({ "kind": "ended" })));
}

#[test]
fn startup_008_an_expired_token_is_refreshed_before_the_session_is_answered() {
    let started = started_with_a_session();
    started
        .api
        .replies(CURRENT, vec![expired(), Reply::json(200, &session())]);
    started.api.reply(REFRESH, renewed("A1", "R1"));

    assert_eq!(
        asked(&started),
        Ok(json!({ "kind": "signed_in", "session": session() }))
    );
}

#[test]
fn startup_008_a_read_that_failed_otherwise_fails_as_unread() {
    let undocumented = Reply::undocumented(202, "application/json", b"{}".to_vec());
    for reply in [refused(500, "request.internal_error"), undocumented] {
        let started = started_with_a_session();
        started.api.reply(CURRENT, reply.clone());

        assert_eq!(asked(&started), Err(json!({ "kind": "unread" })));
    }
}
