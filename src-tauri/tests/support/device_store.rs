//! Of the device store, for the shell tests, beside its file, which the stand-in for the device
//! holds: an app that starts with a store, or with one that the system can't read as a file, what
//! the command `chosen` answers, the lines that the store's failures give the log, the one of a
//! store in another form than the shell's among them, and a store that the system can't read as a
//! file from a point of a test on.

use serde_json::{Value, json};

use super::app::{Start, Started};
use super::device::TestDevice;
use super::lines::lines_so_far;
use super::quiet::{quiet, started, started_with};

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

/// Waits until the log of `started` holds a line `device_store.failed`, and fails, naming `held`,
/// what the store held as the app started, unless the first is of a read at `warn` whose kind says
/// that the shell found another form than its own in the store.
pub fn assert_unreadable_store_line(started: &Started, held: &str) {
    let line = started.wait_for_line("device_store.failed");
    assert_eq!(line["level"], "warn", "{held}");
    assert_eq!(line["what"], "read", "{held}");
    assert_eq!(line["kind"], "Unreadable", "{held}");
}

/// Each line of [`store_failures`] whose `what` is `write`.
pub fn store_write_failures(started: &Started) -> Vec<Value> {
    store_failures(started)
        .into_iter()
        .filter(|line| line["what"] == "write")
        .collect()
}

/// An app that has started, quietly, after which a directory took the place of its device store's
/// file: the system can't read it as a file, nor put the store's new file in its place.
///
/// # Panics
///
/// Panics where the directory can't be made.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
pub fn started_with_its_store_made_a_directory() -> Started {
    let started = started();
    std::fs::create_dir_all(started.device.device_store()).expect("the directory is made");
    started
}

/// An app that has started, quietly, with a device store that holds `held`.
pub fn started_keeping(held: &[u8]) -> Started {
    started_with(Start {
        device_store: Some(held.to_vec()),
        ..quiet()
    })
}

/// An app that has started, quietly, whose device store the system can't read as a file, since a
/// directory stands in the place of the store's file.
pub fn started_with_no_readable_store() -> Started {
    started_with(Start {
        device_store_taken: true,
        ..quiet()
    })
}

/// Has the device store of `device` hold `held`, where a start gives it, or puts a directory in the
/// place of its file, where `taken` says so.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
pub(super) fn keep_the_device_store(device: &TestDevice, held: Option<&[u8]>, taken: bool) {
    if let Some(held) = held {
        device.keep_device_store(held);
    }
    if taken {
        std::fs::create_dir_all(device.device_store())
            .expect("a directory takes the place of the device store's file");
    }
}
