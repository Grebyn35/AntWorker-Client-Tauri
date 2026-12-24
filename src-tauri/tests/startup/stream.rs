//! `startup`'s stream: its open while the shell keeps a session's tokens, with the answer to a
//! refusal of the access token, its ends, and the waits before it opens again (STARTUP-013,
//! STARTUP-015).

use serde_json::{Value, json};
use test_support::{Events, Reply};

use crate::support::telemetry::{read_capabilities, wait_for_the_open};
use crate::support::{
    FIRST, REFRESH, SECOND, STREAM_FIRST_FRAME_WAIT, Started, ended, expired, lines_so_far, opened,
    opened_again_after_a_second, opened_and_ended, opened_stream, opens, refreshed_by, refused,
    renew, renewed, seconds, send_a_frame, signed_in, signed_in_streaming, signed_in_with_opens,
    signed_out, signed_out_and_in, signed_out_and_in_during_an_open, signed_out_of_the_store,
    started_with_opens, streaming, told_of_the_consent, wait_for, waiting_to_open_again,
};

/// An app that [`signed_in_streaming`] gives, whose stream has sent `stream.opened`, with a
/// heartbeat of 25 seconds, once the shell waits 50 seconds, twice the heartbeat, for its next
/// frame (STARTUP-015). Gives the app and its stream.
fn beating() -> (Started, Events) {
    let (started, events) = signed_in_streaming();
    events.frame("stream.opened", None, &opened(false, 25));
    started.device.wait_until_shell_waits_for(seconds(50));
    (started, events)
}

/// An app that [`signed_in_streaming`] gives, and its stream, once the shell waits 45 seconds for
/// the stream's `stream.opened` (STARTUP-015).
fn waiting_for_the_first_frame() -> (Started, Events) {
    let (started, events) = signed_in_streaming();
    wait_for_the_open(&started);
    (started, events)
}

/// Waits, for each of `waits` in turn, until the shell of `started` is in a wait of that many
/// seconds, fails unless the stand-in has taken by then one open of the stream for each of `waits`
/// up to that one, that one included, and passes the wait.
fn opened_after_each_wait(started: &Started, waits: &[u64]) {
    for (open, wait) in waits.iter().enumerate() {
        started.device.wait_until_shell_waits_for(seconds(*wait));
        assert_eq!(
            started.api.opens().len(),
            open + 1,
            "the wait {open}, of {wait}"
        );
        started.device.pass_the_wait_of(seconds(*wait));
    }
}

/// Waits until the log of `started` holds a line `stream.quiet`, reads that the first is at `warn`,
/// and waits until the area has closed `stream`, which the test never ended.
fn went_quiet(started: &Started, stream: &Events) {
    let line = started.wait_for_line("stream.quiet");
    assert_eq!(line["level"], "warn");
    stream.wait_until_the_client_closes();
}

#[test]
fn startup_013_the_stream_opens_with_the_access_token_once_the_shell_keeps_tokens() {
    let started = started_with_opens(Vec::new());
    // The first request reads what the store of secrets holds (SHELL-030): no session's tokens.
    read_capabilities(&started, Some(false), &Value::Null);
    assert!(started.api.opens().is_empty());

    signed_in(&started, "A1", "R1");

    assert_eq!(opens(&started, 1), [(Some("Bearer A1".to_owned()), None)]);
}

#[test]
fn startup_013_a_stream_opened_again_names_the_last_frames_id() {
    let first = told_of_the_consent();
    first.frame(
        "telemetry_consent.updated",
        Some(SECOND),
        &json!({ "consented": true }),
    );
    // An `id` that is no UUID of the copy's form changes nothing of the last.
    first.raw(b"event: stream.beat\nid: not-a-uuid\ndata: {\"data\":{},\"trace_id\":null}\n\n");
    let started = waiting_to_open_again(&first, Vec::new());

    let opens = opened_again_after_a_second(&started);

    assert_eq!(opens[0].1, None);
    assert_eq!(opens[1].1.as_deref(), Some(SECOND));
}

#[test]
fn startup_013_an_open_names_the_last_frames_id_of_the_streams_before_it_through_an_open_that_failed()
 {
    let another = opened_stream();
    another.frame(
        "telemetry_consent.updated",
        Some(SECOND),
        &json!({ "consented": true }),
    );
    another.end();
    let failed = refused(503, "realtime.unavailable");
    for (second, reply, last) in [
        ("no `id`", Reply::events(&opened_and_ended()), FIRST),
        ("a failure", failed, FIRST),
        ("another `id`", Reply::events(&another), SECOND),
    ] {
        let started = waiting_to_open_again(&told_of_the_consent(), vec![reply]);

        opened_after_each_wait(&started, &[1, 1]);

        let ids: Vec<_> = opens(&started, 3).into_iter().map(|open| open.1).collect();
        let named = [None, Some(FIRST.to_owned()), Some(last.to_owned())];
        assert_eq!(ids, named, "the second open got {second}");
    }
}

