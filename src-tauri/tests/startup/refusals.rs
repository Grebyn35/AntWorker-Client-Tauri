//! `startup`'s stream after its open ends with a failure: a refusal of a step that the account
//! owes, and any other failure (STARTUP-016).

use std::sync::mpsc::Receiver;

use serde_json::{Value, json};
use test_support::{Events, Reply};

use crate::support::{
    CURRENT, OPEN, Started, ask_for_session, opens, refused, seconds, session, session_with,
    signed_in, started, unauthenticated, wait_for, wait_until_kept,
};

#[test]
fn startup_016_an_open_refused_as_owing_a_step_opens_again_once_the_tokens_change() {
    for code in [
        "request.email_unverified",
        "request.second_factor_setup_required",
    ] {
        let started = started();
        started.api.replies(
            OPEN,
            vec![refused(403, code), Reply::events(&Events::new())],
        );
        signed_in(&started, "A1", "R1");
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

/// Waits until the window gets a message of `owed`, the messages `step_owed`, which tells it that
/// the account owes a step.
fn told(owed: &Receiver<Value>) {
    wait_for("the window is told that the account owes a step", || {
        owed.try_recv().ok()
    });
}

/// An app whose open of the stream was refused with `request.email_unverified`, once the window
/// was told that the account owes a step, whose next open gets a stream that sends no frame.
fn owing_a_step() -> Started {
    let started = started();
    started.api.replies(
        OPEN,
        vec![
            refused(403, "request.email_unverified"),
            Reply::events(&Events::new()),
        ],
    );
    let owed = started.messages("step_owed");
    signed_in(&started, "A1", "R1");
    told(&owed);
    assert_eq!(opens(&started, 1).len(), 1);
    started
}

#[test]
fn startup_016_an_open_refused_as_owing_a_step_opens_again_once_a_read_of_the_session_owes_none() {
    let started = owing_a_step();
    started.api.reply(CURRENT, Reply::json(200, &session()));

    ask_for_session(&started).expect("the session is read");

    assert_eq!(opens(&started, 2)[1].0.as_deref(), Some("Bearer A1"));
}

#[test]
fn startup_016_a_read_of_the_session_that_owes_a_step_opens_nothing() {
    for owed in [
        "email_verification_required",
        "second_factor_setup_required",
    ] {
        let started = owing_a_step();
        started.api.reply(
            CURRENT,
            Reply::json(200, &session_with(&json!({ owed: true }))),
        );

        ask_for_session(&started).expect("the session is read");
        signed_in(&started, "A2", "R2");

        // The stream opened again for the new tokens alone.
        let opened: Vec<_> = opens(&started, 2).into_iter().map(|open| open.0).collect();
        assert_eq!(
            opened,
            [Some("Bearer A1".to_owned()), Some("Bearer A2".to_owned())],
            "{owed}"
        );
    }
}

#[test]
fn startup_016_an_open_refused_as_owing_a_step_again_with_the_same_tokens_waits_before_it_opens() {
    let started = started();
    let refusal = || refused(403, "request.email_unverified");
    started.api.replies(
        OPEN,
        vec![
            refusal(),
            refusal(),
            refusal(),
            Reply::events(&Events::new()),
        ],
    );
    started.api.reply(CURRENT, Reply::json(200, &session()));
    let owed = started.messages("step_owed");
    signed_in(&started, "A1", "R1");
    told(&owed);

    // The first read that owes no step opens the stream at once.
    ask_for_session(&started).expect("the session is read");
    told(&owed);
    assert_eq!(opens(&started, 2).len(), 2);
    assert_eq!(started.device.waits_begun(seconds(1)), 0);

    // The second waits a second, and the third two.
    ask_for_session(&started).expect("the session is read");
    started.device.wait_until_shell_waits_for(seconds(1));
    assert_eq!(started.api.opens().len(), 2);
    started.device.pass_the_wait_of(seconds(1));
    told(&owed);
    assert_eq!(opens(&started, 3).len(), 3);
    ask_for_session(&started).expect("the session is read");
    started.device.wait_until_shell_waits_for(seconds(2));
    started.device.pass_the_wait_of(seconds(2));

    assert_eq!(opens(&started, 4).len(), 4);
}

#[test]
fn startup_016_an_open_refused_as_owing_a_step_again_with_the_same_tokens_opens_again_once_the_tokens_change()
 {
    let started = owing_a_step();
    started.api.replies(
        OPEN,
        vec![
            refused(403, "request.email_unverified"),
            Reply::events(&Events::new()),
        ],
    );
    started.api.reply(CURRENT, Reply::json(200, &session()));
    let owed = started.messages("step_owed");
    // The read that owes no step opens the stream, whose open is refused with the same tokens.
    ask_for_session(&started).expect("the session is read");
    told(&owed);
    assert_eq!(opens(&started, 2).len(), 2);

    signed_in(&started, "A2", "R2");

    // The stream opened again for the new tokens, and began no wait to open it again.
    assert_eq!(opens(&started, 3)[2].0.as_deref(), Some("Bearer A2"));
    assert_eq!(started.device.waits_begun(seconds(1)), 0);
}

#[test]
fn startup_016_a_refusal_as_owing_a_step_after_one_with_other_tokens_opens_at_once_after_the_read()
{
    let started = owing_a_step();
    started.api.replies(
        OPEN,
        vec![
            refused(403, "request.email_unverified"),
            Reply::events(&Events::new()),
        ],
    );
    started.api.reply(CURRENT, Reply::json(200, &session()));
    let owed = started.messages("step_owed");
    signed_in(&started, "A2", "R2");
    told(&owed);

    ask_for_session(&started).expect("the session is read");

    assert_eq!(opens(&started, 3)[2].0.as_deref(), Some("Bearer A2"));
    assert_eq!(started.device.waits_begun(seconds(1)), 0);
}

#[test]
fn startup_016_a_refusal_as_owing_a_step_after_another_end_opens_at_once_after_the_read() {
    let started = owing_a_step();
    started.api.replies(
        OPEN,
        vec![
            refused(409, "realtime.too_many_streams"),
            refused(403, "request.email_unverified"),
            Reply::events(&Events::new()),
        ],
    );
    started.api.reply(CURRENT, Reply::json(200, &session()));
    let owed = started.messages("step_owed");
    ask_for_session(&started).expect("the session is read");
    started.device.wait_until_shell_waits_for(seconds(1));
    started.device.pass_the_wait_of(seconds(1));
    told(&owed);

    ask_for_session(&started).expect("the session is read");

    assert_eq!(opens(&started, 4).len(), 4);
    assert_eq!(started.device.waits_begun(seconds(1)), 1);
}

#[test]
fn startup_016_an_open_that_fails_otherwise_opens_again_after_the_wait() {
    for refusal in [
        refused(409, "realtime.too_many_streams"),
        refused(503, "realtime.unavailable"),
    ] {
        let started = started();
        started
            .api
            .replies(OPEN, vec![refusal, Reply::events(&Events::new())]);
        signed_in(&started, "A1", "R1");

        started.device.wait_until_shell_waits_for(seconds(1));
        started.device.pass_the_wait_of(seconds(1));

        assert_eq!(opens(&started, 2).len(), 2);
    }
}

#[test]
fn startup_016_an_open_that_ends_the_session_opens_none_until_the_next_tokens() {
    let started = started();
    started
        .api
        .replies(OPEN, vec![unauthenticated(), Reply::events(&Events::new())]);
    let told = started.messages("session_ended");
    signed_in(&started, "A1", "R1");

    wait_for("the window is told that the session ended", || {
        told.try_recv().ok()
    });
    wait_until_kept(&started, None);
    assert_eq!(started.device.waits_begun(seconds(1)), 0);
    signed_in(&started, "A2", "R2");

    assert_eq!(opens(&started, 2)[1].0.as_deref(), Some("Bearer A2"));
}
