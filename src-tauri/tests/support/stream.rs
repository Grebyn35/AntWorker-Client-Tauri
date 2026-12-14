//! What the shell tests of the stream share: its operation, the IDs of two frames, the payload of
//! its `stream.opened`, an app whose stream sends what the test sends, an app signed in whose opens
//! of it the stand-in answers with the test's replies, and the opens of it that the stand-in took,
//! also once the shell's wait of a second before it opens the stream again has passed.

use std::sync::mpsc::Receiver;

use serde_json::{Value, json};
pub use test_support::OPEN;
use test_support::{Events, Reply};

use super::{Started, seconds, signed_in, started, started_with_a_session};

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

/// An app signed in with the tokens `A1` and `R1`, whose opens of the stream the stand-in answers
/// with `opens`, one each, in their order, and each open after them with a stream that sends no
/// frame.
pub fn signed_in_with_opens(mut opens: Vec<Reply>) -> Started {
    let started = started();
    opens.push(Reply::events(&Events::new()));
    started.api.replies(OPEN, opens);
    signed_in(&started, "A1", "R1");
    started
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
    started.device.wait_until_shell_waits_for(seconds(1));
    started.device.pass_the_wait_of(seconds(1));
    opens(started, 2)
}
