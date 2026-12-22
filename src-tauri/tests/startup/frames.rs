//! The sender's reader of the stream's frames, as the window gets them (STARTUP-014).

use std::sync::mpsc::Receiver;

use serde_json::{Value, json};
use test_support::{Events, Reply, TRACE_ID};

use crate::support::{
    FIRST, SECOND, Started, USER, WORKSPACE, lines_so_far, next_message, opened,
    opened_again_after_a_second, signed_in_with_opens,
};

/// The most bytes of a line of a frame, or of its data with a line feed after each of its lines.
const FRAME_BOUND: usize = 1024 * 1024;

/// An app that [`signed_in_with_opens`] gives, whose first open of the stream the stand-in answers
/// with a stream that has sent no frame yet. Gives the app, that stream, and what the window gets
/// of its frames.
fn streaming() -> (Started, Events, Receiver<Value>) {
    let events = Events::new();
    let started = signed_in_with_opens(vec![Reply::events(&events)]);
    let frames = started.messages("frame");
    (started, events, frames)
}

/// Sends `stream.beat` on `events`, fails unless the next frame that `frames` takes is that beat,
/// and gives the lines `stream.unreadable` of the log of `started` by then, as [`lines_so_far`]
/// gives them.
fn unreadable_by_a_beat(
    started: &Started,
    events: &Events,
    frames: &Receiver<Value>,
) -> Vec<Value> {
    events.frame("stream.beat", None, &json!({}));
    assert_eq!(next_message(frames, "frame"), beat());
    lines_so_far(started, "stream.unreadable")
}

/// Has the stream of an app that [`streaming`] gives send a frame `telemetry_consent.updated` of
/// [`FIRST`] whose lines after its `id` are what `lines` gives for [`FRAME_BOUND`], each with its
/// line feed, and then one of [`SECOND`] whose lines are what it gives for one more, and fails
/// unless the window gets the first, and the log has a line `stream.unreadable` by the beat after
/// the second ([`unreadable_by_a_beat`]).
fn the_bound_reads_and_one_past_it_doesnt(lines: impl Fn(usize) -> String) {
    let (started, events, frames) = streaming();

    for (id, length) in [(FIRST, FRAME_BOUND), (SECOND, FRAME_BOUND + 1)] {
        events.raw(
            format!(
                "event: telemetry_consent.updated\nid: {id}\n{}\n",
                lines(length)
            )
            .as_bytes(),
        );
    }

    assert_eq!(next_message(&frames, "frame"), consent_frame(FIRST, true));
    assert_eq!(unreadable_by_a_beat(&started, &events, &frames).len(), 1);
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
    let (_started, events, frames) = streaming();

    events.frame("stream.opened", None, &opened(false, 25));
    events.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    events.frame("stream.beat", None, &json!({}));
    events.frame("stream.closed", None, &json!({ "reason": "shutdown" }));

    assert_eq!(
        next_message(&frames, "frame"),
        json!({
            "event": "stream.opened",
            "data": opened(false, 25),
            "trace_id": TRACE_ID,
        })
    );
    assert_eq!(next_message(&frames, "frame"), consent_frame(FIRST, true));
    assert_eq!(next_message(&frames, "frame"), beat());
    assert_eq!(
        next_message(&frames, "frame"),
        json!({ "event": "stream.closed", "data": { "reason": "shutdown" }, "trace_id": TRACE_ID })
    );
}

#[test]
fn startup_014_a_frame_reads_with_each_end_of_a_line_comments_and_its_data_on_several_lines() {
    let (_started, events, frames) = streaming();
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

    assert_eq!(next_message(&frames, "frame"), consent_frame(FIRST, true));
    assert_eq!(next_message(&frames, "frame"), consent_frame(SECOND, false));
}

#[test]
fn startup_014_a_line_of_an_id_that_holds_a_null_byte_is_passed_over() {
    let (_started, events, frames) = streaming();
    let data = r#"{"data":{"consented":true},"trace_id":null}"#;

    // The HTML standard ignores such a line, so the frame's `id` is the one of its line before.
    events.raw(
        format!("event: telemetry_consent.updated\nid: {FIRST}\nid: {SECOND}\0\ndata: {data}\n\n")
            .as_bytes(),
    );

    assert_eq!(next_message(&frames, "frame"), consent_frame(FIRST, true));
}

