//! When the shell asks `startup` for its answer to a refusal of the session's tokens, when it
//! sends a request again, and when a request ends as answered (SHELL-044, SHELL-045).

use std::thread::JoinHandle;
use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Events, Reply};

use crate::support::telemetry::wait_for_the_open;
use crate::support::{
    ANSWER_WAIT, CREATE, OTHERS_PATH, REFRESH, REFRESH_PATH, REFRESH_WAIT, SIGN_OUT_OTHERS,
    Started, answered, authorization_of_a_users_request, create, expired, joined, kept,
    kept_with_no_end, keys, opens, overloaded, plain, refreshed_by, refreshes, refusal,
    refused_undocumented, renewed, send_aside, sent, sent_again_after_a_sign_out, signed_in,
    signed_in_again, signed_in_with, signed_in_with_opens, signed_out, signed_out_others, started,
    timed, unauthenticated, wait_for, wait_until_kept, workspace,
};

/// Each request that the API took, as its path and its `Authorization`, of the paths and the
/// access tokens given.
fn expected(sent: &[(&str, Option<&str>)]) -> Vec<(String, Option<String>)> {
    sent.iter()
        .map(|(path, token)| {
            (
                (*path).to_owned(),
                token.map(|token| format!("Bearer {token}")),
            )
        })
        .collect()
}

#[test]
fn shell_044_an_expired_access_token_that_is_kept_asks_for_startups_refresh() {
    let started = started();
    signed_in(&started, "A1", "R1");

    let ended = refreshed_by(&started, renewed("A2", "R2"));

    assert_eq!(ended, signed_out_others());
    assert_eq!(
        sent(&started)[1..],
        expected(&[
            (OTHERS_PATH, Some("A1")),
            (REFRESH_PATH, None),
            (OTHERS_PATH, Some("A2")),
        ])
    );
}

#[test]
fn shell_044_unauthenticated_with_the_access_token_that_is_kept_asks_for_startups_answer() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started.api.reply(SIGN_OUT_OTHERS, unauthenticated());

    let ended = started.send(plain(SIGN_OUT_OTHERS));

    assert_eq!(ended, answered("request.unauthenticated"));
    started.wait_for_line("session.ended");
}

/// Sends a request of [`SIGN_OUT_OTHERS`] from a thread of its own ([`send_aside`]), whose first try
/// the stand-in refuses as expired, a refusal that it holds, and whose next it takes. Gives the
/// thread once the stand-in has got that first try, its second request, after the sign-in of
/// `started`.
fn refused_aside(started: &Started) -> JoinHandle<Result<Value, Value>> {
    started
        .api
        .replies(SIGN_OUT_OTHERS, vec![expired().held(), Reply::empty(204)]);
    let ending = send_aside(started, plain(SIGN_OUT_OTHERS));
    assert_eq!(started.api.wait_for_requests(2).len(), 2);
    ending
}

#[test]
fn shell_044_a_try_that_carried_another_access_token_is_sent_again_with_the_one_kept() {
    let started = started();
    signed_in(&started, "A1", "R1");
    let ending = refused_aside(&started);

    signed_in_again(&started, "A2", "R2");
    started.api.release();

    assert_eq!(joined("the request ends", ending), signed_out_others());
    let sent = sent(&started);
    assert_eq!(sent.last(), expected(&[(OTHERS_PATH, Some("A2"))]).last());
    assert!(refreshes(&started).is_empty());
}

#[test]
fn shell_044_a_try_that_carried_another_access_token_asks_for_no_answer() {
    let started = started();
    signed_in_with(&started, timed(201, "A1", "R1", 900));
    let ending = refused_aside(&started);
    // An answer to the refusal would wait while a refresh is under way (STARTUP-005): that of the
    // next tokens, once 12 of their 16 seconds have passed (STARTUP-011), which the API never
    // answers.
    started.api.reply(REFRESH, Reply::silent());
    signed_in_with(&started, timed(201, "A2", "R2", 16));
    started.device.wait_until_shell_waits_for(REFRESH_WAIT);
    started.device.pass_the_wait_of(REFRESH_WAIT);
    let three_quarters = Duration::from_secs(12);
    started.device.wait_until_shell_waits_for(three_quarters);
    started.device.pass_the_wait_of(three_quarters);
    assert_eq!(started.api.wait_for_requests(4).len(), 4);

    started.api.release();

    assert_eq!(joined("the request ends", ending), signed_out_others());
    assert_eq!(
        sent(&started).last(),
        expected(&[(OTHERS_PATH, Some("A2"))]).last()
    );
}

