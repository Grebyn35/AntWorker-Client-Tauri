//! The system's clipboard, which the `copy` command puts a text that the window gives on
//! (SHELL-058).

use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::State;

use super::device::Device;
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;

/// The system's clipboard, made at the first copy that finds none, and held from then on for as
/// long as the app runs: on Linux, X11 gives a program that asks for what the clipboard holds the
/// text from the program that put it there, while that program holds its clipboard. A thread
/// that panicked while it held the lock left a clipboard that it made, or none, each of which is
/// a whole value.
static SYSTEM: Mutex<Option<arboard::Clipboard>> = Mutex::new(None);

/// How a copy fails for the window: the clipboard took no text, of which the log has a line.
#[derive(Debug, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum CopyFailure {
    /// The system's clipboard didn't take the text.
    NotCopied,
}

/// Puts `text` on the system's clipboard, in the place of what it held (SHELL-058). Where the
/// clipboard doesn't take it, the log gets the line `clipboard.failed`, at `error`, with the kind
/// of the failure, and the copy fails.
///
/// # Errors
///
/// Fails, as [`CopyFailure::NotCopied`], where the clipboard doesn't take the text.
#[tauri::command]
pub fn copy(
    text: String,
    device: State<'_, Arc<dyn Device>>,
    log: State<'_, Arc<Log>>,
) -> Result<(), CopyFailure> {
    device.copy(&text).map_err(|kind| {
        log.error("clipboard.failed", &[("kind", kind.name())]);
        CopyFailure::NotCopied
    })
}

/// Puts `text` on the system's clipboard, which it makes where it holds none yet.
///
/// # Errors
///
/// Fails, with the kind of the failure, where the system gives no clipboard, or the clipboard
/// doesn't take the text.
pub fn write(text: &str) -> Result<(), FailureKind> {
    let mut held = SYSTEM.lock().held();
    let clipboard = match held.as_mut() {
        Some(clipboard) => clipboard,
        None => held.insert(arboard::Clipboard::new().map_err(|error| FailureKind::of(&error))?),
    };
    clipboard
        .set_text(text)
        .map_err(|error| FailureKind::of(&error))
}
