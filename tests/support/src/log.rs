//! The log file, as a test reads it.

use std::io::ErrorKind;
use std::path::Path;
use std::time::Duration;

use serde_json::Value;

use crate::wait_for;

/// The lines of the log file at `path`, each as the JSON that it is, or none where no file is
/// there, also where a file stands in the place of a directory of the path.
///
/// # Panics
///
/// Panics where the file is there and can't be read, and where a line is no JSON.
#[must_use]
pub fn log_lines(path: &Path) -> Vec<Value> {
    let text = match std::fs::read_to_string(path) {
        Ok(text) => text,
        Err(error) if matches!(error.kind(), ErrorKind::NotFound | ErrorKind::NotADirectory) => {
            String::new()
        }
        Err(error) => panic!("the log file is read: {error}"),
    };
    text.lines()
        .map(|line| serde_json::from_str(line).expect("a line of the log is JSON"))
        .collect()
}

/// Waits until the log file at `path` holds `count` lines of `event`, and gives them.
///
/// # Panics
///
/// Panics where the lines don't come within `bound`.
#[must_use]
pub fn wait_for_lines(path: &Path, event: &str, count: usize, bound: Duration) -> Vec<Value> {
    wait_for(
        &format!("the log holds {count} lines of {event}"),
        bound,
        || {
            let lines: Vec<Value> = log_lines(path)
                .into_iter()
                .filter(|line| line["event"] == event)
                .collect();
            (lines.len() >= count).then_some(lines)
        },
    )
}
