//! The key of a request of an operation that takes `Idempotency-Key`, on each of its tries and
//! with the next request that is the same.

use serde_json::{Value, json};
use test_support::Reply;

use super::tries::{
    CREATE, RESET, WORKSPACE, answer, create, keys, overloaded, refused, reset, started, workspace,
};

const INVITE: &str = "POST /v1/workspaces/{workspace_id}/invitations";
const SIGN_OUT: &str = "DELETE /v1/users/me/sessions/current";

/// Another workspace's ID.
const OTHER_WORKSPACE: &str = "7a2d3b9f-4c5e-4f6a-9b8c-1d2e3f4a5b6c";

#[test]
fn shell_038_each_try_of_a_keyed_request_carries_one_quoted_uuid_and_others_carry_none() {
    let started = started();
    started.api.replies(
        CREATE,
        vec![
            overloaded(),
            overloaded(),
            Reply::json(201, &workspace("Acme")),
        ],
    );
    started.api.reply(RESET, Reply::empty(202));

    let (made, _) = started.send_through_waits(create("Acme"), 2);
    started.send(reset()).expect("the reset is taken");

    assert_eq!(made, answer(CREATE, 201, &workspace("Acme")));
    let keys = keys(&started);
    let key = keys[0].clone().expect("the request carries a key");
    let uuid = key
        .strip_prefix('"')
        .and_then(|key| key.strip_suffix('"'))
        .and_then(|key| uuid::Uuid::try_parse(key).ok())
        .expect("the key is a UUID between double quotes");
    assert_eq!(uuid.get_version_num(), 4);
    assert_eq!(
        keys,
        [Some(key.clone()), Some(key.clone()), Some(key), None]
    );
}

/// The window's request of [`INVITE`], to the workspace `workspace_id`, against the version
/// `etag`.
fn invite(workspace_id: &str, etag: &str) -> Value {
    json!({
        "operation": INVITE,
        "path": { "workspace_id": workspace_id },
        "body": { "email": "grace@example.com", "role": "member" },
        "if_match": etag,
    })
}

/// The invitation that [`INVITE`] answers.
fn invitation() -> Value {
    json!({
        "id": WORKSPACE,
        "workspace_id": WORKSPACE,
        "email": "grace@example.com",
        "role": "member",
        "created_at": "2026-12-11T10:00:00Z",
        "expires_at": "2026-12-18T10:00:00Z",
        "inviter_id": null,
    })
}

/// A refusal of `request.overloaded` that asks for more than the shell waits, so that the request
/// ends with it after one try.
fn overloaded_long() -> Reply {
    overloaded().header("Retry-After", "60")
}

#[test]
fn shell_038_the_next_request_that_is_the_same_takes_the_key_of_one_that_got_no_answer() {
    let ends = [
        (Reply::closed(), 3),
        (refused(409, "request.idempotency_key_in_flight"), 3),
        (refused(503, "request.timed_out"), 3),
        (
            refused(429, "request.rate_limited").header("Retry-After", "60"),
            1,
        ),
        (overloaded_long(), 1),
        (
            refused(503, "request.unavailable").header("Retry-After", "60"),
            1,
        ),
    ];
    for (end, tries) in ends {
        let started = started();
        let mut replies = vec![end; tries];
        replies.push(Reply::json(201, &workspace("Acme")));
        started.api.replies(CREATE, replies);

        let (unanswered, _) = started.send_through_waits(create("Acme"), tries - 1);
        let made = started.send(create("Acme"));

        assert!(unanswered.is_err(), "{unanswered:?}");
        assert_eq!(made, answer(CREATE, 201, &workspace("Acme")));
        let keys = keys(&started);
        assert_eq!(keys.len(), tries + 1);
        assert_eq!(keys[tries], keys[0], "{unanswered:?}");
    }
}

