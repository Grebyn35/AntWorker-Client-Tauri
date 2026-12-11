//! The tries of a request that fails on its way, and the waits between them.

use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Reply, TRACE_ID};

use crate::support::{Start, Started, quiet, start, wait_for_start};

/// A workspace's ID.
pub(super) const WORKSPACE: &str = "6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";

const MEMBERS: &str = "GET /v1/workspaces/{workspace_id}/members";
pub(super) const RESET: &str = "POST /v1/password-resets";
const CONSENT: &str = "PUT /v1/users/me/telemetry-consent";
const REMOVE: &str = "DELETE /v1/workspaces/{workspace_id}/members/{user_id}";
const CHANGE_ROLE: &str = "PATCH /v1/workspaces/{workspace_id}/members/{user_id}";
pub(super) const CREATE: &str = "POST /v1/workspaces";

/// An app that has started, quietly.
pub(super) fn started() -> Started {
    let started = start(quiet());
    wait_for_start(&started);
    started
}

/// A refusal of `code`, of `status`, with no `Retry-After`.
pub(super) fn refused(status: u16, code: &str) -> Reply {
    Reply::problem(status, code, &json!({}))
}

/// A refusal of `request.overloaded`, which turns a request away, with no `Retry-After`.
pub(super) fn overloaded() -> Reply {
    refused(503, "request.overloaded")
}

/// The window's request of [`MEMBERS`].
fn members() -> Value {
    json!({ "operation": MEMBERS, "path": { "workspace_id": WORKSPACE } })
}

/// A page of no members, as [`MEMBERS`] answers it.
fn no_members() -> Value {
    json!({ "items": [], "next_cursor": null })
}

/// The window's request of [`RESET`], which takes no `Idempotency-Key`.
pub(super) fn reset() -> Value {
    json!({ "operation": RESET, "body": { "email": "ada@example.com" } })
}

/// The window's request of [`CREATE`] of a workspace named `name`.
pub(super) fn create(name: &str) -> Value {
    json!({ "operation": CREATE, "body": { "name": name } })
}

/// The workspace named `name`, as [`CREATE`] answers it.
pub(super) fn workspace(name: &str) -> Value {
    json!({
        "id": WORKSPACE,
        "name": name,
        "role": "owner",
        "permissions": [],
        "created_at": "2026-12-11T10:00:00Z",
    })
}

/// The answer of the request of `operation`, as the window gets it, whose status is `status` and
/// whose body is `body`.
pub(super) fn answer(operation: &str, status: u16, body: &Value) -> Result<Value, Value> {
    Ok(json!({ "operation": operation, "status": status, "body": body }))
}

/// The refusal of `code`, of `status`, as the window gets it, with `more` among its fields.
fn refusal(status: u16, code: &str, more: &Value) -> Result<Value, Value> {
    let mut refusal = json!({
        "kind": "refusal",
        "status": status,
        "code": code,
        "trace_id": TRACE_ID,
    });
    if let (Some(refusal), Some(more)) = (refusal.as_object_mut(), more.as_object()) {
        refusal.extend(more.clone());
    }
    Err(refusal)
}

/// The `Idempotency-Key` of each request that the stand-in API took, in their order.
pub(super) fn keys(started: &Started) -> Vec<Option<String>> {
    started
        .api
        .requests()
        .iter()
        .map(|request| request.header("idempotency-key").map(str::to_owned))
        .collect()
}

#[test]
fn shell_036_a_request_is_sent_three_times_at_most_and_ends_as_its_last_try() {
    let started = started();
    started.api.replies(
        RESET,
        vec![
            overloaded(),
            refused(429, "request.rate_limited"),
            refused(503, "request.unavailable"),
        ],
    );

    let (ended, _) = started.send_through_waits(reset(), 2);

    assert_eq!(ended, refusal(503, "request.unavailable", &json!({})));
    assert_eq!(started.api.requests().len(), 3);
    let lines = started.wait_for_lines("request.answered", 3);
    let tries: Vec<&Value> = lines.iter().map(|line| &line["try"]).collect();
    assert_eq!(tries, ["1", "2", "3"]);
}

