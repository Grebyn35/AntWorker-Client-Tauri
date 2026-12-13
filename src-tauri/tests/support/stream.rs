//! What the shell tests of the stream share: its operation, the IDs of two frames, and the opens
//! of it that the stand-in took.

pub use test_support::OPEN;

use super::Started;

/// The ID of a frame.
pub const FIRST: &str = "0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8";

/// The ID of a frame other than [`FIRST`].
pub const SECOND: &str = "1c2d3e4f-5061-4b72-9c83-a4b5c6d7e8f9";

/// The `Authorization` and the `Last-Event-ID` of each open of the stream that the stand-in took.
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
