//! The key of a request of an operation that takes `Idempotency-Key`, on each of its tries and
//! with the next request that is the same.

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    CREATE, INVITE, RESET, SIGN_OUT, WORKSPACE, answer, create, invite, joined, keys, overloaded,
    plain, rate_limited, refusal, refused, reset, send_aside_until, signed_out, started, workspace,
};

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

/// The refusal that the window gets of [`overloaded_long`].
fn turned_away() -> Result<Value, Value> {
    refusal(503, "request.overloaded", &json!({ "retry_after": 60 }))
}

#[test]
fn shell_038_the_next_request_that_is_the_same_takes_the_key_of_one_that_got_no_answer() {
    let ends = [
        (Reply::closed(), 3),
        (refused(409, "request.idempotency_key_in_flight"), 3),
        (refused(503, "request.timed_out"), 3),
        (rate_limited(&["60"]), 1),
        (overloaded_long(), 1),
        (
            refused(503, "request.unavailable").header("Retry-After", "60"),
            1,
        ),
    ];
    for (end, tries) in ends {
        let started = started();
        let mut replies = vec![end; 2 * tries];
        replies.push(Reply::json(201, &workspace("Acme")));
        started.api.replies(CREATE, replies);

        let (unanswered, _) = started.send_through_waits(create("Acme"), tries - 1);
        let (again, _) = started.send_through_waits(create("Acme"), tries - 1);
        let made = started.send(create("Acme"));

        assert!(unanswered.is_err(), "{unanswered:?}");
        assert_eq!(again, unanswered);
        assert_eq!(made, answer(CREATE, 201, &workspace("Acme")));
        let keys = keys(&started);
        assert!(keys[0].is_some());
        assert_eq!(keys, vec![keys[0].clone(); 2 * tries + 1], "{unanswered:?}");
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

    let ended: Vec<Result<Value, Value>> = (0..3).map(|_| started.send(create("Acme"))).collect();

    let made = answer(CREATE, 201, &workspace("Acme"));
    let errors = json!({ "errors": [{ "field": "/name", "code": "too_long" }] });
    assert_eq!(
        ended,
        [
            made.clone(),
            refusal(400, "request.invalid_fields", &errors),
            made
        ]
    );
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

    let ended = [
        started.send(create("Acme")),
        started.send(create("Other")),
        started.send(create("Acme")),
        started.send(invite(WORKSPACE, "\"1\"")),
        started.send(invite(OTHER_WORKSPACE, "\"1\"")),
        started.send(invite(WORKSPACE, "\"2\"")),
        started.send(invite(WORKSPACE, "\"1\"")),
    ];

    let invited = answer(INVITE, 201, &invitation());
    assert_eq!(
        ended,
        [
            turned_away(),
            answer(CREATE, 201, &workspace("Other")),
            answer(CREATE, 201, &workspace("Acme")),
            turned_away(),
            invited.clone(),
            invited.clone(),
            invited,
        ]
    );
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

    let ended = [
        started.send(create("Acme")),
        started.send(create("Other")),
        started.send(create("Acme")),
    ];
    let held = send_aside_until(&started, create("Other"), 1);
    let beside = started.send(create("Other"));
    started.device.pass_the_wait();
    let unanswered = joined("the request ends", held);

    assert_eq!(
        ended,
        [
            turned_away(),
            turned_away(),
            answer(CREATE, 201, &workspace("Acme"))
        ]
    );
    assert_eq!(beside, answer(CREATE, 201, &workspace("Other")));
    assert_eq!(unanswered, Err(json!({ "kind": "no_answer" })));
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

    let before = [
        started.send(create("Acme")),
        started.send(invite(WORKSPACE, "\"1\"")),
    ];
    let signed_out = started.send(plain(SIGN_OUT));
    let after = [
        started.send(create("Acme")),
        started.send(invite(WORKSPACE, "\"1\"")),
    ];

    assert_eq!(before, [turned_away(), turned_away()]);
    assert_eq!(signed_out, answer(SIGN_OUT, 204, &Value::Null));
    assert_eq!(
        after,
        [
            answer(CREATE, 201, &workspace("Acme")),
            answer(INVITE, 201, &invitation())
        ]
    );
    let keys = keys(&started);
    assert_eq!(keys[2], None, "the sign-out carries no key");
    assert_ne!(keys[3], keys[0]);
    assert_ne!(keys[4], keys[1]);
}

#[test]
fn shell_038_once_a_session_has_ended_the_next_request_that_is_the_same_takes_the_key_all_the_same()
{
    let started = started();
    started.api.replies(
        CREATE,
        vec![overloaded_long(), Reply::json(201, &workspace("Acme"))],
    );
    signed_out(&started);

    let first = started.send(create("Acme"));
    let second = started.send(create("Acme"));

    assert_eq!(first, turned_away());
    assert_eq!(second, answer(CREATE, 201, &workspace("Acme")));
    let keys = keys(&started);
    assert_eq!(keys[0], None, "the sign-out carries no key");
    assert!(keys[1].is_some());
    assert_eq!(keys[2], keys[1]);
}

#[test]
fn shell_038_a_request_that_the_end_of_its_session_came_upon_leaves_no_key() {
    let started = started();
    let created = || Reply::json(201, &workspace("Acme"));
    started
        .api
        .replies(CREATE, vec![overloaded_long().held(), created()]);
    // The end of a session before, so that the one that comes upon the request is another.
    signed_out(&started);

    let ending = send_aside_until(&started, create("Acme"), 1);
    signed_out(&started);
    started.api.release();
    assert_eq!(joined("the request ends", ending), turned_away());
    let made = started.send(create("Acme"));

    assert_eq!(made, answer(CREATE, 201, &workspace("Acme")));
    let keys = keys(&started);
    assert_eq!(
        [&keys[0], &keys[2]],
        [&None, &None],
        "a sign-out carries no key"
    );
    assert_ne!(keys[3], keys[1]);
}