#[test]
fn startup_014_a_frame_with_no_data_or_whose_event_the_copy_doesnt_list_is_dropped() {
    let (started, events, frames) = streaming();

    events.raw(b"event: something.new\ndata: {\"data\":{},\"trace_id\":null}\n\n");
    events.raw(b"data: {\"data\":{},\"trace_id\":null}\n\n");
    // A frame of a listed event with no `data`.
    events.raw(format!("event: telemetry_consent.updated\nid: {FIRST}\n\n").as_bytes());

    assert_eq!(unreadable_by_a_beat(&started, &events, &frames).len(), 0);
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
        format!("id: {FIRST}\ndata: {{\"data\":[true],\"trace_id\":null}}\n\n"),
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
        let (started, events, frames) = streaming();

        events.raw(format!("event: telemetry_consent.updated\n{frame}").as_bytes());

        let lines = unreadable_by_a_beat(&started, &events, &frames);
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
fn startup_014_a_frame_whose_value_of_an_enum_is_an_object_that_names_it_is_dropped_with_a_line() {
    let (started, events, frames) = streaming();
    let changed = |role: Value| json!({ "role": role, "user_id": USER, "workspace_id": WORKSPACE });
    let named = json!({ "data": changed(json!({ "admin": null })), "trace_id": null });

    events.raw(format!("event: member.role_changed\nid: {FIRST}\ndata: {named}\n\n").as_bytes());
    events.frame(
        "member.role_changed",
        Some(SECOND),
        &changed(json!("admin")),
    );

    let frame = next_message(&frames, "frame");
    assert_eq!(
        (&frame["id"], &frame["data"]["role"]),
        (&json!(SECOND), &json!("admin"))
    );
    let lines = unreadable_by_a_beat(&started, &events, &frames);
    assert_eq!(lines.len(), 1);
    assert_eq!(lines[0]["frame"], "member.role_changed");
}

#[test]
fn startup_014_a_line_of_the_bound_reads_and_one_past_it_doesnt() {
    // The line `data: ` and the JSON, with a field that the copy doesn't document, which the
    // reader passes over (ARCH-07).
    the_bound_reads_and_one_past_it_doesnt(|length| {
        let start = r#"data: {"data":{"consented":true},"trace_id":null,"more":""#;
        let end = r#""}"#;
        format!(
            "{start}{}{end}\n",
            "x".repeat(length - start.len() - end.len())
        )
    });
}

#[test]
fn startup_014_the_id_of_a_frame_that_is_dropped_is_the_last_that_was_read() {
    let long = "x".repeat(FRAME_BOUND);
    let dropped = [
        // One that doesn't read, one whose event the copy doesn't list, one with no `data`, one
        // with a line past the bound, and one with data past it.
        format!("event: telemetry_consent.updated\nid: {SECOND}\ndata: [true]\n\n"),
        format!(
            "event: something.new\nid: {SECOND}\ndata: {{\"data\":{{}},\"trace_id\":null}}\n\n"
        ),
        format!("event: telemetry_consent.updated\nid: {SECOND}\n\n"),
        format!("event: telemetry_consent.updated\nid: {SECOND}\ndata: {long}\n\n"),
        format!(
            "event: telemetry_consent.updated\nid: {SECOND}\ndata: {}\ndata: {}\n\n",
            &long[..FRAME_BOUND / 2],
            &long[..FRAME_BOUND / 2]
        ),
    ];
    for (case, frame) in dropped.iter().enumerate() {
        let (started, events, frames) = streaming();

        events.frame("stream.opened", None, &opened(false, 25));
        events.frame(
            "telemetry_consent.updated",
            Some(FIRST),
            &json!({ "consented": true }),
        );
        events.raw(frame.as_bytes());
        events.end();
        next_message(&frames, "frame");
        next_message(&frames, "frame");

        let opens = opened_again_after_a_second(&started);
        assert_eq!(opens[1].1.as_deref(), Some(SECOND), "case {case}");
    }
}

#[test]
fn startup_014_data_of_the_bound_reads_and_one_byte_past_it_doesnt() {
    // Two lines of `data`, apart between two of the JSON's tokens, of which the second holds a
    // field that the copy doesn't document, which the reader passes over (ARCH-07).
    the_bound_reads_and_one_past_it_doesnt(|length| {
        let first = r#"data: {"data":{"consented":true},"trace_id":null,"#;
        let start = r#"data: "more":""#;
        let end = r#""}"#;
        // Each line's `data` with its line feed.
        let held = first.len() - 6 + 1 + start.len() - 6 + end.len() + 1;
        format!("{first}\n{start}{}{end}\n", "x".repeat(length - held))
    });
}
