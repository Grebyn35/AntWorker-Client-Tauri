//! The session's tokens: what the shell keeps of an answer, what its requests carry, and what
//! the system's store of secrets holds.

use serde_json::{Map, Value, json};
use test_support::Reply;

use crate::support::{SecretCall, Started, quiet, start, wait_for, wait_for_start};

/// The name under which the store of secrets holds the session's tokens.
const SESSION: &str = "session";

/// A workspace's ID.
const WORKSPACE: &str = "6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";

const SIGN_IN: &str = "POST /v1/sessions";
const REFRESH: &str = "POST /v1/sessions/refresh";
const SIGN_OUT: &str = "DELETE /v1/users/me/sessions/current";
const DELETE_ACCOUNT: &str = "DELETE /v1/users/me";
const SIGN_OUT_OTHERS: &str = "DELETE /v1/users/me/sessions/others";
const DELETE_WORKSPACE: &str = "DELETE /v1/superadmin/workspaces/{workspace_id}";
const REMOVE: &str = "DELETE /v1/workspaces/{workspace_id}/members/{user_id}";
const RESET: &str = "POST /v1/password-resets";

/// A user's ID.
const USER: &str = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

/// A session, as the copy's `SessionResponse` describes one, without its tokens.
fn session() -> Map<String, Value> {
    let time = "2026-12-11T10:00:00Z";
    let Value::Object(session) = json!({
        "id": "5e4d3c2b-1a09-4f8e-9d7c-6b5a49382716",
        "user_id": USER,
        "created_at": time,
        "access_token_expires_at": time,
        "refresh_token_expires_at": time,
        "expires_at": time,
        "authenticated_at": time,
        "email_verification_required": false,
        "second_factor_setup_required": false,
        "terms_acceptance_due": false,
        "device_id": null,
        "device_name": null,
        "provider": null,
    }) else {
        unreachable!("an object")
    };
    session
}

/// [`session`] with `fields`, such as its tokens.
pub(super) fn session_with(fields: &Value) -> Value {
    let mut session = session();
    if let Value::Object(fields) = fields {
        session.extend(fields.clone());
    }
    Value::Object(session)
}

/// The session's tokens as the store of secrets holds them.
fn kept(access_token: &str, refresh_token: &str) -> String {
    json!({ "access_token": access_token, "refresh_token": refresh_token }).to_string()
}

fn sign_in() -> Value {
    json!({ "operation": SIGN_IN, "body": { "email": "ada@example.com", "password": "secret" } })
}

fn sign_out_others() -> Value {
    json!({ "operation": SIGN_OUT_OTHERS })
}

/// An app that has started, quietly.
pub(super) fn started() -> Started {
    let started = start(quiet());
    wait_for_start(&started);
    started
}

/// The app's identifier, for which the store of secrets keeps its secrets.
pub(super) fn app(started: &Started) -> String {
    started.app.config().identifier.clone()
}

/// Waits until the store of secrets holds `secret` as the session's, or none where it is `None`.
fn wait_until_kept(started: &Started, secret: Option<&str>) {
    let app = app(started);
    wait_for(
        "the store of secrets holds the session that the test expects",
        || (started.device.secret(&app, SESSION).as_deref() == secret).then_some(()),
    );
}

/// Signs in, where the API's answer gives `access_token` and `refresh_token`.
fn signed_in(started: &Started, access_token: &str, refresh_token: &str) {
    started.api.reply(
        SIGN_IN,
        Reply::json(
            201,
            &session_with(&json!({
                "access_token": access_token,
                "refresh_token": refresh_token,
                "device_token": "D1",
            })),
        ),
    );
    started.send(sign_in()).expect("the sign-in succeeds");
}

/// The `Authorization` that the API got with the last request.
fn authorization(started: &Started) -> Option<String> {
    let requests = started.api.requests();
    let last = requests.last().expect("a request reached the API");
    last.header("authorization").map(str::to_owned)
}

/// Sends a request of an operation whose `x-access` is `user`, and gives its `Authorization`.
fn authorization_of_a_users_request(started: &Started) -> Option<String> {
    started.api.reply(SIGN_OUT_OTHERS, Reply::empty(204));
    started
        .send(sign_out_others())
        .expect("the request succeeds");
    authorization(started)
}

#[test]
fn shell_027_a_session_response_is_kept_and_the_window_gets_none_of_its_tokens() {
    let started = started();
    started.api.reply(
        SIGN_IN,
        Reply::json(
            201,
            &session_with(&json!({
                "access_token": "A1",
                "refresh_token": "R1",
                "device_token": "D1",
            })),
        ),
    );

    let answer = started.send(sign_in());

    assert_eq!(
        answer,
        Ok(json!({ "operation": SIGN_IN, "status": 201, "body": Value::Object(session()) }))
    );
    wait_until_kept(&started, Some(&kept("A1", "R1")));
    assert_eq!(
        authorization_of_a_users_request(&started).as_deref(),
        Some("Bearer A1")
    );
}

