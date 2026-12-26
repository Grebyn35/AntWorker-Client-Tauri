//! The system's clipboard, which the `copy` command puts a text that the window gives on
//! (SHELL-058), the `copy_public_link` command the public link of a file (SHELL-135), and the
//! `copy_secret` command a secret, which the shell empties 60 seconds later,
//! at the app's end, before an update's install, or before the app is opened again, where nothing
//! else was copied since (SHELL-071, ADR-0043).

use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;
use tauri::async_runtime::JoinHandle;
use tauri::{AppHandle, Manager, Runtime, State};
use zeroize::Zeroizing;

use super::device::Device;
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::sender::{PublicFile, Sender};
use super::system_clipboard::Cleared;

/// How long the clipboard keeps a secret that the app copied, where nothing else is copied since
/// (SHELL-071).
pub const SECRET_KEPT: Duration = Duration::from_secs(60);

/// How a copy fails for the window, of which the log has a line.
#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
pub enum CopyFailure {
    /// The system's clipboard didn't take the text, or, of a secret, took it, and the mark of the
    /// clipboard's changes couldn't be read then (SHELL-071).
    NotCopied,
}

/// The wait of the app's last copy of a secret, and how many copies of a secret the app made, by
/// which the end of a wait tells whether a later copy took its place. A copy of a secret, and a
/// clearing at the end of a wait, take the lock for the whole of their call of the device, so that
/// neither comes between the other's read and its write. A thread that panicked while it held the
/// lock left a count and a wait that it read, or that it set, each of which is a whole value.
#[derive(Default)]
pub struct Secrets(Mutex<Waiting>);

/// What [`Secrets`] holds.
#[derive(Default)]
struct Waiting {
    copies: u64,
    wait: Option<JoinHandle<()>>,
}

/// Puts `text` on the system's clipboard, in the place of what it held (SHELL-058), where the
/// async runtime puts blocking work, since a clearing may hold the clipboard for a while
/// (ADR-0043). Where the clipboard doesn't take it, the log gets the line `clipboard.failed`, at
/// `error`, with the kind of the failure, and the copy fails.
///
/// # Errors
///
/// Fails, as [`CopyFailure::NotCopied`], where the clipboard doesn't take the text.
#[tauri::command]
pub async fn copy(
    text: String,
    device: State<'_, Arc<dyn Device>>,
    log: State<'_, Arc<Log>>,
) -> Result<(), CopyFailure> {
    copied(Ok(text), Arc::clone(device.inner()), log.inner()).await
}

/// Puts the public link of `file` on the system's clipboard, as [`copy`] puts a text there: the API's
/// address with the path that an answer gave as the file's `content_url` (SHELL-135).
///
/// # Errors
///
/// Fails, as [`CopyFailure::NotCopied`], where the clipboard doesn't take the link, and where the API's
/// address can hold no path, with the same line of the log.
#[tauri::command]
pub async fn copy_public_link(
    file: PublicFile,
    sender: State<'_, Sender>,
    device: State<'_, Arc<dyn Device>>,
    log: State<'_, Arc<Log>>,
) -> Result<(), CopyFailure> {
    let link = sender.link_of(&file).map(String::from);
    copied(link, Arc::clone(device.inner()), log.inner()).await
}

/// Puts `text`, where there is one, on the clipboard of `device`, as [`copy`] says.
async fn copied(
    text: Result<String, FailureKind>,
    device: Arc<dyn Device>,
    log: &Arc<Log>,
) -> Result<(), CopyFailure> {
    let copied = match text {
        Ok(text) => tauri::async_runtime::spawn_blocking(move || device.copy(&text))
            .await
            .unwrap_or_else(|error| Err(FailureKind::of(&error))),
        Err(kind) => Err(kind),
    };
    copied.map_err(|kind| {
        log.error("clipboard.failed", &[("kind", kind.name())]);
        CopyFailure::NotCopied
    })
}

