//! What the shell tests of the stream share: its operation, the IDs of two frames, the payload of
//! its `stream.opened`, two streams that have sent frames, and two that have ended, an app whose
//! stream sends what the test sends, also with what the window gets of its frames, an app whose
//! opens of it the stand-in answers with the test's replies, before and after its sign-in, one that
//! waits to open it again, one that signed out and in again while the stand-in held an open, a
//! frame that the window got, and the opens of it that the stand-in took, also once the shell's
//! wait of a second before it opens the stream again has passed.

use std::sync::mpsc::Receiver;

use serde_json::{Value, json};
pub use test_support::OPEN;
use test_support::{Events, Reply};

use super::{
    Started, next_message, seconds, signed_in, signed_out_and_in, started, started_with_a_session,
};

/// The ID of a frame.
pub const FIRST: &str = "0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8";

/// The ID of a frame other than [`FIRST`].
pub const SECOND: &str = "1c2d3e4f-5061-4b72-9c83-a4b5c6d7e8f9";

/// The payload of `stream.opened`, whose replay was cut short where `truncated` holds, and whose
/// stream beats every `heartbeat_seconds`.
pub fn opened(truncated: bool, heartbeat_seconds: u64) -> Value {
    json!({ "truncated": truncated, "heartbeat_seconds": heartbeat_seconds })
}

/// A stream that has sent `stream.opened`, with a heartbeat of 25 seconds.
pub fn opened_stream() -> Events {
    let events = Events::new();
    events.frame("stream.opened", None, &opened(false, 25));
    events
}

/// A stream that has sent `stream.opened`, then the frame `telemetry_consent.updated` whose ID is
/// [`FIRST`].
pub fn told_of_the_consent() -> Events {
    let events = opened_stream();
    events.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    events
}

/// An app that [`signed_in_with_opens`] gives, whose first stream sent what [`told_of_the_consent`]
/// gives and ended, and whose second open, which names [`FIRST`], the stand-in holds, with `second`
/// as its answer, once the shell signed out, and then in again with the tokens `A2` and `R2`,
/// while the stand-in held it.
///
/// # Panics
///
/// Panics where the second open names no [`FIRST`], and as [`opens`] does.
pub fn signed_out_and_in_during_an_open(second: Reply) -> Started {
    let started = waiting_to_open_again(&told_of_the_consent(), vec![second.held()]);
    assert_eq!(
        opened_again_after_a_second(&started)[1],
        (Some("Bearer A1".to_owned()), Some(FIRST.to_owned()))
    );

    signed_out_and_in(&started, "A2", "R2");
    started
}

/// Ends `first`, and gives an app that [`signed_in_with_opens`] gives, whose first open of the
/// stream the stand-in answers with `first`, and the opens after it with `next`, as
/// [`started_with_opens`] says, once its shell is in a wait of a second, as before it opens the
/// stream again (STARTUP-015).
pub fn waiting_to_open_again(first: &Events, next: Vec<Reply>) -> Started {
    first.end();
    let mut opens = vec![Reply::events(first)];
    opens.extend(next);
    let started = signed_in_with_opens(opens);
    started.device.wait_until_shell_waits_for(seconds(1));
    started
}

/// Has the stand-in's stream, which sends `events`, send the frame `event`, of the ID `id` where it
/// has one and of the payload `data`, and waits until the window, which gets the frames in
/// `frames`, has got it.
pub fn send_a_frame(
    events: &Events,
    frames: &Receiver<Value>,
    event: &str,
    id: Option<&str>,
    data: &Value,
) {
    events.frame(event, id, data);
    next_message(frames, "frame");
}

/// An app that has started, whose store of secrets holds the session's tokens `A0` and `R0`, and
/// whose stream the stand-in answers with `events`, and what the window gets of the frames.
pub fn with_a_stream(events: &Events) -> (Started, Receiver<Value>) {
    let started = started_with_a_session();
    started.api.reply(OPEN, Reply::events(events));
    let frames = started.messages("frame");
    (started, frames)
}

/// A stream that has ended once it sent `stream.opened`.
pub fn opened_and_ended() -> Events {
    let events = opened_stream();
    events.end();
    events
}

/// A stream that ended with no frame.
pub fn ended() -> Events {
    let events = Events::new();
    events.end();
    events
}

/// An app that has started, and keeps no session yet, whose opens of the stream the stand-in
/// answers with `opens`, one each, in their order, and each open after them with a stream that
/// sends no frame.
pub fn started_with_opens(mut opens: Vec<Reply>) -> Started {
    let started = started();
    opens.push(Reply::events(&Events::new()));
    started.api.replies(OPEN, opens);
    started
}

/// An app that [`started_with_opens`] gives, signed in with the tokens `A1` and `R1`.
pub fn signed_in_with_opens(opens: Vec<Reply>) -> Started {
    let started = started_with_opens(opens);
    signed_in(&started, "A1", "R1");
    started
}

/// An app that [`signed_in_with_opens`] gives, whose first open of the stream the stand-in answers
/// with a stream that has sent no frame yet. Gives the app and that stream.
pub fn signed_in_streaming() -> (Started, Events) {
    let first = Events::new();
    let started = signed_in_with_opens(vec![Reply::events(&first)]);
    (started, first)
}

/// An app that [`signed_in_streaming`] gives, its stream, and what the window gets of its frames.
pub fn streaming() -> (Started, Events, Receiver<Value>) {
    let (started, events) = signed_in_streaming();
    let frames = started.messages("frame");
    (started, events, frames)
}

/// The `Authorization` and the `Last-Event-ID` of each open of the stream that the stand-in took,
/// once it has taken `count` of them, or more.
///
/// # Panics
///
/// Panics where the stand-in hasn't taken `count` opens within 20 seconds, as
/// `StandInApi::wait_for_opens` does.
pub fn opens(started: &Started, count: usize) -> Vec<(Option<String>, Option<String>)> {
    started
        .api
        .wait_for_opens(count)
        .iter()
        .map(|open| {
            let header = |name| open.header(name).map(str::to_owned);
            (header("authorization"), header("last-event-id"))
        })
        .collect()
}

/// Waits until the shell of `started` is in a wait of a second, passes it, and gives what [`opens`]
/// gives of the opens of the stream that the stand-in took, once it has taken two.
pub fn opened_again_after_a_second(started: &Started) -> Vec<(Option<String>, Option<String>)> {
    started.device.pass_the_next_wait_of(seconds(1));
    opens(started, 2)
}
