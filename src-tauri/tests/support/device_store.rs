//! Of the device store, for the shell tests, beside its file, which the stand-in for the device
//! holds: what the command `chosen` answers, the lines that the store's failures give the log, and
//! a store that the system can't read as a file.

use serde_json::{Value, json};

use super::app::Started;
use super::lines::lines_so_far;

/// What the command `chosen` of the app `started` answers.
///
/// # Panics
///
/// Panics where the command fails.
pub fn chosen(started: &Started) -> Value {
    started
        .command("chosen", json!({}))
        .expect("the command answers")
}

/// Each line `device_store.failed` that the shell of `started` gave its log before this call
/// ([`lines_so_far`]).
pub fn store_failures(started: &Started) -> Vec<Value> {
    lines_so_far(started, "device_store.failed")
}

/// Each line of [`store_failures`] whose `what` is `write`.
pub fn store_write_failures(started: &Started) -> Vec<Value> {
    store_failures(started)
        .into_iter()
        .filter(|line| line["what"] == "write")
        .collect()
}

/// Puts a directory in the place of the device store's file of `started`, which the system then
/// can't read as a file, nor put the store's new file in the place of.
///
/// # Panics
///
/// Panics where the directory can't be made.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
pub fn store_made_a_directory(started: &Started) {
    std::fs::create_dir_all(started.device.device_store()).expect("the directory is made");
}