#[test]
fn shell_027_new_tokens_take_the_place_of_those_kept() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started.api.reply(
        REFRESH,
        Reply::json(
            200,
            &session_with(&json!({ "access_token": "A2", "refresh_token": "R2" })),
        ),
    );

    started
        .send(json!({ "operation": REFRESH, "body": {} }))
        .expect("the refresh succeeds");

    wait_until_kept(&started, Some(&kept("A2", "R2")));
    assert_eq!(
        authorization_of_a_users_request(&started).as_deref(),
        Some("Bearer A2")
    );
}

#[test]
fn shell_027_a_session_response_that_lacks_a_token_leaves_the_tokens_kept() {
    let started = started();
    signed_in(&started, "A1", "R1");
    wait_until_kept(&started, Some(&kept("A1", "R1")));
    for tokens in [
        json!({}),
        json!({ "access_token": "A2" }),
        json!({ "refresh_token": "R2" }),
    ] {
        started
            .api
            .reply(SIGN_IN, Reply::json(201, &session_with(&tokens)));

        started.send(sign_in()).expect("the sign-in succeeds");

        assert_eq!(
            authorization_of_a_users_request(&started).as_deref(),
            Some("Bearer A1"),
            "{tokens}"
        );
    }
    assert_eq!(
        started.device.secret(&app(&started), SESSION),
        Some(kept("A1", "R1"))
    );
}

#[test]
fn shell_028_a_request_of_each_operation_that_is_not_public_carries_the_access_token() {
    let started = started();
    signed_in(&started, "A1", "R1");
    let requests = [
        (SIGN_OUT_OTHERS, json!({ "operation": SIGN_OUT_OTHERS })),
        (
            REMOVE,
            json!({ "operation": REMOVE, "path": { "workspace_id": WORKSPACE, "user_id": USER } }),
        ),
        (
            DELETE_WORKSPACE,
            json!({ "operation": DELETE_WORKSPACE, "path": { "workspace_id": WORKSPACE } }),
        ),
    ];
    for (operation, request) in requests {
        started.api.reply(operation, Reply::empty(204));

        started.send(request).expect("the request succeeds");

        assert_eq!(
            authorization(&started).as_deref(),
            Some("Bearer A1"),
            "{operation}"
        );
    }
}

#[test]
fn shell_028_a_request_of_a_public_operation_carries_no_access_token() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started.api.reply(RESET, Reply::empty(202));

    started
        .send(json!({ "operation": RESET, "body": { "email": "ada@example.com" } }))
        .expect("the request succeeds");

    assert_eq!(authorization(&started), None);
}

#[test]
fn shell_028_a_request_while_no_tokens_are_kept_carries_none() {
    let started = started();

    assert_eq!(authorization_of_a_users_request(&started), None);
}

#[test]
fn shell_029_the_refresh_carries_the_refresh_token_that_is_kept() {
    let started = started();
    started.api.reply(
        REFRESH,
        Reply::problem(401, "auth.invalid_refresh_token", &json!({})),
    );
    started
        .send(json!({ "operation": REFRESH, "body": {} }))
        .expect_err("the refresh is refused");
    signed_in(&started, "A1", "R1");

    started
        .send(json!({ "operation": REFRESH, "body": {} }))
        .expect_err("the refresh is refused");

    let requests = started.api.requests();
    let refreshes: Vec<Value> = requests
        .iter()
        .filter(|request| request.path == "/v1/sessions/refresh")
        .map(test_support::Received::json)
        .collect();
    assert_eq!(refreshes, [json!({}), json!({ "refresh_token": "R1" })]);
}

#[test]
fn shell_030_the_first_request_carries_the_access_token_that_the_store_held() {
    let started = started();
    started
        .device
        .keep_secret(&app(&started), SESSION, &kept("A0", "R0"));

    assert_eq!(
        authorization_of_a_users_request(&started).as_deref(),
        Some("Bearer A0")
    );
}

