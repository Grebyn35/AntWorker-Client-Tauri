//! The sender's reader of the stream's frames, as the window gets them (STARTUP-014).

use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Events, Reply, TRACE_ID};

use crate::support::{FIRST, OPEN, SECOND, Started, send_line, signed_in, started, wait_for};

/// The most bytes of a line of a frame, or of its data with a line feed after each of its lines.
const FRAME_BOUND: usize = 1024 * 1024;

/// An app signed in, whose stream the stand-in answers with `events`, and what the window gets of
/// its frames.
fn streaming(events: &Events) -> (Started, std::sync::mpsc::Receiver<Value>) {
    let started = started();
    started.api.reply(OPEN, Reply::events(events));
    let frames = started.messages("frame");
    signed_in(&started, "A1", "R1");
    assert_eq!(started.api.wait_for_opens(1).len(), 1);
    (started, frames)
}

/// The next frame that the window gets.
fn next_frame(frames: &std::sync::mpsc::Receiver<Value>) -> Value {
    wait_for("a frame reaches the window", || frames.try_recv().ok())
}

/// The lines `stream.unreadable` of the log, once a line that the test gives after them is
/// written.
fn unreadable(started: &Started) -> Vec<Value> {
    send_line(started, "after.frames");
    started.wait_for_line("after.frames");
    started
        .log_lines()
        .into_iter()
        .filter(|line| line["event"] == "stream.unreadable")
        .collect()
}

/// `telemetry_consent.updated` of `id` and `consented`, as the window gets it.
fn consent_frame(id: &str, consented: bool) -> Value {
    json!({
        "event": "telemetry_consent.updated",
        "id": id,
        "data": { "consented": consented },
        "trace_id": null,
    })
}

/// `stream.beat`, as the window gets it, with the trace ID of an open that carried no
/// `traceparent`, [`TRACE_ID`].
fn beat() -> Value {
    json!({ "event": "stream.beat", "data": {}, "trace_id": TRACE_ID })
}

#[test]
fn startup_014_each_frame_goes_to_the_window_as_its_type_in_the_order_that_they_came() {
    let events = Events::new();
    let (_started, frames) = streaming(&events);

    events.frame(
        "stream.opened",
        None,
        &json!({ "truncated": false, "heartbeat_seconds": 25 }),
    );
    events.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    events.frame("stream.beat", None, &json!({}));
    events.frame("stream.closed", None, &json!({ "reason": "shutdown" }));

    assert_eq!(
        next_frame(&frames),
        json!({
            "event": "stream.opened",
            "data": { "truncated": false, "heartbeat_seconds": 25 },
            "trace_id": TRACE_ID,
        })
    );
    assert_eq!(next_frame(&frames), consent_frame(FIRST, true));
    assert_eq!(next_frame(&frames), beat());
    assert_eq!(
        next_frame(&frames),
        json!({ "event": "stream.closed", "data": { "reason": "shutdown" }, "trace_id": TRACE_ID })
    );
}

#[test]
fn startup_014_a_frame_reads_with_each_end_of_a_line_comments_and_its_data_on_several_lines() {
    let events = Events::new();
    let (_started, frames) = streaming(&events);
    let data = r#"{"data":{"consented":true},"trace_id":null}"#;

    // A byte-order mark before the first line, a comment, a field that the reader passes over, and
    // carriage returns.
    events.raw(format!("\u{feff}event: telemetry_consent.updated\r: hello\rretry: 10\rid: {FIRST}\rdata: {data}\r\r").as_bytes());
    // Carriage returns and line feeds, a value with no space after its colon, and the data's JSON
    // on two lines.
    events.raw(
        format!("event:telemetry_consent.updated\r\nid:{SECOND}\r\ndata: {{\"data\":{{\"consented\":false}},\r\ndata: \"trace_id\":null}}\r\n\r\n")
            .as_bytes(),
    );

    assert_eq!(next_frame(&frames), consent_frame(FIRST, true));
    assert_eq!(next_frame(&frames), consent_frame(SECOND, false));
}

#[test]
fn startup_014_a_frame_with_no_data_or_whose_event_the_copy_doesnt_list_is_dropped() {
    let events = Events::new();
    let (started, frames) = streaming(&events);

    events.raw(b"event: something.new\ndata: {\"data\":{},\"trace_id\":null}\n\n");
    events.raw(b"data: {\"data\":{},\"trace_id\":null}\n\n");
    // A frame of a listed event with no `data`.
    events.raw(format!("event: telemetry_consent.updated\nid: {FIRST}\n\n").as_bytes());
    events.frame("stream.beat", None, &json!({}));

    assert_eq!(next_frame(&frames), beat());
    assert_eq!(unreadable(&started).len(), 0);
}

