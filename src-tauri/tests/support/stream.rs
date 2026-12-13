//! What the shell tests of the stream share: its operation, and the opens of it that the stand-in
//! took.

use super::Started;

/// The stream's operation.
pub const OPEN: &str = "GET /v1/users/me/events";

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
