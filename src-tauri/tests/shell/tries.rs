//! The tries of a request that fails on its way, and the waits between them.

use std::time::Duration;

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::telemetry::pass_the_wait_before_a_further_try;
use crate::support::{
    ANSWER_WAIT, CHANGE_ROLE, CREATE, MEMBERS, REMOVE, RESET, Started, USER, answer, change_role,
    create, empty_page, joined, members, overloaded, refusal, refused, refused_undocumented,
    remove, reset, seconds, send_aside, send_until_taken, started, started_with_no_api, workspace,
};

const CONSENT: &str = "PUT /v1/users/me/telemetry-consent";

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

#[test]
fn shell_036_a_try_of_get_put_delete_or_a_keyed_operation_that_got_no_answer_is_tried_again() {
    let consent = json!({ "operation": CONSENT, "body": { "consented": true } });
    let cases = [
        (
            MEMBERS,
            members(),
            Reply::json(200, &empty_page()),
            200,
            empty_page(),
        ),
        (
            CONSENT,
            consent,
            Reply::json(200, &json!({ "consented": true })),
            200,
            json!({ "consented": true }),
        ),
        (REMOVE, remove(USER), Reply::empty(204), 204, Value::Null),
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
    for (operation, request) in [(RESET, reset()), (CHANGE_ROLE, change_role("admin"))] {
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
            Reply::json(200, &empty_page()),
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

    assert_eq!(read, answer(MEMBERS, 200, &empty_page()));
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
    started.api.reply(
        MEMBERS,
        refused_undocumented(409, "request.idempotency_key_in_flight"),
    );
    let in_flight = started.send(members());
    started
        .api
        .reply(MEMBERS, refused_undocumented(500, "request.overloaded"));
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

/// An app that has started, whose requests of [`RESET`] the stand-in turns away twice, with a
/// `Retry-After` of `first` seconds and then of `second`, and then takes.
fn turned_away_twice(first: &str, second: &str) -> Started {
    let started = started();
    let after = |seconds: &str| overloaded().header("Retry-After", seconds);
    let replies = vec![after(first), after(second), Reply::empty(202)];
    started.api.replies(RESET, replies);
    started
}

#[test]
fn shell_037_a_retry_after_of_5_seconds_is_waited_and_one_of_6_ends_the_request() {
    let started = turned_away_twice("5", "6");

    let (ended, waits) = started.send_through_waits(reset(), 1);

    assert_eq!(waits, [Duration::from_secs(5)]);
    assert_eq!(
        ended,
        refusal(503, "request.overloaded", &json!({ "retry_after": 6 }))
    );
    assert_eq!(started.api.requests().len(), 2);
}

#[test]
fn shell_037_a_retry_after_is_waited_before_the_third_try_as_before_the_second() {
    let started = turned_away_twice("3", "5");

    let (ended, waits) = started.send_through_waits(reset(), 2);

    assert_eq!(waits, [Duration::from_secs(3), Duration::from_secs(5)]);
    assert_eq!(ended, answer(RESET, 202, &Value::Null));
    assert_eq!(started.api.requests().len(), 3);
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

        let (ended, waits) = started.send_through_waits(reset(), 2);

        ended.expect_err("the request is refused");
        let waited: Vec<u128> = waits.iter().map(Duration::as_millis).collect();
        assert_eq!(waited, expected, "{number:?}");
    }
}

#[test]
fn shell_037_each_wait_without_a_retry_after_is_of_a_number_of_its_own() {
    let started = started();
    started.device.set_random(Some(0));
    let sent = send_until_taken(&started, reset(), vec![overloaded()]);

    // The generator gives 0 for the first wait, of 500 milliseconds, and its greatest for the
    // second, of 2 seconds, which would be of 1 second with the first wait's number.
    started
        .device
        .wait_until_shell_waits_for(Duration::from_millis(500));
    started.device.set_random(Some(u32::MAX));
    started.device.pass_the_wait_of(Duration::from_millis(500));
    started.device.pass_the_next_wait_of(seconds(2));

    joined("the request ends", sent).expect_err("the request is refused");
}

#[test]
fn shell_037_where_the_30_seconds_end_during_a_wait_the_request_ends_as_the_try_before_it() {
    // The wait after the first try, of 4 seconds, and the one after the second, of 5.
    for (tries, wait) in [(1, 4), (2, 5)] {
        let started = turned_away_twice("4", "5");
        let sent = send_aside(&started, reset());
        for _ in 1..tries {
            pass_the_wait_before_a_further_try(&started, 0);
        }
        started.device.wait_until_shell_waits_for(seconds(wait));

        started.device.pass_the_wait_of(ANSWER_WAIT);

        assert_eq!(
            joined("the request ends", sent),
            refusal(503, "request.overloaded", &json!({ "retry_after": wait }))
        );
        assert_eq!(started.api.requests().len(), tries);
    }
}
