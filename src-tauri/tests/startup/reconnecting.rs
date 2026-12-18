//! Whether `startup`'s part of the shell reconnects the stream, which it tells the window of each
//! change of, and which its command answers the window (STARTUP-031).

use std::sync::mpsc::Receiver;

use serde_json::{Value, json};
use test_support::{Events, Reply};

use crate::support::{
    CURRENT, OPEN, Started, ask_for_session, next_message, opened_stream, opens, refused, seconds,
    session, signed_in, signed_out, signed_out_and_in_during_an_open, started, wait_until_kept,
};

/// A stream that has ended once it sent `stream.opened`.
fn opened_and_ended() -> Events {
    let events = opened_stream();
    events.end();
    events
}

/// A stream that ended with no frame.
fn ended() -> Events {
    let events = Events::new();
    events.end();
    events
}

/// What the shell of `started` answers the window's question of whether the area reconnects the
/// stream.
fn asked(started: &Started) -> Value {
    started
        .command_of("startup", "reconnecting", json!({}))
        .expect("the question is answered")
}

/// An app that has started, of which the test takes the messages `reconnecting` and `frame`, signed
/// in with the tokens `A1` and `R1`, whose opens of the stream the stand-in answers with `opens`, one
/// each, in their order, and each open after them with a stream that sends no frame. Gives the app
/// and the two.
fn told_of_opens(mut opens: Vec<Reply>) -> (Started, Receiver<Value>, Receiver<Value>) {
    let started = started();
    let told = started.messages("reconnecting");
    let frames = started.messages("frame");
    opens.push(Reply::events(&Events::new()));
    started.api.replies(OPEN, opens);
    signed_in(&started, "A1", "R1");
    (started, told, frames)
}

#[test]
fn startup_031_a_first_open_whose_stream_reads_its_stream_opened_tells_the_window_nothing() {
    let (started, told, frames) = told_of_opens(vec![Reply::events(&opened_stream())]);

    next_message(&frames, "frame");

    assert!(told.try_recv().is_err());
    assert_eq!(asked(&started), json!(false));
}

#[test]
fn startup_031_a_stream_that_ended_has_the_area_reconnect_until_the_next_reads_its_stream_opened() {
    let (started, told, _) = told_of_opens(vec![
        Reply::events(&opened_and_ended()),
        Reply::events(&opened_stream()),
    ]);
    started.device.wait_until_shell_waits_for(seconds(1));

    assert_eq!(next_message(&told, "reconnecting"), json!(true));
    assert_eq!(asked(&started), json!(true));
    started.device.pass_the_wait_of(seconds(1));

    assert_eq!(next_message(&told, "reconnecting"), json!(false));
    assert_eq!(asked(&started), json!(false));
    assert_eq!(opens(&started, 2).len(), 2);
}

#[test]
fn startup_031_an_open_that_failed_or_whose_stream_ended_before_its_stream_opened_has_the_area_reconnect()
 {
    for first in [
        refused(503, "realtime.unavailable"),
        refused(409, "realtime.too_many_streams"),
        refused(500, "request.internal_error"),
        Reply::events(&ended()),
    ] {
        let (started, told, _) = told_of_opens(vec![first]);

        started.device.wait_until_shell_waits_for(seconds(1));

        assert_eq!(next_message(&told, "reconnecting"), json!(true));
        assert_eq!(asked(&started), json!(true));
    }
}

#[test]
fn startup_031_the_window_is_told_once_of_a_row_of_opens_that_ended_and_once_of_the_stream_that_read_its_stream_opened()
 {
    let (started, told, frames) = told_of_opens(vec![
        Reply::events(&ended()),
        refused(503, "realtime.unavailable"),
        Reply::events(&opened_and_ended()),
        Reply::events(&opened_stream()),
    ]);
    for wait in [1, 2] {
        started.device.wait_until_shell_waits_for(seconds(wait));
        started.device.pass_the_wait_of(seconds(wait));
    }
    next_message(&frames, "frame");
    // The stream that read its `stream.opened` ended, and the next is open.
    started.device.wait_until_shell_waits_for(seconds(1));
    started.device.pass_the_wait_of(seconds(1));
    next_message(&frames, "frame");

    let messages: Vec<Value> = told.try_iter().collect();

    assert_eq!(
        messages,
        [json!(true), json!(false), json!(true), json!(false)]
    );
    assert_eq!(asked(&started), json!(false));
}

#[test]
fn startup_031_an_open_refused_for_a_step_that_the_account_owes_ends_the_reconnection() {
    for code in [
        "request.email_unverified",
        "request.second_factor_setup_required",
    ] {
        let (started, told, _) =
            told_of_opens(vec![Reply::events(&opened_and_ended()), refused(403, code)]);
        started.device.wait_until_shell_waits_for(seconds(1));
        assert_eq!(next_message(&told, "reconnecting"), json!(true));

        started.device.pass_the_wait_of(seconds(1));

        assert_eq!(next_message(&told, "reconnecting"), json!(false), "{code}");
        assert_eq!(asked(&started), json!(false));
    }
}

#[test]
fn startup_031_a_first_open_refused_for_a_step_that_the_account_owes_tells_the_window_nothing() {
    let (started, told, _) = told_of_opens(vec![refused(403, "request.email_unverified")]);
    opens(&started, 1);
    started.api.reply(CURRENT, Reply::json(200, &session()));

    // A read of the session that owes no step has the area open the stream again (STARTUP-016).
    ask_for_session(&started).expect("the session is read");
    opens(&started, 2);

    assert!(told.try_recv().is_err());
    assert_eq!(asked(&started), json!(false));
}

#[test]
fn startup_031_a_time_with_no_tokens_ends_the_reconnection() {
    let (started, told, _) = told_of_opens(vec![Reply::events(&opened_and_ended())]);
    started.device.wait_until_shell_waits_for(seconds(1));
    assert_eq!(next_message(&told, "reconnecting"), json!(true));

    signed_out(&started);

    assert_eq!(next_message(&told, "reconnecting"), json!(false));
    assert_eq!(asked(&started), json!(false));
}

#[test]
fn startup_031_new_tokens_after_a_time_with_none_end_the_reconnection() {
    let started = signed_out_and_in_during_an_open(refused(503, "realtime.unavailable"));
    let told = started.messages("reconnecting");
    assert_eq!(asked(&started), json!(true));

    started.api.release();

    assert_eq!(next_message(&told, "reconnecting"), json!(false));
    assert_eq!(opens(&started, 3)[2].0.as_deref(), Some("Bearer A2"));
    assert_eq!(asked(&started), json!(false));
}

#[test]
fn startup_031_a_stream_that_ended_as_the_sender_kept_no_tokens_has_the_area_reconnect_nothing() {
    let (started, told, _) = told_of_opens(vec![]);
    opens(&started, 1);

    signed_out(&started);
    wait_until_kept(&started, None);
    signed_in(&started, "A2", "R2");

    assert_eq!(opens(&started, 2)[1].0.as_deref(), Some("Bearer A2"));
    assert!(told.try_recv().is_err());
    assert_eq!(asked(&started), json!(false));
}