#[test]
fn shell_036_a_try_turned_away_is_followed_by_a_try_that_succeeds() {
    for code in [
        "request.rate_limited",
        "request.overloaded",
        "request.unavailable",
    ] {
        let started = started();
        let status = if code == "request.rate_limited" {
            429
        } else {
            503
        };
        started
            .api
            .replies(RESET, vec![refused(status, code), Reply::empty(202)]);

        let (ended, _) = started.send_through_waits(reset(), 1);

        assert_eq!(ended, answer(RESET, 202, &Value::Null), "{code}");
        assert_eq!(started.api.requests().len(), 2, "{code}");
    }
}

#[test]
fn shell_036_a_try_of_any_operation_that_reaches_no_api_is_tried_again() {
    let started = started_with_no_api();

    let (ended, _) = started.send_through_waits(reset(), 2);

    assert_eq!(ended, Err(json!({ "kind": "no_answer" })));
    let lines = started.wait_for_lines("request.unanswered", 3);
    for (line, tried) in lines.iter().zip(["1", "2", "3"]) {
        assert_eq!(line["try"], tried);
        assert_eq!(line["kind"], "Connect");
    }
}

/// An app whose API's address nothing answers at.
fn started_with_no_api() -> Started {
    let started = start(Start {
        api_reachable: false,
        ..quiet()
    });
    wait_for_start(&started);
    started
}

#[test]
fn shell_036_a_try_of_get_put_delete_or_a_keyed_operation_that_got_no_answer_is_tried_again() {
    let remove =
        json!({ "operation": REMOVE, "path": { "workspace_id": WORKSPACE, "user_id": WORKSPACE } });
    let consent = json!({ "operation": CONSENT, "body": { "consented": true } });
    let cases = [
        (
            MEMBERS,
            members(),
            Reply::json(200, &no_members()),
            200,
            no_members(),
        ),
        (
            CONSENT,
            consent,
            Reply::json(200, &json!({ "consented": true })),
            200,
            json!({ "consented": true }),
        ),
        (REMOVE, remove, Reply::empty(204), 204, Value::Null),
        (
            CREATE,
            create("Acme"),
            Reply::json(201, &workspace("Acme")),
            201,
            workspace("Acme"),
        ),
    ];
    for (operation, request, reply, status, body) in cases {
        let started = started();
        started.api.replies(operation, vec![Reply::closed(), reply]);

        let (ended, _) = started.send_through_waits(request, 1);

        assert_eq!(ended, answer(operation, status, &body), "{operation}");
        assert_eq!(started.api.requests().len(), 2, "{operation}");
    }
}

#[test]
fn shell_036_a_try_of_post_or_patch_without_a_key_that_got_no_answer_ends_the_request() {
    let change_role = json!({
        "operation": CHANGE_ROLE,
        "path": { "workspace_id": WORKSPACE, "user_id": WORKSPACE },
        "body": { "role": "admin" },
    });
    for (operation, request) in [(RESET, reset()), (CHANGE_ROLE, change_role)] {
        let started = started();
        started.api.reply(operation, Reply::closed());

        let ended = started.send(request);

        assert_eq!(ended, Err(json!({ "kind": "no_answer" })), "{operation}");
        assert_eq!(started.api.requests().len(), 1, "{operation}");
    }
}

#[test]
fn shell_036_a_try_timed_out_or_in_flight_is_tried_again_where_a_second_request_does_the_same() {
    let started = started();
    started.api.replies(
        MEMBERS,
        vec![
            refused(503, "request.timed_out"),
            Reply::json(200, &no_members()),
        ],
    );
    started.api.replies(
        CREATE,
        vec![
            refused(409, "request.idempotency_key_in_flight"),
            refused(503, "request.timed_out"),
            Reply::json(201, &workspace("Acme")),
        ],
    );

    let (read, _) = started.send_through_waits(members(), 1);
    let (made, _) = started.send_through_waits(create("Acme"), 2);

    assert_eq!(read, answer(MEMBERS, 200, &no_members()));
    assert_eq!(made, answer(CREATE, 201, &workspace("Acme")));
    assert_eq!(started.api.requests().len(), 5);
}