#[test]
fn startup_013_once_the_shell_keeps_no_tokens_the_stream_closes_and_the_next_names_no_id() {
    let (started, first, frames) = streaming();
    let consented = json!({ "consented": true });
    send_a_frame(
        &first,
        &frames,
        "telemetry_consent.updated",
        Some(FIRST),
        &consented,
    );

    signed_out_of_the_store(&started);
    first.frame("telemetry_consent.updated", Some(SECOND), &consented);
    signed_in(&started, "A2", "R2");

    let opens = opens(&started, 2);
    assert_eq!(opens[1], (Some("Bearer A2".to_owned()), None));
    assert!(frames.try_recv().is_err());
    // The test never ended the first stream, so its connection ends as the area closes it.
    first.wait_until_the_client_closes();
}

#[test]
fn startup_013_once_the_shell_keeps_no_tokens_during_the_wait_to_open_again_the_next_open_names_no_id()
 {
    let started = waiting_to_open_again(&told_of_the_consent(), Vec::new());

    signed_out(&started);
    wait_for("the wait to open the stream again ends", || {
        (started.device.waits_of(seconds(1)) == 0).then_some(())
    });
    signed_in(&started, "A2", "R2");

    assert_eq!(opens(&started, 2)[1], (Some("Bearer A2".to_owned()), None));
}

#[test]
fn startup_013_a_sign_out_and_new_tokens_during_an_open_have_its_stream_closed_unread_and_the_next_open_name_no_id()
 {
    let second = opened_stream();
    second.frame(
        "telemetry_consent.updated",
        Some(SECOND),
        &json!({ "consented": true }),
    );
    let started = signed_out_and_in_during_an_open(Reply::events(&second));
    let frames = started.messages("frame");

    started.api.release();

    assert_eq!(opens(&started, 3)[2], (Some("Bearer A2".to_owned()), None));
    assert!(
        frames.try_recv().is_err(),
        "no frame of the stream of the open before came"
    );
    assert_eq!(
        started.device.waits_begun(seconds(1)),
        1,
        "the next open came with no wait"
    );
    // The test never ended the second stream, so its connection ends as the area closes it.
    second.wait_until_the_client_closes();
}

#[test]
fn startup_013_a_refresh_between_a_frame_and_the_next_open_keeps_the_last_frames_id() {
    let started = waiting_to_open_again(&told_of_the_consent(), Vec::new());

    // A refresh changes the session's tokens, and the shell keeps tokens all the while.
    refreshed_by(&started, renewed("A2", "R2")).expect("the request is answered after the refresh");
    let opens = opened_again_after_a_second(&started);

    assert_eq!(
        opens[1],
        (Some("Bearer A2".to_owned()), Some(FIRST.to_owned()))
    );
}

#[test]
fn startup_013_an_open_refused_as_expired_is_sent_again_after_the_refresh() {
    // The stand-in holds its refusal of the first open until the test has given it the refresh's
    // answer.
    let started = signed_in_with_opens(vec![expired().held()]);
    started.api.reply(REFRESH, renewed("A2", "R2"));

    started.api.release();

    let opens = opens(&started, 2);
    assert_eq!(opens[0].0.as_deref(), Some("Bearer A1"));
    assert_eq!(opens[1].0.as_deref(), Some("Bearer A2"));
}

#[test]
fn startup_015_a_stream_whose_connection_ends_after_its_stream_opened_is_opened_again_after_one_second_and_the_log_gets_no_stream_quiet()
 {
    let started = waiting_to_open_again(&opened_stream(), Vec::new());
    assert_eq!(started.api.opens().len(), 1);

    let opens = opened_again_after_a_second(&started);

    assert_eq!(opens.len(), 2);
    assert_eq!(lines_so_far(&started, "stream.quiet").len(), 0);
}

#[test]
fn startup_015_a_stream_that_the_api_closed_with_any_reason_is_opened_again_after_one_second() {
    for reason in ["shutdown", "access_changed"] {
        let first = opened_stream();
        first.frame("stream.closed", None, &json!({ "reason": reason }));
        let started = waiting_to_open_again(&first, Vec::new());

        let opens = opened_again_after_a_second(&started);

        assert_eq!(opens.len(), 2, "{reason}");
    }
}

