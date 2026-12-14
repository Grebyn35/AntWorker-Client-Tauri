//! What the shell tests of the stream share: its operation, the IDs of two frames, the payload of
//! its `stream.opened`, an app whose stream sends what the test sends, and the opens of it that the
//! stand-in took.

use std::sync::mpsc::Receiver;

use serde_json::{Value, json};
pub use test_support::OPEN;
use test_support::{Events, Reply};

use super::{Started, started_with_a_session};

/// The ID of a frame.
pub const FIRST: &str = "0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8";

/// The ID of a frame other than [`FIRST`].
pub const SECOND: &str = "1c2d3e4f-5061-4b72-9c83-a4b5c6d7e8f9";

/// The payload of `stream.opened`, whose replay was cut short where `truncated` holds, and whose
/// stream beats every `heartbeat_seconds`.
pub fn opened(truncated: bool, heartbeat_seconds: u64) -> Value {
    json!({ "truncated": truncated, "heartbeat_seconds": heartbeat_seconds })
}

/// An app that has started, whose store of secrets holds the session's tokens `A0` and `R0`, and
/// whose stream the stand-in answers with `events`, and what the window gets of the frames.
pub fn with_a_stream(events: &Events) -> (Started, Receiver<Value>) {
    let started = started_with_a_session();
    started.api.reply(OPEN, Reply::events(events));
    let frames = started.messages("frame");
    (started, frames)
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