#[test]
fn shell_036_a_try_timed_out_of_a_post_without_a_key_ends_the_request() {
    let started = started();
    started.api.reply(RESET, refused(503, "request.timed_out"));

    let ended = started.send(reset());

    assert_eq!(ended, refusal(503, "request.timed_out", &json!({})));
    assert_eq!(started.api.requests().len(), 1);
}

#[test]
fn shell_036_a_refusal_that_the_copy_doesnt_document_for_the_operation_ends_the_request() {
    let started = started();
    let problem = |status: u16, code: &str| {
        let body = json!({ "type": "/", "title": "T", "status": status, "code": code, "trace_id": TRACE_ID });
        Reply::undocumented(
            status,
            "application/problem+json",
            body.to_string().into_bytes(),
        )
    };
    started
        .api
        .reply(MEMBERS, problem(409, "request.idempotency_key_in_flight"));
    let in_flight = started.send(members());
    started
        .api
        .reply(MEMBERS, problem(500, "request.overloaded"));
    let overloaded = started.send(members());
    started
        .api
        .reply(MEMBERS, refused(500, "request.internal_error"));
    let internal = started.send(members());

    assert_eq!(
        in_flight,
        refusal(409, "request.idempotency_key_in_flight", &json!({}))
    );
    assert_eq!(overloaded, refusal(500, "request.overloaded", &json!({})));
    assert_eq!(internal, refusal(500, "request.internal_error", &json!({})));
    assert_eq!(started.api.requests().len(), 3);
}

#[test]
fn shell_037_a_retry_after_of_5_seconds_is_waited_and_one_of_6_ends_the_request() {
    let started = started();
    let after = |seconds: &str| overloaded().header("Retry-After", seconds);
    started
        .api
        .replies(RESET, vec![after("5"), after("6"), Reply::empty(202)]);

    let (ended, waits) = started.send_through_waits(reset(), 1);

    assert_eq!(waits, [Duration::from_secs(5)]);
    assert_eq!(
        ended,
        refusal(503, "request.overloaded", &json!({ "retry_after": 6 }))
    );
    assert_eq!(started.api.requests().len(), 2);
}

#[test]
fn shell_037_without_a_retry_after_the_wait_is_as_far_into_its_span_as_the_number() {
    let cases = [
        (Some(0), [500, 1000]),
        (Some(u32::MAX), [1000, 2000]),
        (Some(u32::MAX / 2), [750, 1500]),
        (None, [1000, 2000]),
    ];
    for (number, expected) in cases {
        let started = started();
        started.device.set_random(number);
        started.api.reply(RESET, overloaded());

        let (_, waits) = started.send_through_waits(reset(), 2);

        let waited: Vec<u128> = waits.iter().map(Duration::as_millis).collect();
        assert_eq!(waited, expected, "{number:?}");
    }
}

#[test]
fn shell_037_where_the_30_seconds_end_during_a_wait_the_request_ends_as_the_try_before_it() {
    let started = started();
    started.api.replies(
        RESET,
        vec![overloaded().header("Retry-After", "5"), Reply::empty(202)],
    );
    let window = started.window();
    let sent = std::thread::spawn(move || crate::support::send_in(&window, reset()));

    assert_eq!(
        started.device.wait_until_shell_is_in_waits(2),
        Duration::from_secs(5)
    );
    started.device.pass_the_wait();
    let ended = sent.join().expect("the request ends");

    assert_eq!(
        ended,
        refusal(503, "request.overloaded", &json!({ "retry_after": 5 }))
    );
    assert_eq!(started.api.requests().len(), 1);
}