#[test]
fn shell_044_a_try_that_carried_none_while_a_token_is_kept_is_sent_again_with_it() {
    let started = started();
    started.api.replies(
        SIGN_OUT_OTHERS,
        vec![unauthenticated().held(), Reply::empty(204)],
    );
    let ending = send_aside(&started, plain(SIGN_OUT_OTHERS));
    assert_eq!(started.api.wait_for_requests(1).len(), 1);

    signed_in_again(&started, "A1", "R1");
    started.api.release();

    assert_eq!(joined("the request ends", ending), signed_out_others());
    assert_eq!(
        sent(&started),
        expected(&[
            (OTHERS_PATH, None),
            ("/v1/sessions", None),
            (OTHERS_PATH, Some("A1")),
        ])
    );
    wait_until_kept(&started, Some(&kept("A1", "R1")));
}

#[test]
fn shell_044_a_try_whose_access_token_is_no_longer_kept_ends_as_answered() {
    let started = started();
    signed_in(&started, "A1", "R1");
    let told = started.messages("session_ended");
    started.api.reply(SIGN_OUT_OTHERS, expired().held());
    let ending = send_aside(&started, plain(SIGN_OUT_OTHERS));
    assert_eq!(started.api.wait_for_requests(2).len(), 2);

    signed_out(&started);
    started.api.release();

    assert_eq!(
        joined("the request ends", ending),
        answered("request.access_token_expired")
    );
    assert!(refreshes(&started).is_empty());
    assert!(told.try_recv().is_err());
}

#[test]
fn shell_044_a_try_that_carried_none_while_none_is_kept_ends_as_the_refusal() {
    let started = started();
    started.api.reply(SIGN_OUT_OTHERS, unauthenticated());

    let ended = started.send(plain(SIGN_OUT_OTHERS));

    assert_eq!(ended, refusal(401, "request.unauthenticated", &json!({})));
    assert_eq!(started.api.requests().len(), 1);
}

#[test]
fn shell_044_a_code_that_the_copy_doesnt_document_for_the_status_asks_for_no_answer() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started.api.reply(
        SIGN_OUT_OTHERS,
        refused_undocumented(403, "request.access_token_expired"),
    );

    let ended = started.send(plain(SIGN_OUT_OTHERS));

    assert_eq!(
        ended,
        refusal(403, "request.access_token_expired", &json!({}))
    );
    assert!(refreshes(&started).is_empty());
    assert_eq!(
        authorization_of_a_users_request(&started).as_deref(),
        Some("Bearer A1")
    );
}

#[test]
fn shell_045_the_request_sent_again_has_its_own_tries_and_the_key_of_the_first() {
    // The stand-in holds the head of the stream's open, so that the open's 30 seconds are under
    // way once the sign-in has ended, as they may be without the hold. The request is sent once
    // the head has come, since those 30 seconds would count as one of the request's waits.
    let started = signed_in_with_opens(vec![Reply::events(&Events::new()).held()]);
    opens(&started, 1);
    started.api.release();
    wait_for_the_open(&started);
    started.api.replies(
        CREATE,
        vec![
            expired(),
            overloaded(),
            overloaded(),
            Reply::json(201, &workspace("Acme")),
        ],
    );
    started.api.reply(REFRESH, renewed("A2", "R2"));

    // The first request's one try, then the three of the request sent again.
    let (ended, waits) = started.send_through_waits(create("Acme"), 2);

    // Where the request fails, the panic's message holds the log's lines, whose line of a try
    // that got no answer names its kind.
    let ended = ended.unwrap_or_else(|failure| {
        panic!("the request succeeds: {failure}, {:?}", started.log_lines())
    });
    assert_eq!(ended["status"], 201);
    assert_eq!(waits.len(), 2);
    let tries = wait_for("the log holds the four tries of the request", || {
        let tries: Vec<Value> = started
            .log_lines()
            .into_iter()
            .filter(|line| line["event"] == "request.answered" && line["operation"] == CREATE)
            .map(|line| line["try"].clone())
            .collect();
        (tries.len() >= 4).then_some(tries)
    });
    assert_eq!(tries, ["1", "1", "2", "3"]);
    let keys = keys(&started);
    // The sign-in, the first request, the refresh, and the three tries of the request sent again.
    assert_eq!(keys.len(), 6);
    assert!(keys[1].is_some());
    for key in &keys[3..] {
        assert_eq!(*key, keys[1]);
    }
}

