//! What the shell tests read of the lines that the shell gave its log by a point of a test, such
//! as that it gave none of an event, or that none holds a text, and of those that it wrote to the
//! standard output, with two lines that a test gives the log, and where they went.

use serde_json::Value;

use super::app::{Started, send_line};
use super::wait_for;

/// The event of the line that [`lines_so_far`] gives the log.
const MARK: &str = "after.lines";

/// The kind that a line names where the system refused to remove a directory as a file: Linux says
/// that it is a directory, macOS and Windows that they don't permit it.
pub const DIRECTORY_NOT_REMOVED: &str = if cfg!(target_os = "linux") {
    "IsADirectory"
} else {
    "PermissionDenied"
};

/// The kind that a line names where the system refused to read a directory as a file: Windows says
/// that it doesn't permit it.
pub const DIRECTORY_NOT_READ: &str = if cfg!(windows) {
    "PermissionDenied"
} else {
    "IsADirectory"
};

/// All that `line`, a line of the log, holds but its time.
pub fn but_its_time(mut line: Value) -> Value {
    let held = line.as_object_mut().expect("a line is an object");
    held.remove("time").expect("a line has its time");
    line
}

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

/// Gives the log of `started` the lines `window.first` and `window.second` of the window's logger,
/// in that order.
pub fn send_two_lines(started: &Started) {
    send_line(started, "window.first");
    send_line(started, "window.second");
}

/// Waits until the log file of `started`, a quiet app, holds the two lines of [`send_two_lines`],
/// and fails unless the standard output holds the two lines of the start, and no other
/// (SHELL-005).
pub fn the_file_alone_took_the_two_lines(started: &Started) {
    started.wait_for_line("window.second");
    assert_eq!(started.wait_for_lines("window.first", 1).len(), 1);
    assert_eq!(
        events_printed(started, 2),
        ["app.started", "update.off"],
        "the standard output took no line after the start's"
    );
}

/// Waits until the shell has written `count` lines to the standard output, and gives the event
/// of each.
pub fn events_printed(started: &Started, count: usize) -> Vec<Value> {
    let printed = wait_for(&format!("{count} lines on the standard output"), || {
        let printed = started.device.printed();
        (printed.len() >= count).then_some(printed)
    });
    printed
        .iter()
        .map(|line| {
            serde_json::from_str::<Value>(line).expect("a line is one JSON object")["event"].clone()
        })
        .collect()
}
