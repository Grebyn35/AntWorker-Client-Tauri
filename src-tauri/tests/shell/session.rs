//! The session's tokens: what the shell keeps of an answer, what its requests carry, and what
//! the system's store of secrets holds.

use serde_json::json;
use test_support::Reply;

use crate::support::{
    REMOVE, RESET, SESSION, SIGN_IN, SIGN_OUT, SIGN_OUT_OTHERS, SecretCall, USER, WORKSPACE,
    answer, app, authorization, authorization_of_a_users_request, kept, plain, refreshed_by,
    refreshes, refused, remove, renewed, reset, session, session_with, sign_in, signed_in,
    signed_out, started, started_with_a_session, wait_for, wait_until_kept,
};

const DELETE_ACCOUNT: &str = "DELETE /v1/users/me";
const DELETE_WORKSPACE: &str = "DELETE /v1/superadmin/workspaces/{workspace_id}";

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

    let answered = started.send(sign_in("ada@example.com"));

    assert_eq!(answered, answer(SIGN_IN, 201, &session()));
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
    wait_until_kept(&started, Some(&kept("A1", "R1")));

    signed_in(&started, "A2", "R2");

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

        started
            .send(sign_in("ada@example.com"))
            .expect("the sign-in succeeds");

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
        (SIGN_OUT_OTHERS, plain(SIGN_OUT_OTHERS)),
        (REMOVE, remove(USER)),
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

    started.send(reset()).expect("the request succeeds");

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
    signed_in(&started, "A1", "R1");

    refreshed_by(&started, renewed("A2", "R2")).expect("the request sent again succeeds");
    refreshed_by(&started, renewed("A3", "R3")).expect("the request sent again succeeds");

    assert_eq!(
        refreshes(&started),
        [
            json!({ "refresh_token": "R1" }),
            json!({ "refresh_token": "R2" })
        ]
    );
}

#[test]
fn shell_030_the_first_request_carries_the_access_token_that_the_store_held() {
    let started = started_with_a_session();

    assert_eq!(
        authorization_of_a_users_request(&started).as_deref(),
        Some("Bearer A0")
    );
}

#[test]
fn shell_030_a_refresh_after_the_start_carries_the_refresh_token_that_the_store_held() {
    let started = started_with_a_session();

    refreshed_by(&started, refused(401, "auth.invalid_refresh_token"))
        .expect_err("the refused refresh ends the session");

    assert_eq!(refreshes(&started), [json!({ "refresh_token": "R0" })]);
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
            .send(plain(operation))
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
fn shell_031_a_sign_out_keeps_the_device_tokens_in_memory_and_in_the_store() {
    let started = started();
    let app = app(&started);
    signed_in(&started, "A1", "R1");
    wait_until_kept(&started, Some(&kept("A1", "R1")));
    let stored = wait_for("the store holds the device token of the sign-in", || {
        started.device.secret(&app, "device_tokens")
    });
    started.api.reply(SIGN_OUT, Reply::empty(204));

    started
        .send(plain(SIGN_OUT))
        .expect("the sign-out succeeds");

    wait_until_kept(&started, None);
    assert_eq!(started.device.secret(&app, "device_tokens"), Some(stored));
    started.api.reply(SIGN_IN, Reply::json(201, &session()));
    started
        .send(sign_in("ada@example.com"))
        .expect("the next sign-in succeeds");
    let next = started
        .api
        .requests()
        .last()
        .expect("the API took the next sign-in")
        .json();
    assert_eq!(next["device_token"], "D1");
}

#[test]
fn shell_031_a_refused_sign_out_and_another_operations_204_leave_the_session() {
    let started = started();
    signed_in(&started, "A1", "R1");
    wait_until_kept(&started, Some(&kept("A1", "R1")));
    started
        .api
        .reply(SIGN_OUT, refused(500, "request.internal_error"));
    started
        .send(plain(SIGN_OUT))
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
    let started = started_with_a_session();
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
    let started = started_with_a_session();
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

    signed_out(&started);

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
