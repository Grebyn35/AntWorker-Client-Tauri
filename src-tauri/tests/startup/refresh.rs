//! `startup`'s answers to the refusals of the session's tokens: the refresh, one at a time, and the
//! session's end (STARTUP-005 to STARTUP-007).

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    CREATE, INVITE, OTHERS_PATH, REFRESH, SESSION, SIGN_OUT_OTHERS, Started, WORKSPACE, answered,
    app, authorization_of_a_users_request, create, expired, invite, joined, kept, kept_with_no_end,
    keys, plain, rate_limited, refreshed_by, refreshes, refreshing_aside, refusal, refused,
    refused_as_unauthenticated, renewed, send_aside, send_aside_until, sent, signed_in,
    signed_in_and_told, signed_out_others, started_and_signed_in, the_session_ended,
    wait_until_kept,
};

/// Signs an app in with the tokens `A1` and `R1`, and sends two requests of [`SIGN_OUT_OTHERS`] at
/// one time, which the stand-in answers with `others`, one each in their order, and each after
/// them with the last. `others` refuses the first two as expired, so that `startup` refreshes the
/// session's tokens (STARTUP-005), and the stand-in holds its answer of the refresh, `refresh`,
/// until it has taken four requests: the sign-in, the two requests and the refresh. Gives the app,
/// and the answer of each request, or its failure, the first's first.
fn refused_at_one_time(
    others: Vec<Reply>,
    refresh: Reply,
) -> (Started, Result<Value, Value>, Result<Value, Value>) {
    let started = started_and_signed_in();
    started.api.replies(SIGN_OUT_OTHERS, others);
    started.api.reply(REFRESH, refresh.held());
    let first = send_aside(&started, plain(SIGN_OUT_OTHERS));
    let second = send_aside(&started, plain(SIGN_OUT_OTHERS));
    assert_eq!(started.api.wait_for_requests(4).len(), 4);
    started.api.release();
    let first = joined("the first request ends", first);
    let second = joined("the second request ends", second);
    (started, first, second)
}

#[test]
fn startup_005_two_requests_refused_as_expired_at_one_time_send_one_refresh() {
    let (started, first, second) = refused_at_one_time(
        vec![expired(), expired(), Reply::empty(204)],
        renewed("A2", "R2"),
    );

    assert_eq!(first, signed_out_others());
    assert_eq!(second, signed_out_others());
    assert_eq!(refreshes(&started), [json!({ "refresh_token": "R1" })]);
    let sent = sent(&started);
    let again: Vec<_> = sent
        .iter()
        .filter(|(path, _)| path == OTHERS_PATH)
        .skip(2)
        .map(|(_, authorization)| authorization.as_deref())
        .collect();
    assert_eq!(again, [Some("Bearer A2"), Some("Bearer A2")]);
}

#[test]
fn startup_005_an_answer_that_waited_for_a_refresh_that_ended_the_session_sends_none() {
    let (started, first, second) =
        refused_at_one_time(vec![expired()], refused(401, "auth.session_expired"));

    assert_eq!(first, answered("request.access_token_expired"));
    assert_eq!(second, answered("request.access_token_expired"));
    assert_eq!(refreshes(&started).len(), 1);
}

#[test]
fn startup_006_a_refresh_that_succeeds_keeps_its_tokens_and_the_request_is_sent_again() {
    let started = started_and_signed_in();

    assert_eq!(
        refreshed_by(&started, renewed("A2", "R2")),
        signed_out_others()
    );

    wait_until_kept(&started, Some(&kept("A2", "R2")));
    assert_eq!(
        sent(&started).last(),
        Some(&(OTHERS_PATH.to_owned(), Some("Bearer A2".to_owned())))
    );
}

#[test]
fn startup_006_a_refresh_refused_as_the_sessions_end_ends_the_session() {
    for code in ["auth.session_expired", "auth.invalid_refresh_token"] {
        let (started, told) = signed_in_and_told("session_ended");

        let ended = refreshed_by(&started, refused(401, code));

        assert_eq!(ended, answered("request.access_token_expired"), "{code}");
        let line = the_session_ended(&started, &told);
        assert_eq!(line["code"], code);
        // The request isn't sent again: the sign-in, the request and the refresh.
        assert_eq!(started.api.requests().len(), 3, "{code}");
    }
}

