//! `startup`'s stream after its open ends with a failure: a refusal of a step that the account
//! owes, and any other failure (STARTUP-016).

use std::sync::mpsc::Receiver;

use serde_json::{Value, json};
use test_support::{Events, Reply};

use crate::support::telemetry::pass_the_wait_before_a_further_try;
use crate::support::{
    ANSWER_WAIT, CURRENT, OPEN, REFRESH, REFRESH_WAIT, Started,
    ask_for_a_session_that_owes_no_step, ask_for_session, expired, next_message,
    opened_again_after_a_second, opens, refused, renewed, seconds, session, session_with,
    signed_in, signed_in_with_opens, signed_out_and_in, signed_out_and_in_during_an_open,
    unauthenticated, wait_until_kept,
};

#[test]
fn startup_016_an_open_refused_as_owing_a_step_opens_again_once_the_tokens_change() {
    for code in [
        "request.email_unverified",
        "request.second_factor_setup_required",
    ] {
        let started = signed_in_with_opens(vec![refused(403, code)]);
        assert_eq!(opens(&started, 1).len(), 1);

        signed_in(&started, "A3", "R3");

        // The stream opened again for the new tokens, and began no wait to open it again.
        assert_eq!(
            opens(&started, 2)[1].0.as_deref(),
            Some("Bearer A3"),
            "{code}"
        );
        assert_eq!(started.device.waits_begun(seconds(1)), 0, "{code}");
    }
}

/// An app whose open of the stream was refused with `request.email_unverified`, once the window
/// was told that the account owes a step, whose next open gets a stream that sends no frame.
fn owing_a_step() -> Started {
    owing_a_step_after(|_| {})
}

/// An app as [`owing_a_step`] gives it, whose open the stand-in took, and refused once `meanwhile`
/// had run.
fn owing_a_step_after(meanwhile: impl FnOnce(&Started)) -> Started {
    let started = signed_in_with_opens(vec![refused(403, "request.email_unverified").held()]);
    let owed = started.messages("step_owed");
    assert_eq!(opens(&started, 1).len(), 1);
    meanwhile(&started);
    started.api.release();
    next_message(&owed, "step_owed");
    started
}

/// Signs `started`, an app whose open of the stream for the tokens `A1` was refused, in with the
/// tokens `A2` and `R2`, and fails, with `case`, unless the open of the stream after that one was
/// for them.
fn opened_again_for_the_next_tokens_alone(started: &Started, case: &str) {
    signed_in(started, "A2", "R2");
    let opened: Vec<_> = opens(started, 2).into_iter().map(|open| open.0).collect();
    assert_eq!(
        opened,
        [Some("Bearer A1".to_owned()), Some("Bearer A2".to_owned())],
        "{case}"
    );
}

#[test]
fn startup_016_an_open_refused_as_owing_a_step_opens_again_once_a_read_of_the_session_owes_none() {
    let started = owing_a_step();
    ask_for_a_session_that_owes_no_step(&started);

    assert_eq!(opens(&started, 2)[1].0.as_deref(), Some("Bearer A1"));
}

#[test]
fn startup_016_a_read_of_the_session_that_owes_a_step_opens_nothing() {
    for (owed, fields) in [
        (
            "email_verification_required",
            json!({ "email_verification_required": true, "email_to_verify": "owner@example.com" }),
        ),
        (
            "second_factor_setup_required",
            json!({ "second_factor_setup_required": true }),
        ),
    ] {
        let started = owing_a_step();
        started
            .api
            .reply(CURRENT, Reply::json(200, &session_with(&fields)));

        ask_for_session(&started).expect("the session is read");

        opened_again_for_the_next_tokens_alone(&started, owed);
    }
}

#[test]
fn startup_016_a_read_of_the_session_that_fails_opens_nothing() {
    let started = owing_a_step();
    started
        .api
        .reply(CURRENT, refused(500, "request.internal_error"));

    ask_for_session(&started).expect_err("the read fails");

    opened_again_for_the_next_tokens_alone(&started, "a read that fails");
}

#[test]
fn startup_016_a_read_of_the_session_that_owes_no_step_and_ended_before_the_refusal_opens_nothing()
{
    let started = owing_a_step_after(|started| {
        ask_for_a_session_that_owes_no_step(started);
    });

    opened_again_for_the_next_tokens_alone(&started, "a read before the refusal");
}