#[test]
fn shell_045_the_request_sent_again_has_its_own_30_seconds() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started
        .api
        .replies(SIGN_OUT_OTHERS, vec![expired(), Reply::silent()]);
    started.api.reply(REFRESH, renewed("A2", "R2").held());
    // The stream's open, whose 30 seconds begin before it reaches the API.
    opens(&started, 1);
    let ending = send_aside(&started, plain(SIGN_OUT_OTHERS));
    // The sign-in, the refused request, and the refresh, which the stand-in holds.
    assert_eq!(started.api.wait_for_requests(3).len(), 3);
    let begun = started.device.waits_begun(ANSWER_WAIT);

    started.api.release();
    assert_eq!(started.api.wait_for_requests(4).len(), 4);

    // The request sent again began 30 seconds of its own, which are the only ones left once the
    // head of the stream's open has come, and whose passing ends it.
    assert_eq!(started.device.waits_begun(ANSWER_WAIT), begun + 1);
    wait_for("the shell is in one wait of 30 seconds", || {
        (started.device.waits_of(ANSWER_WAIT) == 1).then_some(())
    });
    assert!(!ending.is_finished());
    started.device.pass_the_wait_of(ANSWER_WAIT);
    assert_eq!(
        joined("the request ends", ending),
        Err(json!({ "kind": "no_answer" }))
    );
    assert_eq!(started.api.requests().len(), 4);
}

#[test]
fn shell_045_a_request_sent_again_that_is_refused_as_expired_ends_as_that_refusal() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started.api.reply(SIGN_OUT_OTHERS, expired());
    started.api.reply(REFRESH, renewed("A2", "R2"));

    let ended = started.send(plain(SIGN_OUT_OTHERS));

    assert_eq!(
        ended,
        refusal(401, "request.access_token_expired", &json!({}))
    );
    assert_eq!(refreshes(&started).len(), 1);
    assert_eq!(started.api.requests().len(), 4);
}

#[test]
fn shell_045_a_request_sent_again_that_is_refused_as_unauthenticated_asks_for_startups_answer() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started
        .api
        .replies(SIGN_OUT_OTHERS, vec![expired(), unauthenticated()]);
    started.api.reply(REFRESH, renewed("A2", "R2"));

    let ended = started.send(plain(SIGN_OUT_OTHERS));

    assert_eq!(ended, answered("request.unauthenticated"));
    wait_until_kept(&started, None);
    started.wait_for_line("session.ended");
}

#[test]
fn shell_045_a_request_sent_again_whose_access_token_is_no_longer_kept_ends_as_answered() {
    let started = started();
    signed_in(&started, "A1", "R1");

    let ended = sent_again_after_a_sign_out(&started, expired());

    assert_eq!(ended, answered("request.access_token_expired"));
    assert_eq!(refreshes(&started).len(), 1);
}

#[test]
fn shell_045_a_request_sent_again_that_is_refused_with_a_status_that_the_copy_doesnt_document_for_its_code_ends_as_the_refusal()
 {
    for code in ["request.access_token_expired", "request.unauthenticated"] {
        let started = started();
        signed_in(&started, "A1", "R1");

        let ended = sent_again_after_a_sign_out(&started, refused_undocumented(403, code));

        assert_eq!(ended, refusal(403, code, &json!({})), "{code}");
    }
}

#[test]
fn shell_045_a_request_sent_again_that_is_refused_as_unauthenticated_with_a_status_that_the_copy_doesnt_document_asks_for_no_answer()
 {
    let started = started();
    signed_in(&started, "A1", "R1");
    let told = started.messages("session_ended");
    started.api.replies(
        SIGN_OUT_OTHERS,
        vec![
            expired(),
            refused_undocumented(403, "request.unauthenticated"),
        ],
    );
    started.api.reply(REFRESH, renewed("A2", "R2"));

    let ended = started.send(plain(SIGN_OUT_OTHERS));

    assert_eq!(ended, refusal(403, "request.unauthenticated", &json!({})));
    kept_with_no_end(&started, &told);
}

#[test]
fn shell_045_a_request_is_sent_again_once_at_most() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started.api.replies(
        SIGN_OUT_OTHERS,
        vec![expired().held(), unauthenticated().held()],
    );
    let ending = send_aside(&started, plain(SIGN_OUT_OTHERS));
    assert_eq!(started.api.wait_for_requests(2).len(), 2);
    // The first try carried A1, which a sign-in replaces, and the request sent again carries A2,
    // which a second sign-in replaces before its refusal comes.
    signed_in_again(&started, "A2", "R2");
    started.api.release();
    assert_eq!(started.api.wait_for_requests(4).len(), 4);
    signed_in_again(&started, "A3", "R3");
    started.api.release();

    assert_eq!(
        joined("the request ends", ending),
        refusal(401, "request.unauthenticated", &json!({}))
    );
    assert_eq!(
        sent(&started)
            .iter()
            .filter(|(path, _)| path == OTHERS_PATH)
            .count(),
        2
    );
    wait_until_kept(&started, Some(&kept("A3", "R3")));
}