#[test]
fn startup_006_a_refresh_that_fails_otherwise_keeps_the_tokens_and_ends_the_request_with_its_failure()
 {
    let failures = [
        (
            refused(500, "request.internal_error"),
            refusal(500, "request.internal_error", &json!({})),
        ),
        (Reply::closed(), Err(json!({ "kind": "no_answer" }))),
    ];
    for (reply, failure) in failures {
        let started = started_and_signed_in();

        let ended = refreshed_by(&started, reply);

        assert_eq!(ended, failure);
        assert_eq!(
            authorization_of_a_users_request(&started).as_deref(),
            Some("Bearer A1")
        );
        assert_eq!(
            started.device.secret(&app(&started), SESSION),
            Some(kept("A1", "R1"))
        );
    }
}

#[test]
fn startup_007_unauthenticated_ends_the_session() {
    let (started, told) = signed_in_and_told("session_ended");
    wait_until_kept(&started, Some(&kept("A1", "R1")));

    let ended = refused_as_unauthenticated(&started);

    assert_eq!(ended, answered("request.unauthenticated"));
    let line = the_session_ended(&started, &told);
    assert_eq!(line["level"], "info");
    assert_eq!(line["code"], "request.unauthenticated");
    assert_eq!(authorization_of_a_users_request(&started), None);
}

#[test]
fn startup_007_the_end_takes_out_each_key_that_is_kept() {
    let started = started_and_signed_in();
    // A wait that the shell doesn't wait for, so that each request ends at its first try, and the
    // shell keeps its key, one for each of the two operations (SHELL-038).
    let limited = rate_limited(&["60"]);
    started.api.reply(CREATE, limited.clone());
    started.api.reply(INVITE, limited);
    let keyed = [create("Acme"), invite(WORKSPACE, "\"1\"")];
    for request in keyed.clone() {
        started.send(request).expect_err("the request is refused");
    }
    refused_as_unauthenticated(&started).expect_err("the request ends as answered");

    for request in keyed {
        started.send(request).expect_err("the request is refused");
    }

    let keys = keys(&started);
    // The sign-in, the first requests of `CREATE` and of `INVITE`, the refused request, and the
    // second requests.
    assert_eq!(keys.len(), 6);
    assert!(keys[4].is_some());
    assert!(keys[5].is_some());
    assert_ne!(keys[4], keys[1]);
    assert_ne!(keys[5], keys[2]);
}

#[test]
fn startup_007_a_request_that_is_on_its_way_as_the_session_ends_leaves_no_key() {
    let started = started_and_signed_in();
    let limited = rate_limited(&["60"]);
    started
        .api
        .replies(CREATE, vec![limited.clone().held(), limited]);
    let ending = send_aside_until(&started, create("Acme"), 1);

    refused_as_unauthenticated(&started).expect_err("the request ends as answered");
    started.api.release();
    joined("the request ends", ending).expect_err("the request is refused");
    started
        .send(create("Acme"))
        .expect_err("the request is refused");

    let keys = keys(&started);
    // The sign-in, the first request of `CREATE`, the refused request, and the second of `CREATE`.
    assert_eq!(keys.len(), 4);
    assert!(keys[3].is_some());
    assert_ne!(keys[3], keys[1]);
}

#[test]
fn startup_007_a_session_whose_tokens_a_sign_in_replaced_meanwhile_doesnt_end() {
    let (started, told) = signed_in_and_told("session_ended");
    let refresh = refused(401, "auth.invalid_refresh_token");
    let ending = refreshing_aside(&started, refresh, Reply::empty(204));

    signed_in(&started, "A2", "R2");
    started.api.release();

    assert_eq!(joined("the request ends", ending), signed_out_others());
    assert_eq!(
        sent(&started).last(),
        Some(&(OTHERS_PATH.to_owned(), Some("Bearer A2".to_owned())))
    );
    kept_with_no_end(&started, &told);
}