#[test]
fn shell_038_a_request_that_was_answered_leaves_no_key_for_the_next() {
    let started = started();
    let invalid = json!({ "errors": [{ "field": "/name", "code": "too_long", "message": "M." }] });
    started.api.replies(
        CREATE,
        vec![
            Reply::json(201, &workspace("Acme")),
            Reply::problem(400, "request.invalid_fields", &invalid),
            Reply::json(201, &workspace("Acme")),
        ],
    );

    for _ in 0..3 {
        drop(started.send(create("Acme")));
    }

    let keys = keys(&started);
    assert_ne!(keys[1], keys[0]);
    assert_ne!(keys[2], keys[1]);
}

#[test]
fn shell_038_a_request_that_sends_anything_else_carries_a_key_of_its_own() {
    let started = started();
    started.api.replies(
        CREATE,
        vec![
            overloaded_long(),
            Reply::json(201, &workspace("Other")),
            Reply::json(201, &workspace("Acme")),
        ],
    );
    started.api.replies(
        INVITE,
        vec![
            overloaded_long(),
            Reply::json(201, &invitation()),
            Reply::json(201, &invitation()),
            Reply::json(201, &invitation()),
        ],
    );

    drop(started.send(create("Acme")));
    drop(started.send(create("Other")));
    drop(started.send(create("Acme")));
    drop(started.send(invite(WORKSPACE, "\"1\"")));
    drop(started.send(invite(OTHER_WORKSPACE, "\"1\"")));
    drop(started.send(invite(WORKSPACE, "\"2\"")));
    drop(started.send(invite(WORKSPACE, "\"1\"")));

    let keys = keys(&started);
    // Another body, another path and another `If-Match` each carry a key of their own, and leave
    // the kept key to the request that is the same.
    assert_ne!(keys[1], keys[0]);
    assert_eq!(keys[2], keys[0]);
    assert_ne!(keys[4], keys[3]);
    assert_ne!(keys[5], keys[3]);
    assert_eq!(keys[6], keys[3]);
}

#[test]
fn shell_038_a_key_is_kept_in_place_of_the_one_before_and_taken_by_one_request() {
    let started = started();
    started.api.replies(
        CREATE,
        vec![
            overloaded_long(),
            overloaded_long(),
            Reply::json(201, &workspace("Acme")),
            Reply::silent(),
            Reply::json(201, &workspace("Other")),
        ],
    );

    drop(started.send(create("Acme")));
    drop(started.send(create("Other")));
    drop(started.send(create("Acme")));
    let window = started.window();
    let held = std::thread::spawn(move || crate::support::send_in(&window, create("Other")));
    drop(started.api.wait_for_requests(4));
    drop(started.send(create("Other")));
    started.device.pass_the_wait();
    held.join()
        .expect("the request ends")
        .expect_err("no answer comes");

    let keys = keys(&started);
    // The second request's key took the first's place, and the fourth took it, so that the
    // fifth, which began beside it, carries a key of its own.
    assert_ne!(keys[2], keys[0]);
    assert_eq!(keys[3], keys[1]);
    assert_ne!(keys[4], keys[1]);
}

#[test]
fn shell_038_the_end_of_the_session_takes_out_each_key() {
    let started = started();
    started.api.replies(
        CREATE,
        vec![overloaded_long(), Reply::json(201, &workspace("Acme"))],
    );
    started.api.replies(
        INVITE,
        vec![overloaded_long(), Reply::json(201, &invitation())],
    );
    started.api.reply(SIGN_OUT, Reply::empty(204));

    drop(started.send(create("Acme")));
    drop(started.send(invite(WORKSPACE, "\"1\"")));
    started
        .send(json!({ "operation": SIGN_OUT }))
        .expect("the session ends");
    drop(started.send(create("Acme")));
    drop(started.send(invite(WORKSPACE, "\"1\"")));

    let keys = keys(&started);
    assert_eq!(keys[2], None, "the sign-out carries no key");
    assert_ne!(keys[3], keys[0]);
    assert_ne!(keys[4], keys[1]);
}