#[test]
fn startup_014_a_frame_of_a_listed_event_that_doesnt_read_is_dropped_with_a_line() {
    let long = "x".repeat(FRAME_BOUND);
    let unread = [
        format!(
            "id: {FIRST}\ndata: {{\"data\":{{\"consented\":true}},\"data\":{{\"consented\":false}},\"trace_id\":null}}\n\n"
        ),
        format!(
            "id: {FIRST}\ndata: {{\"data\":{{\"consented\":true,\"consented\":false}},\"trace_id\":null}}\n\n"
        ),
        format!("id: {FIRST}\ndata: {{\"data\":{{\"consented\":\"yes\"}},\"trace_id\":null}}\n\n"),
        format!("id: {FIRST}\ndata: {{\"data\":{{\"consented\":true}}}}\n\n"),
        format!("id: {FIRST}\ndata: {{\"data\":{{\"consented\":tr\n\n"),
        format!("id: {FIRST}\ndata: [true]\n\n"),
        "data: {\"data\":{\"consented\":true},\"trace_id\":null}\n\n".to_owned(),
        format!("id: {FIRST}\ndata: {long}\n\n"),
        format!(
            "id: {FIRST}\ndata: {}\ndata: {}\n\n",
            &long[..FRAME_BOUND / 2],
            &long[..FRAME_BOUND / 2]
        ),
    ];
    for frame in unread {
        let events = Events::new();
        let (started, frames) = streaming(&events);

        events.raw(format!("event: telemetry_consent.updated\n{frame}").as_bytes());
        events.frame("stream.beat", None, &json!({}));

        assert_eq!(next_frame(&frames), beat());
        let lines = unreadable(&started);
        let events: Vec<Value> = started
            .log_lines()
            .iter()
            .map(|line| line["event"].clone())
            .collect();
        assert_eq!(
            lines.len(),
            1,
            "{} {events:?}",
            &frame[..frame.len().min(80)]
        );
        assert_eq!(lines[0]["level"], "error");
        assert_eq!(lines[0]["frame"], "telemetry_consent.updated");
    }
}

#[test]
fn startup_014_a_line_of_the_bound_reads_and_one_past_it_doesnt() {
    // The line `data: ` and the JSON, with a field that the copy doesn't document, which the
    // reader passes over (ARCH-07).
    let line = |length: usize| {
        let start = r#"data: {"data":{"consented":true},"trace_id":null,"more":""#;
        let end = r#""}"#;
        format!(
            "{start}{}{end}",
            "x".repeat(length - start.len() - end.len())
        )
    };
    let events = Events::new();
    let (started, frames) = streaming(&events);

    events.raw(
        format!(
            "event: telemetry_consent.updated\nid: {FIRST}\n{}\n\n",
            line(FRAME_BOUND)
        )
        .as_bytes(),
    );
    events.raw(
        format!(
            "event: telemetry_consent.updated\nid: {SECOND}\n{}\n\n",
            line(FRAME_BOUND + 1)
        )
        .as_bytes(),
    );
    events.frame("stream.beat", None, &json!({}));

    assert_eq!(next_frame(&frames), consent_frame(FIRST, true));
    assert_eq!(next_frame(&frames), beat());
    assert_eq!(unreadable(&started).len(), 1);
}

#[test]
fn startup_014_the_id_of_a_frame_that_is_dropped_is_the_last_that_was_read() {
    let dropped = [
        // One that doesn't read, one whose event the copy doesn't list, and one with no `data`.
        format!("event: telemetry_consent.updated\nid: {SECOND}\ndata: [true]\n\n"),
        format!(
            "event: something.new\nid: {SECOND}\ndata: {{\"data\":{{}},\"trace_id\":null}}\n\n"
        ),
        format!("event: telemetry_consent.updated\nid: {SECOND}\n\n"),
    ];
    for frame in dropped {
        let events = Events::new();
        let (started, frames) = streaming(&events);
        started.api.reply(OPEN, Reply::events(&Events::new()));

        events.frame(
            "stream.opened",
            None,
            &json!({ "truncated": false, "heartbeat_seconds": 25 }),
        );
        events.frame(
            "telemetry_consent.updated",
            Some(FIRST),
            &json!({ "consented": true }),
        );
        events.raw(frame.as_bytes());
        events.end();
        next_frame(&frames);
        next_frame(&frames);
        started
            .device
            .wait_until_shell_waits_for(Duration::from_secs(1));
        started.device.pass_the_wait_of(Duration::from_secs(1));

        let opens = started.api.wait_for_opens(2);
        assert_eq!(opens[1].header("last-event-id"), Some(SECOND), "{frame}");
    }
}

#[test]
fn startup_014_data_of_the_bound_reads_and_one_byte_past_it_doesnt() {
    // Two lines of `data`, apart between two of the JSON's tokens, of which the second holds a
    // field that the copy doesn't document, which the reader passes over (ARCH-07).
    let lines = |length: usize| {
        let first = r#"data: {"data":{"consented":true},"trace_id":null,"#;
        let start = r#"data: "more":""#;
        let end = r#""}"#;
        // Each line's `data` with its line feed.
        let held = first.len() - 6 + 1 + start.len() - 6 + end.len() + 1;
        format!("{first}\n{start}{}{end}\n", "x".repeat(length - held))
    };
    let events = Events::new();
    let (started, frames) = streaming(&events);

    events.raw(
        format!(
            "event: telemetry_consent.updated\nid: {FIRST}\n{}\n",
            lines(FRAME_BOUND)
        )
        .as_bytes(),
    );
    events.raw(
        format!(
            "event: telemetry_consent.updated\nid: {SECOND}\n{}\n",
            lines(FRAME_BOUND + 1)
        )
        .as_bytes(),
    );
    events.frame("stream.beat", None, &json!({}));

    assert_eq!(next_frame(&frames), consent_frame(FIRST, true));
    assert_eq!(next_frame(&frames), beat());
    assert_eq!(unreadable(&started).len(), 1);
}