/// An app that [`owing_a_step`] gives, whose next opens of the stream the stand-in answers with
/// `next`, and each read of the session with one that owes no step, and the messages `step_owed`
/// that the shell sends from here on.
fn owing_a_step_then(next: Vec<Reply>) -> (Started, Receiver<Value>) {
    let started = owing_a_step();
    started.api.replies(OPEN, next);
    started.api.reply(CURRENT, Reply::json(200, &session()));
    let owed = started.messages("step_owed");
    (started, owed)
}

/// An app whose open of the stream was refused with `request.email_unverified` twice with the
/// same tokens: at the sign-in, and at once after a read of the session that owes no step. The
/// stand-in answers the opens after them with `after`, and each read of the session with one that
/// owes no step. It gives the messages `step_owed` that the shell sends after the second refusal.
fn owing_a_step_twice(after: Vec<Reply>) -> (Started, Receiver<Value>) {
    let mut next = vec![refused(403, "request.email_unverified")];
    next.extend(after);
    let (started, owed) = owing_a_step_then(next);
    ask_for_session(&started).expect("the session is read");
    next_message(&owed, "step_owed");
    assert_eq!(opens(&started, 2).len(), 2);
    (started, owed)
}

#[test]
fn startup_016_an_open_refused_as_owing_a_step_again_with_the_same_tokens_waits_before_it_opens() {
    let after = vec![
        refused(403, "request.email_unverified"),
        Reply::events(&Events::new()),
    ];
    let (started, owed) = owing_a_step_twice(after);
    // The first read that owes no step opened the stream at once.
    assert_eq!(started.device.waits_begun(seconds(1)), 0);

    // The second waits a second, and the third two.
    ask_for_session(&started).expect("the session is read");
    started.device.wait_until_shell_waits_for(seconds(1));
    assert_eq!(started.api.opens().len(), 2);
    started.device.pass_the_wait_of(seconds(1));
    next_message(&owed, "step_owed");
    assert_eq!(opens(&started, 3).len(), 3);
    ask_for_session(&started).expect("the session is read");
    started.device.pass_the_next_wait_of(seconds(2));

    assert_eq!(opens(&started, 4).len(), 4);
}

#[test]
fn startup_016_an_open_refused_as_owing_a_step_again_with_the_same_tokens_opens_again_once_the_tokens_change()
 {
    let (started, _owed) = owing_a_step_twice(vec![Reply::events(&Events::new())]);

    signed_in(&started, "A2", "R2");

    // The stream opened again for the new tokens, and began no wait to open it again.
    assert_eq!(opens(&started, 3)[2].0.as_deref(), Some("Bearer A2"));
    assert_eq!(started.device.waits_begun(seconds(1)), 0);
}

#[test]
fn startup_013_new_tokens_during_the_wait_after_a_second_refusal_as_owing_a_step_open_it_at_once() {
    let (started, _owed) = owing_a_step_twice(vec![Reply::events(&Events::new())]);
    ask_for_session(&started).expect("the session is read");
    started.device.wait_until_shell_waits_for(seconds(1));

    signed_out_and_in(&started, "A2", "R2");

    // No test passed the wait of a second.
    assert_eq!(opens(&started, 3)[2].0.as_deref(), Some("Bearer A2"));
}

#[test]
fn startup_016_a_refusal_as_owing_a_step_after_one_with_other_tokens_opens_at_once_after_the_read()
{
    let (started, owed) = owing_a_step_then(vec![
        refused(403, "request.email_unverified"),
        Reply::events(&Events::new()),
    ]);
    signed_in(&started, "A2", "R2");
    next_message(&owed, "step_owed");

    ask_for_session(&started).expect("the session is read");

    assert_eq!(opens(&started, 3)[2].0.as_deref(), Some("Bearer A2"));
    assert_eq!(started.device.waits_begun(seconds(1)), 0);
}

#[test]
fn startup_016_a_refusal_as_owing_a_step_after_another_end_opens_at_once_after_the_read() {
    let (started, owed) = owing_a_step_then(vec![
        refused(409, "realtime.too_many_streams"),
        refused(403, "request.email_unverified"),
        Reply::events(&Events::new()),
    ]);
    ask_for_session(&started).expect("the session is read");
    started.device.pass_the_next_wait_of(seconds(1));
    next_message(&owed, "step_owed");

    ask_for_session(&started).expect("the session is read");

    assert_eq!(opens(&started, 4).len(), 4);
    assert_eq!(started.device.waits_begun(seconds(1)), 1);
}

