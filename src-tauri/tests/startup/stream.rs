//! `startup`'s stream: its open while the shell keeps a session's tokens, with the answer to a
//! refusal of the access token, its ends, and the waits before it opens again (STARTUP-013,
//! STARTUP-015).

use serde_json::json;
use test_support::{Events, Reply};

use crate::support::telemetry::CAPABILITIES;
use crate::support::{
    FIRST, OPEN, REFRESH, SECOND, SIGN_OUT, STREAM_FIRST_FRAME_WAIT, expired, next_message, opened,
    opens, plain, refused, renew, renewed, seconds, signed_in, started, wait_for, wait_until_kept,
};

/// A stream that has ended once it sent `stream.opened`.
fn opened_and_ended() -> Events {
    let events = Events::new();
    events.frame("stream.opened", None, &opened(false, 25));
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
        .send(json!({ "operation": CAPABILITIES }))
        .expect_err("the stand-in answers no read of the capabilities");
    assert!(started.api.opens().is_empty());

    signed_in(&started, "A1", "R1");

    assert_eq!(opens(&started, 1), [(Some("Bearer A1".to_owned()), None)]);
}

#[test]
fn startup_013_a_stream_opened_again_names_the_last_frames_id() {
    let started = started();
    let first = Events::new();
    first.frame("stream.opened", None, &opened(false, 25));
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
    next_message(&frames, "frame");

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
fn startup_013_once_the_shell_keeps_no_tokens_during_the_wait_to_open_again_the_next_open_names_no_id()
 {
    let started = started();
    let first = Events::new();
    first.frame("stream.opened", None, &opened(false, 25));
    first.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    first.end();
    started.api.replies(
        OPEN,
        vec![Reply::events(&first), Reply::events(&Events::new())],
    );
    started.api.reply(SIGN_OUT, Reply::empty(204));
    signed_in(&started, "A1", "R1");
    started.device.wait_until_shell_waits_for(seconds(1));

    started.send(plain(SIGN_OUT)).expect("the person signs out");
    wait_for("the wait to open the stream again ends", || {
        (started.device.waits_of(seconds(1)) == 0).then_some(())
    });
    signed_in(&started, "A2", "R2");

    assert_eq!(opens(&started, 2)[1], (Some("Bearer A2".to_owned()), None));
}

#[test]
fn startup_013_a_refresh_between_a_frame_and_the_next_open_keeps_the_last_frames_id() {
    let started = started();
    let first = Events::new();
    first.frame("stream.opened", None, &opened(false, 25));
    first.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    first.end();
    started.api.replies(
        OPEN,
        vec![Reply::events(&first), Reply::events(&Events::new())],
    );
    signed_in(&started, "A0", "R0");
    started.device.wait_until_shell_waits_for(seconds(1));

    // A refresh changes the session's tokens, and the shell keeps tokens all the while.
    renew(&started);
    started.device.pass_the_wait_of(seconds(1));

    assert_eq!(
        opens(&started, 2)[1],
        (Some("Bearer A1".to_owned()), Some(FIRST.to_owned()))
    );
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
        first.frame("stream.opened", None, &opened(false, 25));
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
    first.frame("stream.opened", None, &opened(false, 40));
    // Twice the 40 seconds of its beat.
    started.device.wait_until_shell_waits_for(seconds(80));
    // Each frame begins the wait again.
    first.frame("stream.beat", None, &json!({}));
    wait_for("the wait begins again", || {
        (started.device.waits_begun(seconds(80)) == 2).then_some(())
    });

    started.device.wait_until_shell_waits_for(seconds(80));
    started.device.pass_the_wait_of(seconds(80));

    let line = started.wait_for_line("stream.quiet");
    assert_eq!(line["level"], "warn");
    started.device.wait_until_shell_waits_for(seconds(1));
    started.device.pass_the_wait_of(seconds(1));
    assert_eq!(opens(&started, 2).len(), 2);
}

#[test]
fn startup_015_no_frame_for_45_seconds_before_the_stream_opened_ends_the_stream() {
    let started = started();
    started.api.replies(
        OPEN,
        vec![Reply::events(&Events::new()), Reply::events(&Events::new())],
    );
    signed_in(&started, "A1", "R1");
    started
        .device
        .wait_until_shell_waits_for(STREAM_FIRST_FRAME_WAIT);

    started.device.pass_the_wait_of(STREAM_FIRST_FRAME_WAIT);

    let line = started.wait_for_line("stream.quiet");
    assert_eq!(line["level"], "warn");
    // A stream that read no `stream.opened` is the first open in a row that ended so.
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

    events.frame("stream.opened", None, &opened(false, 0));
    wait_for("the wait of 45 seconds begins again", || {
        (started.device.waits_begun(STREAM_FIRST_FRAME_WAIT) == 2).then_some(())
    });
    started.device.pass_the_wait_of(STREAM_FIRST_FRAME_WAIT);

    let line = started.wait_for_line("stream.quiet");
    assert_eq!(line["level"], "warn");
}

#[test]
fn startup_015_a_frame_dropped_with_a_line_begins_the_wait_for_a_frame_again_and_one_dropped_without_one_doesnt()
 {
    let started = started();
    let events = Events::new();
    started.api.replies(
        OPEN,
        vec![Reply::events(&events), Reply::events(&Events::new())],
    );
    signed_in(&started, "A1", "R1");
    events.frame("stream.opened", None, &opened(false, 25));
    started.device.wait_until_shell_waits_for(seconds(50));

    // Frames that the copy doesn't document: one of a listed event that doesn't read, which is
    // dropped with the line `stream.unreadable`, then one with no `data` and one whose event the
    // copy doesn't list, which are dropped without one (STARTUP-014).
    events.raw(b"event: stream.beat\ndata: [true]\n\n");
    events.raw(b"event: stream.beat\n\n");
    events.raw(b"event: something.new\ndata: {\"data\":{},\"trace_id\":null}\n\n");
    events.end();
    started.device.wait_until_shell_waits_for(seconds(1));

    assert_eq!(started.device.waits_begun(seconds(50)), 2);
}

#[test]
fn startup_015_a_change_of_the_tokens_while_the_stream_is_open_begins_no_new_wait_for_a_frame() {
    let started = started();
    let events = Events::new();
    started.api.replies(
        OPEN,
        vec![Reply::events(&events), Reply::events(&Events::new())],
    );
    signed_in(&started, "A1", "R1");
    events.frame("stream.opened", None, &opened(false, 25));
    started.device.wait_until_shell_waits_for(seconds(50));

    // A refresh changes the session's tokens.
    renew(&started);
    started.device.pass_the_wait_of(seconds(50));

    let line = started.wait_for_line("stream.quiet");
    assert_eq!(line["level"], "warn");
    started.device.wait_until_shell_waits_for(seconds(1));
    assert_eq!(started.device.waits_begun(seconds(50)), 1);
}

#[test]
fn startup_015_a_change_of_the_tokens_doesnt_end_the_wait_before_the_stream_opens_again() {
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

    // A refresh changes the session's tokens.
    renew(&started);

    assert_eq!(started.device.waits_of(seconds(1)), 1);
    assert_eq!(started.api.opens().len(), 1);
    started.device.pass_the_wait_of(seconds(1));
    assert_eq!(opens(&started, 2).len(), 2);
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
fn startup_015_a_stream_that_read_its_stream_opened_ends_the_row_of_opens_that_ended_otherwise() {
    let started = started();
    started.api.replies(
        OPEN,
        vec![
            Reply::events(&ended()),
            Reply::events(&ended()),
            Reply::events(&opened_and_ended()),
            Reply::events(&ended()),
            Reply::events(&Events::new()),
        ],
    );
    signed_in(&started, "A1", "R1");

    // Two opens that ended otherwise wait 1 second and then 2, the stream that read its
    // `stream.opened` 1, and the open after it, which ended otherwise, is the first of a row.
    for (open, wait) in [1, 2, 1, 1].into_iter().enumerate() {
        started.device.wait_until_shell_waits_for(seconds(wait));
        assert_eq!(started.api.opens().len(), open + 1, "{open}");
        started.device.pass_the_wait_of(seconds(wait));
    }

    assert_eq!(opens(&started, 5).len(), 5);
}
