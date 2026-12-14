//! What the shell tests read of the lines that the shell gave its log by a point of a test, such
//! as that it gave none of an event.

use serde_json::Value;

use super::app::{Started, send_line};

/// The event of the line that [`lines_so_far`] gives the log.
const MARK: &str = "after.lines";

/// The lines of `event` that the log of `started` holds once the line [`MARK`] that this gives it
/// is written. The log writes its lines in the order in which it was given them, so they hold each
/// line of `event` that the shell gave it before this call.
pub fn lines_so_far(started: &Started, event: &str) -> Vec<Value> {
    let of = |name: &str| -> Vec<Value> {
        let lines = started.log_lines().into_iter();
        lines.filter(|line| line["event"] == name).collect()
    };
    let marks = of(MARK).len();
    send_line(started, MARK);
    started.wait_for_lines(MARK, marks + 1);
    of(event)
}
