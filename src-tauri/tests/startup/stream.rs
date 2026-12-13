//! `startup`'s stream: its open while the shell keeps a session's tokens, its ends, the waits
//! before it opens again, and the refusals of its open (STARTUP-013, STARTUP-015,
//! STARTUP-016).

use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Events, Reply};

use crate::support::{
    CURRENT, OPEN, REFRESH, SIGN_OUT, STREAM_FIRST_FRAME_WAIT, Started, ask_for_session, expired,
    opens, plain, refused, renewed, session, session_with, signed_in, started, unauthenticated,
    wait_for, wait_until_kept,
};

/// The IDs of frames.
const FIRST: &str = "0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8";
const SECOND: &str = "1c2d3e4f-5061-4b72-9c83-a4b5c6d7e8f9";

/// A length of `seconds`.
const fn seconds(seconds: u64) -> Duration {
    Duration::from_secs(seconds)
}

/// The payload of `stream.opened` of `heartbeat_seconds`.
fn opened(heartbeat_seconds: u64) -> Value {
    json!({ "truncated": false, "heartbeat_seconds": heartbeat_seconds })
}

/// A stream that has ended once it sent `stream.opened`.
fn opened_and_ended() -> Events {
    let events = Events::new();
    events.frame("stream.opened", None, &opened(25));
    events.end();
    events
}

/// A stream that ended with no frame.
fn ended() -> Events {
    let events = Events::new();
    events.end();
    events
}

#[test]
fn startup_013_the_stream_opens_with_the_access_token_once_the_shell_keeps_tokens() {
    let started = started();
    started.api.reply(OPEN, Reply::events(&Events::new()));
    started
        .send(json!({ "operation": "GET /v1/capabilities" }))
        .expect_err("the stand-in answers no read of the capabilities");
    assert!(started.api.opens().is_empty());

    signed_in(&started, "A1", "R1");

    assert_eq!(opens(&started, 1), [(Some("Bearer A1".to_owned()), None)]);
}

#[test]
fn startup_013_a_stream_opened_again_names_the_last_frames_id() {
    let started = started();
    let first = Events::new();
    first.frame("stream.opened", None, &opened(25));
    first.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    first.frame(
        "telemetry_consent.updated",
        Some(SECOND),
        &json!({ "consented": true }),
    );
    // An `id` that is no UUID of the copy's form changes nothing of the last.
    first.raw(b"event: stream.beat\nid: not-a-uuid\ndata: {\"data\":{},\"trace_id\":null}\n\n");
    first.end();
    started.api.replies(
        OPEN,
        vec![Reply::events(&first), Reply::events(&Events::new())],
    );
    signed_in(&started, "A1", "R1");

    started.device.wait_until_shell_waits_for(seconds(1));
    started.device.pass_the_wait_of(seconds(1));

    let opens = opens(&started, 2);
    assert_eq!(opens[0].1, None);
    assert_eq!(opens[1].1.as_deref(), Some(SECOND));
}

#[test]
fn startup_013_once_the_shell_keeps_no_tokens_the_stream_closes_and_the_next_names_no_id() {
    let started = started();
    let first = Events::new();
    started.api.replies(
        OPEN,
        vec![Reply::events(&first), Reply::events(&Events::new())],
    );
    started.api.reply(SIGN_OUT, Reply::empty(204));
    let frames = started.messages("frame");
    signed_in(&started, "A1", "R1");
    first.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    wait_for("the frame reaches the window", || frames.try_recv().ok());

    started.send(plain(SIGN_OUT)).expect("the person signs out");
    wait_until_kept(&started, None);
    first.frame(
        "telemetry_consent.updated",
        Some(SECOND),
        &json!({ "consented": true }),
    );
    signed_in(&started, "A2", "R2");

    // The second open came while the first stream was still open on the stand-in's side, which the
    // area holds one of at a time.
    let opens = opens(&started, 2);
    assert_eq!(opens[1], (Some("Bearer A2".to_owned()), None));
    assert!(frames.try_recv().is_err());
}

#[test]
fn startup_013_an_open_refused_as_expired_is_sent_again_after_the_refresh() {
    let started = started();
    started
        .api
        .replies(OPEN, vec![expired(), Reply::events(&Events::new())]);
    started.api.reply(REFRESH, renewed("A2", "R2"));

    signed_in(&started, "A1", "R1");

    let opens = opens(&started, 2);
    assert_eq!(opens[0].0.as_deref(), Some("Bearer A1"));
    assert_eq!(opens[1].0.as_deref(), Some("Bearer A2"));
}

