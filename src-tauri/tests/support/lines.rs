//! What the shell tests read of the lines that the shell gave its log by a point of a test, such
//! as that it gave none of an event, or that none holds a text.

use serde_json::Value;

use super::app::{Started, send_line};

/// The event of the line that [`lines_so_far`] gives the log.
const MARK: &str = "after.lines";

/// The lines of `event` that the log of `started` holds once the line [`MARK`] that this gives it
/// is written ([`log_so_far`]): each line of `event` that the shell gave it before this call.
pub fn lines_so_far(started: &Started, event: &str) -> Vec<Value> {
    let lines = log_so_far(started).into_iter();
    lines.filter(|line| line["event"] == event).collect()
}

/// The lines that the log of `started` holds once the line [`MARK`] that this gives it is written.
/// The log writes its lines in the order in which it was given them, so they hold each line that
/// the shell gave it before this call.
pub fn log_so_far(started: &Started) -> Vec<Value> {
    let marks = started
        .log_lines()
        .iter()
        .filter(|line| line["event"] == MARK)
        .count();
    send_line(started, MARK);
    started.wait_for_lines(MARK, marks + 1);
    started.log_lines()
}