/// An app whose open of the stream was refused as expired, so that it refreshed the tokens `A1` to
/// `A2`, and was then refused with `request.email_unverified`, once the window was told that the
/// account owes a step. The stand-in answers the opens after it with `next`, and then with a stream
/// that sends no frame, and each read of the session with one that owes no step. It gives the
/// messages `step_owed` that the shell sends from here on.
fn owing_a_step_after_a_refresh(next: Vec<Reply>) -> (Started, Receiver<Value>) {
    let mut replies = vec![expired().held(), refused(403, "request.email_unverified")];
    replies.extend(next);
    let started = signed_in_with_opens(replies);
    started.api.reply(REFRESH, renewed("A2", "R2"));
    started.api.reply(CURRENT, Reply::json(200, &session()));
    let owed = started.messages("step_owed");
    started.api.release();
    next_message(&owed, "step_owed");
    (started, owed)
}

#[test]
fn startup_016_an_open_refused_as_owing_a_step_after_its_own_refresh_opens_again_only_once_the_tokens_change()
 {
    let (started, _owed) = owing_a_step_after_a_refresh(Vec::new());

    signed_in(&started, "A3", "R3");

    let opened: Vec<_> = opens(&started, 3).into_iter().map(|open| open.0).collect();
    let expected = ["Bearer A1", "Bearer A2", "Bearer A3"].map(|token| Some(token.to_owned()));
    assert_eq!(opened, expected);
}

#[test]
fn startup_016_an_open_refused_as_owing_a_step_again_with_the_tokens_of_its_own_refresh_waits_before_it_opens()
 {
    let (started, owed) =
        owing_a_step_after_a_refresh(vec![refused(403, "request.email_unverified")]);
    // The first read that owes no step opens the stream at once, with the tokens of the refresh.
    ask_for_session(&started).expect("the session is read");
    next_message(&owed, "step_owed");
    assert_eq!(opens(&started, 3).len(), 3);
    assert_eq!(started.device.waits_begun(seconds(1)), 0);

    ask_for_session(&started).expect("the session is read");

    started.device.wait_until_shell_waits_for(seconds(1));
    assert_eq!(started.api.opens().len(), 3);
}

#[test]
fn startup_016_an_open_that_fails_otherwise_opens_again_after_the_wait() {
    for refusal in [
        refused(409, "realtime.too_many_streams"),
        refused(503, "realtime.unavailable"),
    ] {
        let started = signed_in_with_opens(vec![refusal]);

        assert_eq!(opened_again_after_a_second(&started).len(), 2);
    }
}

#[test]
fn startup_016_an_open_that_fails_after_a_sign_out_and_new_tokens_opens_the_next_at_once_with_no_id()
 {
    let started = signed_out_and_in_during_an_open(refused(409, "realtime.too_many_streams"));

    started.api.release();

    assert_eq!(opens(&started, 3)[2], (Some("Bearer A2".to_owned()), None));
    assert_eq!(
        started.device.waits_begun(seconds(1)),
        1,
        "the next open came with no wait"
    );
}

#[test]
fn startup_016_an_open_that_gets_no_answer_once_the_tries_end_opens_again_after_the_wait() {
    let started = signed_in_with_opens(vec![Reply::closed(); 6]);

    // Two opens in a row whose three tries each get no answer, after which the area waits 1 second
    // and then 2 before it opens the stream again. The shell is in the wait of the refresh before
    // the access token expires too, and in the open's 30 seconds while its tries last.
    let others = [ANSWER_WAIT, REFRESH_WAIT];
    for (open, wait) in [1, 2].into_iter().enumerate() {
        for _ in 0..2 {
            pass_the_wait_before_a_further_try(&started, 0);
        }
        let length = started.device.wait_until_shell_is_in_waits_but(1, &others);
        assert_eq!(length, seconds(wait));
        assert_eq!(started.api.opens().len(), 3 * (open + 1), "{wait}");
        started.device.pass_the_wait_of(seconds(wait));
    }

    assert_eq!(opens(&started, 7).len(), 7);
}

#[test]
fn startup_016_an_open_that_ends_the_session_opens_none_until_the_next_tokens() {
    // The stand-in holds its refusal of the open until the test listens for the message
    // `session_ended`.
    let started = signed_in_with_opens(vec![unauthenticated().held()]);
    let told = started.messages("session_ended");
    started.api.release();

    next_message(&told, "session_ended");
    wait_until_kept(&started, None);
    assert_eq!(started.device.waits_begun(seconds(1)), 0);
    signed_in(&started, "A2", "R2");

    assert_eq!(opens(&started, 2)[1].0.as_deref(), Some("Bearer A2"));
}