#[test]
fn shell_030_what_the_store_held_in_another_form_is_no_session() {
    for held in [
        r#"{"access_token":"A0","refresh_token":"R0","access_token":"A9"}"#,
        r#"{"access_token":"A0","refresh_token":7}"#,
        r#"{"access_token":"A0","refresh_token":null}"#,
        r#"{"access_token":"A0"}"#,
        r#"{"access_token":"A0","refresh_token":"R0","user":"U"}"#,
        r#"{"access_token":"A0","refresh_token":"R0""#,
        r#"["A0","R0"]"#,
    ] {
        let started = started();
        started.device.keep_secret(&app(&started), SESSION, held);

        assert_eq!(authorization_of_a_users_request(&started), None, "{held}");
        let line = started.wait_for_line("secrets.failed");
        assert_eq!(line["secret"], SESSION, "{held}");
        assert_eq!(line["what"], "read", "{held}");
        assert_eq!(line["kind"], "Unreadable", "{held}");
    }
}

#[test]
fn shell_031_a_sign_out_and_a_deleted_account_end_the_session() {
    for operation in [SIGN_OUT, DELETE_ACCOUNT] {
        let started = started();
        signed_in(&started, "A1", "R1");
        wait_until_kept(&started, Some(&kept("A1", "R1")));
        started.api.reply(operation, Reply::empty(204));

        started
            .send(json!({ "operation": operation }))
            .expect("the request succeeds");

        wait_until_kept(&started, None);
        assert_eq!(
            authorization_of_a_users_request(&started),
            None,
            "{operation}"
        );
    }
}

#[test]
fn shell_031_a_refused_sign_out_and_another_operations_204_leave_the_session() {
    let started = started();
    signed_in(&started, "A1", "R1");
    wait_until_kept(&started, Some(&kept("A1", "R1")));
    started.api.reply(
        SIGN_OUT,
        Reply::problem(401, "request.unauthenticated", &json!({})),
    );
    started
        .send(json!({ "operation": SIGN_OUT }))
        .expect_err("the sign-out is refused");

    // The first request shows the refused sign-out's end, and the second the first's 204.
    for _ in 0..2 {
        assert_eq!(
            authorization_of_a_users_request(&started).as_deref(),
            Some("Bearer A1")
        );
    }
    assert_eq!(
        started.device.secret(&app(&started), SESSION),
        Some(kept("A1", "R1"))
    );
}

#[test]
fn shell_032_a_store_that_fails_to_read_is_a_line_and_no_session() {
    let started = started();
    started
        .device
        .keep_secret(&app(&started), SESSION, &kept("A0", "R0"));
    started.device.fail_secrets(SecretCall::Read);

    assert_eq!(authorization_of_a_users_request(&started), None);
    let line = started.wait_for_line("secrets.failed");
    assert_eq!(line["level"], "warn");
    assert_eq!(line["secret"], SESSION);
    assert_eq!(line["what"], "read");
    assert_eq!(line["kind"], "TestFailure");
}

#[test]
fn shell_032_a_failed_write_keeps_the_tokens_in_memory_and_removes_those_that_the_store_held() {
    let started = started();
    started
        .device
        .keep_secret(&app(&started), SESSION, &kept("A0", "R0"));
    started.device.fail_secrets(SecretCall::Write);

    signed_in(&started, "A1", "R1");

    let line = started.wait_for_line("secrets.failed");
    assert_eq!(line["secret"], SESSION);
    assert_eq!(line["what"], "write");
    assert_eq!(line["kind"], "TestFailure");
    wait_until_kept(&started, None);
    assert_eq!(
        authorization_of_a_users_request(&started).as_deref(),
        Some("Bearer A1")
    );
}

#[test]
fn shell_032_a_failed_removal_is_a_line() {
    let started = started();
    signed_in(&started, "A1", "R1");
    wait_until_kept(&started, Some(&kept("A1", "R1")));
    started.device.fail_secrets(SecretCall::Remove);
    started.api.reply(SIGN_OUT, Reply::empty(204));

    started
        .send(json!({ "operation": SIGN_OUT }))
        .expect("the sign-out succeeds");

    let line = started.wait_for_line("secrets.failed");
    assert_eq!(line["secret"], SESSION);
    assert_eq!(line["what"], "remove");
    assert_eq!(line["kind"], "TestFailure");
    assert_eq!(authorization_of_a_users_request(&started), None);
}

#[test]
fn shell_032_a_failed_write_and_a_failed_removal_are_two_lines() {
    let started = started();
    started.device.fail_secrets(SecretCall::Write);
    started.device.fail_secrets(SecretCall::Remove);

    signed_in(&started, "A1", "R1");

    let lines = started.wait_for_lines("secrets.failed", 2);
    assert_eq!(lines[0]["secret"], SESSION);
    assert_eq!(lines[0]["what"], "write");
    assert_eq!(lines[1]["secret"], SESSION);
    assert_eq!(lines[1]["what"], "remove");
}
