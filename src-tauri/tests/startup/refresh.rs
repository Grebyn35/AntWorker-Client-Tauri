//! `startup`'s answers to the refusals of the session's tokens: the refresh, one at a time, and the
//! session's end (STARTUP-005 to STARTUP-007).

use serde_json::json;
use test_support::Reply;

use crate::support::{
    CREATE, INVITE, OTHERS_PATH, REFRESH, SESSION, SIGN_OUT_OTHERS, WORKSPACE, answered, app,
    authorization_of_a_users_request, create, expired, invite, joined, kept, keys, plain,
    refreshes, refusal, refused, renewed, send_aside, sent, signed_in, started, unauthenticated,
    wait_for, wait_until_kept,
};

/// What the window gets of a request of [`SIGN_OUT_OTHERS`] that succeeds.
fn signed_out_others() -> Result<serde_json::Value, serde_json::Value> {
    Ok(json!({ "operation": SIGN_OUT_OTHERS, "status": 204, "body": null }))
}

#[test]
fn startup_005_two_requests_refused_as_expired_at_one_time_send_one_refresh() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started.api.replies(
        SIGN_OUT_OTHERS,
        vec![expired(), expired(), Reply::empty(204)],
    );
    started.api.reply(REFRESH, renewed("A2", "R2").held());

    let first = send_aside(&started, plain(SIGN_OUT_OTHERS));
    let second = send_aside(&started, plain(SIGN_OUT_OTHERS));
    // The sign-in, the two refused requests and the one refresh, which the stand-in holds.
    assert_eq!(started.api.wait_for_requests(4).len(), 4);
    started.api.release();

    assert_eq!(joined("the first request ends", first), signed_out_others());
    assert_eq!(
        joined("the second request ends", second),
        signed_out_others()
    );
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
    let started = started();
    signed_in(&started, "A1", "R1");
    started.api.reply(SIGN_OUT_OTHERS, expired());
    started
        .api
        .reply(REFRESH, refused(401, "auth.session_expired").held());

    let first = send_aside(&started, plain(SIGN_OUT_OTHERS));
    let second = send_aside(&started, plain(SIGN_OUT_OTHERS));
    assert_eq!(started.api.wait_for_requests(4).len(), 4);
    started.api.release();

    assert_eq!(
        joined("the first request ends", first),
        answered("request.access_token_expired")
    );
    assert_eq!(
        joined("the second request ends", second),
        answered("request.access_token_expired")
    );
    assert_eq!(refreshes(&started).len(), 1);
}

#[test]
fn startup_006_a_refresh_that_succeeds_keeps_its_tokens_and_the_request_is_sent_again() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started
        .api
        .replies(SIGN_OUT_OTHERS, vec![expired(), Reply::empty(204)]);
    started.api.reply(REFRESH, renewed("A2", "R2"));

    assert_eq!(started.send(plain(SIGN_OUT_OTHERS)), signed_out_others());

    wait_until_kept(&started, Some(&kept("A2", "R2")));
    assert_eq!(
        sent(&started).last(),
        Some(&(OTHERS_PATH.to_owned(), Some("Bearer A2".to_owned())))
    );
}

#[test]
fn startup_006_a_refresh_refused_as_the_sessions_end_ends_the_session() {
    for code in ["auth.session_expired", "auth.invalid_refresh_token"] {
        let started = started();
        signed_in(&started, "A1", "R1");
        let told = started.messages("session_ended");
        started.api.reply(SIGN_OUT_OTHERS, expired());
        started.api.reply(REFRESH, refused(401, code));

        let ended = started.send(plain(SIGN_OUT_OTHERS));

        assert_eq!(ended, answered("request.access_token_expired"), "{code}");
        wait_until_kept(&started, None);
        wait_for("the window is told that the session ended", || {
            told.try_recv().ok()
        });
        let line = started.wait_for_line("session.ended");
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
        let started = started();
        signed_in(&started, "A1", "R1");
        started.api.reply(SIGN_OUT_OTHERS, expired());
        started.api.reply(REFRESH, reply);

        let ended = started.send(plain(SIGN_OUT_OTHERS));

        assert_eq!(ended, failure);
        started.api.reply(SIGN_OUT_OTHERS, Reply::empty(204));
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
    let started = started();
    signed_in(&started, "A1", "R1");
    wait_until_kept(&started, Some(&kept("A1", "R1")));
    let told = started.messages("session_ended");
    started.api.reply(SIGN_OUT_OTHERS, unauthenticated());

    let ended = started.send(plain(SIGN_OUT_OTHERS));

    assert_eq!(ended, answered("request.unauthenticated"));
    wait_until_kept(&started, None);
    wait_for("the window is told that the session ended", || {
        told.try_recv().ok()
    });
    let line = started.wait_for_line("session.ended");
    assert_eq!(line["level"], "info");
    assert_eq!(line["code"], "request.unauthenticated");
    assert_eq!(authorization_of_a_users_request(&started), None);
}

#[test]
fn startup_007_the_end_takes_out_each_key_that_is_kept() {
    let started = started();
    signed_in(&started, "A1", "R1");
    // A wait that the shell doesn't wait for, so that each request ends at its first try, and the
    // shell keeps its key, one for each of the two operations (SHELL-038).
    let limited = refused(429, "request.rate_limited").header("Retry-After", "60");
    started.api.reply(CREATE, limited.clone());
    started.api.reply(INVITE, limited);
    let keyed = [create("Acme"), invite(WORKSPACE, "\"1\"")];
    for request in keyed.clone() {
        started.send(request).expect_err("the request is refused");
    }
    started.api.reply(SIGN_OUT_OTHERS, unauthenticated());
    started
        .send(plain(SIGN_OUT_OTHERS))
        .expect_err("the request ends as answered");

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
fn startup_007_a_session_whose_tokens_a_sign_in_replaced_meanwhile_doesnt_end() {
    let started = started();
    signed_in(&started, "A1", "R1");
    let told = started.messages("session_ended");
    started
        .api
        .replies(SIGN_OUT_OTHERS, vec![expired(), Reply::empty(204)]);
    started
        .api
        .reply(REFRESH, refused(401, "auth.invalid_refresh_token").held());
    let ending = send_aside(&started, plain(SIGN_OUT_OTHERS));
    assert_eq!(started.api.wait_for_requests(3).len(), 3);

    signed_in(&started, "A2", "R2");
    started.api.release();

    assert_eq!(joined("the request ends", ending), signed_out_others());
    assert_eq!(
        sent(&started).last(),
        Some(&(OTHERS_PATH.to_owned(), Some("Bearer A2".to_owned())))
    );
    wait_until_kept(&started, Some(&kept("A2", "R2")));
    assert!(told.try_recv().is_err());
}