#[test]
fn startup_015_no_frame_for_twice_the_heartbeat_ends_the_stream() {
    let (started, first) = waiting_for_the_first_frame();
    first.frame("stream.opened", None, &opened(false, 40));
    // Twice the 40 seconds of its beat.
    started.device.wait_until_shell_waits_for(seconds(80));
    // Each frame begins the wait again.
    for begun in [2, 3] {
        first.frame("stream.beat", None, &json!({}));
        wait_for("the wait begins again", || {
            (started.device.waits_begun(seconds(80)) == begun).then_some(())
        });
    }

    started.device.pass_the_next_wait_of(seconds(80));

    went_quiet(&started, &first);
    assert_eq!(opened_again_after_a_second(&started).len(), 2);
}

#[test]
fn startup_015_no_frame_for_45_seconds_before_the_stream_opened_ends_the_stream() {
    let (started, first) = waiting_for_the_first_frame();

    started.device.pass_the_wait_of(STREAM_FIRST_FRAME_WAIT);

    went_quiet(&started, &first);
    // A stream that read no `stream.opened` is the first open in a row that ended so.
    assert_eq!(opened_again_after_a_second(&started).len(), 2);
}

#[test]
fn startup_015_a_stream_after_one_with_a_heartbeat_waits_45_seconds_before_its_own_stream_opened() {
    let second = Events::new();
    let started = waiting_to_open_again(&opened_stream(), vec![Reply::events(&second)]);
    assert_eq!(opened_again_after_a_second(&started).len(), 2);

    started
        .device
        .pass_the_next_wait_of(STREAM_FIRST_FRAME_WAIT);

    went_quiet(&started, &second);
}

#[test]
fn startup_015_a_heartbeat_of_0_waits_45_seconds_for_a_frame() {
    let (started, events) = waiting_for_the_first_frame();

    events.frame("stream.opened", None, &opened(false, 0));
    wait_for("the wait of 45 seconds begins again", || {
        (started.device.waits_begun(STREAM_FIRST_FRAME_WAIT) == 2).then_some(())
    });
    started.device.pass_the_wait_of(STREAM_FIRST_FRAME_WAIT);

    went_quiet(&started, &events);
}

#[test]
fn startup_015_a_frame_dropped_with_a_line_begins_the_wait_for_a_frame_again_and_one_dropped_without_one_doesnt()
 {
    let (started, events) = beating();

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
    let (started, events) = beating();

    // A refresh changes the session's tokens.
    renew(&started);
    started.device.pass_the_wait_of(seconds(50));

    went_quiet(&started, &events);
    started.device.wait_until_shell_waits_for(seconds(1));
    assert_eq!(started.device.waits_begun(seconds(50)), 1);
}

#[test]
fn startup_015_a_change_of_the_tokens_doesnt_end_the_wait_before_the_stream_opens_again() {
    let started = waiting_to_open_again(&opened_stream(), Vec::new());

    // A refresh changes the session's tokens.
    renew(&started);

    assert_eq!(started.device.waits_of(seconds(1)), 1);
    assert_eq!(started.api.opens().len(), 1);
    assert_eq!(opened_again_after_a_second(&started).len(), 2);
}

#[test]
fn startup_015_opens_that_end_otherwise_wait_twice_as_long_each_time_up_to_64_seconds() {
    let mut replies: Vec<Reply> = (0..4).map(|_| Reply::events(&ended())).collect();
    replies.extend((0..4).map(|_| refused(500, "request.internal_error")));
    let started = signed_in_with_opens(replies);

    opened_after_each_wait(&started, &[1, 2, 4, 8, 16, 32, 64, 64]);

    assert_eq!(opens(&started, 9).len(), 9);
}

#[test]
fn startup_015_a_time_with_no_tokens_ends_the_row_of_opens_that_ended_otherwise() {
    let started = signed_in_with_opens(vec![
        Reply::events(&ended()),
        Reply::events(&ended()),
        Reply::events(&Events::new()),
        Reply::events(&ended()),
    ]);
    // Two opens that ended otherwise wait 1 second and then 2, and the third stream stays open.
    opened_after_each_wait(&started, &[1, 2]);
    opens(&started, 3);

    signed_out_and_in(&started, "A2", "R2");

    // The open with the new tokens ended otherwise, and is the first of a row.
    started.device.wait_until_shell_waits_for(seconds(1));
    assert_eq!(started.api.opens().len(), 4);
    assert_eq!(started.device.waits_begun(seconds(1)), 2);
}

#[test]
fn startup_015_a_stream_that_read_its_stream_opened_ends_the_row_of_opens_that_ended_otherwise() {
    let started = signed_in_with_opens(vec![
        Reply::events(&ended()),
        Reply::events(&ended()),
        Reply::events(&opened_and_ended()),
        Reply::events(&ended()),
    ]);

    // Two opens that ended otherwise wait 1 second and then 2, the stream that read its
    // `stream.opened` 1, and the open after it, which ended otherwise, is the first of a row.
    opened_after_each_wait(&started, &[1, 2, 1, 1]);

    assert_eq!(opens(&started, 5).len(), 5);
}