/// Puts the secret `text` on the system's clipboard, with the system's mark for a history of the
/// clipboard, and empties the clipboard [`SECRET_KEPT`] later where nothing else was copied since
/// (SHELL-071), where the async runtime puts blocking work, as [`copy`] does. A copy of a secret
/// ends the wait of the one before it, and one that fails leaves it. Where the clipboard doesn't
/// take the text, and where the mark of the clipboard's changes can't be read once the clipboard
/// took it, in which case the device empties the clipboard as [`Device::copy_secret`] says, the
/// log gets the line `clipboard.failed`, at `error`, with the kind of the failure, and the copy
/// fails.
///
/// # Errors
///
/// Fails, as [`CopyFailure::NotCopied`], where the clipboard doesn't take the text, and where the
/// mark of the clipboard's changes can't be read once the clipboard took it.
#[tauri::command]
pub async fn copy_secret<R: Runtime>(
    app: AppHandle<R>,
    text: String,
    log: State<'_, Arc<Log>>,
) -> Result<(), CopyFailure> {
    let text = Zeroizing::new(text);
    tauri::async_runtime::spawn_blocking(move || copied_secret(&app, &text))
        .await
        .unwrap_or_else(|error| Err(FailureKind::of(&error)))
        .map_err(|kind| {
            log.error("clipboard.failed", &[("kind", kind.name())]);
            CopyFailure::NotCopied
        })
}

/// Empties the system's clipboard where it holds the app's last copy of a secret, with nothing
/// copied since (SHELL-071). Where the clipboard is emptied, the log gets the line
/// `clipboard.cleared`, at `info`, and where the clipboard can't be read or emptied, the line
/// `clipboard.uncleared`, at `error`, with the kind of the failure.
pub fn clear(device: &dyn Device, log: &Log) {
    match device.clear_secret() {
        Ok(Cleared::Emptied) => log.info("clipboard.cleared", &[]),
        Ok(Cleared::CopiedSince | Cleared::NoSecret) => {}
        Err(kind) => log.error("clipboard.uncleared", &[("kind", kind.name())]),
    }
}

/// Puts the secret `text` on the system's clipboard, under the lock of [`Secrets`], ends the wait
/// of the copy of a secret before it, and begins this one's, at whose end [`cleared_if_last`]
/// runs.
fn copied_secret<R: Runtime>(app: &AppHandle<R>, text: &str) -> Result<(), FailureKind> {
    let secrets = app.state::<Secrets>();
    let mut waiting = secrets.0.lock().held();
    let device = app.state::<Arc<dyn Device>>();
    device.copy_secret(text)?;
    waiting.copies = waiting.copies.wrapping_add(1);
    let number = waiting.copies;
    if let Some(earlier) = waiting.wait.take() {
        earlier.abort();
    }
    let kept = device.wait(SECRET_KEPT);
    let app = app.clone();
    waiting.wait = Some(tauri::async_runtime::spawn(async move {
        kept.await;
        let log = Arc::clone(app.state::<Arc<Log>>().inner());
        // A read of another program's clipboard may wait (ADR-0043).
        let ended = tauri::async_runtime::spawn_blocking(move || cleared_if_last(&app, number));
        if let Err(error) = ended.await {
            log.error(
                "clipboard.uncleared",
                &[("kind", FailureKind::of(&error).name())],
            );
        }
    }));
    Ok(())
}

/// Clears the clipboard, as [`clear`] does, where the copy of a secret of `number` is the app's
/// last, under the lock of [`Secrets`].
fn cleared_if_last<R: Runtime>(app: &AppHandle<R>, number: u64) {
    let secrets = app.state::<Secrets>();
    let waiting = secrets.0.lock().held();
    if waiting.copies == number {
        clear(
            app.state::<Arc<dyn Device>>().inner().as_ref(),
            app.state::<Arc<Log>>().inner(),
        );
    }
}