#[test]
fn startup_015_a_stream_that_read_its_stream_opened_is_opened_again_after_one_second() {
    let started = started();
    started.api.replies(
        OPEN,
        vec![
            Reply::events(&opened_and_ended()),
            Reply::events(&Events::new()),
        ],
    );
    signed_in(&started, "A1", "R1");

    started.device.wait_until_shell_waits_for(seconds(1));
    assert_eq!(started.api.opens().len(), 1);
    started.device.pass_the_wait_of(seconds(1));

    assert_eq!(opens(&started, 2).len(), 2);
}

#[test]
fn startup_015_a_stream_that_the_api_closed_with_any_reason_is_opened_again_after_one_second() {
    for reason in ["shutdown", "access_changed"] {
        let started = started();
        let first = Events::new();
        first.frame("stream.opened", None, &opened(25));
        first.frame("stream.closed", None, &json!({ "reason": reason }));
        first.end();
        started.api.replies(
            OPEN,
            vec![Reply::events(&first), Reply::events(&Events::new())],
        );
        signed_in(&started, "A1", "R1");

        started.device.wait_until_shell_waits_for(seconds(1));
        started.device.pass_the_wait_of(seconds(1));

        assert_eq!(opens(&started, 2).len(), 2, "{reason}");
    }
}

#[test]
fn startup_015_no_frame_for_twice_the_heartbeat_ends_the_stream() {
    let started = started();
    let first = Events::new();
    started.api.replies(
        OPEN,
        vec![Reply::events(&first), Reply::events(&Events::new())],
    );
    signed_in(&started, "A1", "R1");
    // Before its `stream.opened`, the stream waits 45 seconds for a frame.
    started
        .device
        .wait_until_shell_waits_for(STREAM_FIRST_FRAME_WAIT);
    first.frame("stream.opened", None, &opened(25));
    started.device.wait_until_shell_waits_for(seconds(50));
    // Each frame begins the wait again.
    first.frame("stream.beat", None, &json!({}));
    wait_for("the wait begins again", || {
        (started.device.waits_begun(seconds(50)) == 2).then_some(())
    });

    started.device.wait_until_shell_waits_for(seconds(50));
    started.device.pass_the_wait_of(seconds(50));

    let line = started.wait_for_line("stream.quiet");
    assert_eq!(line["level"], "warn");
    started.device.wait_until_shell_waits_for(seconds(1));
    started.device.pass_the_wait_of(seconds(1));
    assert_eq!(opens(&started, 2).len(), 2);
}

#[test]
fn startup_015_a_heartbeat_of_0_waits_45_seconds_for_a_frame() {
    let started = started();
    let events = Events::new();
    started.api.reply(OPEN, Reply::events(&events));
    signed_in(&started, "A1", "R1");
    started
        .device
        .wait_until_shell_waits_for(STREAM_FIRST_FRAME_WAIT);

    events.frame("stream.opened", None, &opened(0));

    wait_for("the wait of 45 seconds begins again", || {
        (started.device.waits_begun(STREAM_FIRST_FRAME_WAIT) == 2).then_some(())
    });
}

#[test]
fn startup_015_opens_that_end_otherwise_wait_twice_as_long_each_time_up_to_64_seconds() {
    let started = started();
    let mut replies: Vec<Reply> = (0..4).map(|_| Reply::events(&ended())).collect();
    replies.extend((0..4).map(|_| refused(500, "request.internal_error")));
    replies.push(Reply::events(&Events::new()));
    started.api.replies(OPEN, replies);
    signed_in(&started, "A1", "R1");

    for (open, wait) in [1, 2, 4, 8, 16, 32, 64, 64].into_iter().enumerate() {
        started.device.wait_until_shell_waits_for(seconds(wait));
        assert_eq!(started.api.opens().len(), open + 1, "{wait}");
        started.device.pass_the_wait_of(seconds(wait));
    }

    assert_eq!(opens(&started, 9).len(), 9);
}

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
    wait_for("the window is told that the account owes a step", || {
        owed.try_recv().ok()
    });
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
    let told = || {
        wait_for("the window is told that the account owes a step", || {
            owed.try_recv().ok()
        });
    };
    signed_in(&started, "A1", "R1");
    told();

    // The first read that owes no step opens the stream at once.
    ask_for_session(&started).expect("the session is read");
    told();
    assert_eq!(opens(&started, 2).len(), 2);
    assert_eq!(started.device.waits_begun(seconds(1)), 0);

    // The second waits a second, and the third two.
    ask_for_session(&started).expect("the session is read");
    started.device.wait_until_shell_waits_for(seconds(1));
    assert_eq!(started.api.opens().len(), 2);
    started.device.pass_the_wait_of(seconds(1));
    told();
    assert_eq!(opens(&started, 3).len(), 3);
    ask_for_session(&started).expect("the session is read");
    started.device.wait_until_shell_waits_for(seconds(2));
    started.device.pass_the_wait_of(seconds(2));

    assert_eq!(opens(&started, 4).len(), 4);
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
