//! What the uploads and the downloads of files share: the dialogs of the system's in which the
//! person chooses a file or a place, the numbers by which the window names what they chose and each
//! transfer, how far a transfer is, and its end (SHELL-113, SHELL-116, SHELL-126, SHELL-130).

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, Runtime, State};
use tokio::sync::oneshot;
use tokio::task::AbortHandle;

use super::device::{Choice, Device};
use super::downloads::Downloads;
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::saves::Saves;

/// The message by which the shell tells the window how far a transfer is.
const TRANSFER: &str = "transfer";

/// What ends each transfer that is under way, by the number that the window gave it. A thread that
/// panicked while it held the lock left it whole, since each change of it is one step.
#[derive(Default)]
pub struct Transfers(Mutex<BTreeMap<u32, AbortHandle>>);

/// What the person chose last in one of the system's dialogs, by the number by which the window
/// names it, until it is taken.
#[derive(Default)]
pub struct Latest {
    /// How many the person chose, which gives each its number.
    count: u32,
    chosen: Option<(u32, PathBuf)>,
}

impl Latest {
    /// Holds `path` in the place of what the person chose before, and gives its number.
    pub fn hold(&mut self, path: PathBuf) -> u32 {
        self.count = self.count.wrapping_add(1);
        self.chosen = Some((self.count, path));
        self.count
    }

    /// The path that the person chose last, which this takes, where its number is `number`.
    pub fn take(&mut self, number: u32) -> Option<PathBuf> {
        let (_, path) = self.chosen.take_if(|(chosen, _)| *chosen == number)?;
        Some(path)
    }
}

/// How a transfer ends for a reason of the shell's own.
#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum OwnFailure {
    /// The file of an upload can't be read any more, of which the log has a line, or the window named
    /// one that the person didn't choose last.
    Unreadable,
    /// The connection broke while the file of a download came, of which the log has a line, and the
    /// shell keeps what came of it.
    Broke,
    /// The file of a download can't be written on the device, of which the log has a line, or the
    /// window named a place that the person didn't choose last.
    Unwritable,
    /// The window stopped the transfer, or the app ended as a download was to be copied to its place.
    Stopped,
}

/// How far a transfer is, as the message [`TRANSFER`] says it: the number that the window gave it,
/// and the percent of its bytes that went, or came.
#[derive(Clone, Serialize)]
struct Progress {
    transfer: u32,
    percent: u8,
}

/// Opens the dialog of the system's that `opens` asks the device for, on the thread that runs the
/// window, from which each system opens its own, and gives the path that the person chose, or `None`
/// where they chose none. Where that thread takes no ask, as once the app ends, the log gets the line
/// `dialog.unopened`, at `error`, with the kind of the failure, and this gives `None`.
pub async fn dialog<R: Runtime>(
    app: &AppHandle<R>,
    opens: impl FnOnce(&dyn Device) -> Choice + Send + 'static,
) -> Option<PathBuf> {
    let (tell, told) = oneshot::channel();
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    // Where the command is gone, nobody waits for the dialog.
    let asked = app.run_on_main_thread(move || drop(tell.send(opens(device.as_ref()))));
    let choice = match asked {
        Ok(()) => told.await.map_err(|error| FailureKind::of(&error)),
        Err(error) => Err(FailureKind::of(&error)),
    };
    match choice {
        Ok(choice) => choice.await,
        Err(kind) => {
            let log = app.state::<Arc<Log>>();
            log.error("dialog.unopened", &[("kind", kind.name())]);
            None
        }
    }
}

/// Ends the transfer that the window numbered `transfer`, where it is under way, but for a download
/// whose file takes its place, and drops what the shell keeps of one that broke. The try that was under
/// way leaves no line of the log (SHELL-026).
#[tauri::command]
pub fn stop_transfer(
    transfers: State<'_, Transfers>,
    downloads: State<'_, Downloads>,
    saves: State<'_, Saves>,
    transfer: u32,
) {
    if downloads.stop(transfer, &saves)
        && let Some(ends) = transfers.0.lock().held().remove(&transfer)
    {
        ends.abort();
    }
}

/// What tells the window how far the transfer `transfer` is, by the message [`TRANSFER`]. Where the
/// message can't be sent, the log gets the line `message.unsent`, at `error`, with the message's name
/// and the kind of the failure.
pub fn tells<R: Runtime>(app: &AppHandle<R>, transfer: u32) -> Box<dyn Fn(u8) + Send + Sync> {
    let app = app.clone();
    Box::new(move |percent| {
        if let Err(error) = app.emit(TRANSFER, Progress { transfer, percent }) {
            app.state::<Arc<Log>>().error(
                "message.unsent",
                &[
                    ("message", TRANSFER),
                    ("kind", FailureKind::of(&error).name()),
                ],
            );
        }
    })
}

/// Runs `transfer` as the one that the window numbered `number`, which [`stop_transfer`] ends, and
/// gives what it gave, or `None` where it was ended, or where it panicked, of which the log has a
/// line (SHELL-008).
pub async fn under_way<R: Runtime, F>(
    app: &AppHandle<R>,
    number: u32,
    transfer: F,
) -> Option<F::Output>
where
    F: Future + Send + 'static,
    F::Output: Send + 'static,
{
    let running = tauri::async_runtime::spawn(transfer);
    let transfers = app.state::<Transfers>();
    transfers
        .0
        .lock()
        .held()
        .insert(number, running.inner().abort_handle());
    let ended = running.await;
    transfers.0.lock().held().remove(&number);
    ended.ok()
}
