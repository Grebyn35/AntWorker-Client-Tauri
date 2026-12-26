//! The files that go between the device and the API, which the window names by numbers and never
//! by a path (SHELL-111, SHELL-112): the `choose_file` command, which opens the system's file
//! picker, the `upload` command, which sends the file that the person chose there, and the
//! `stop_transfer` command, which ends one that is under way.

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, Runtime, State, WebviewWindow};
use tokio::sync::oneshot;
use tokio::task::AbortHandle;

use super::device::{Device, Kinds};
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::sender::{OperationAnswer, SendFailure, Sender, UploadFile};
use crate::contract::FromObject;
use crate::contract::requests::UploadRequest;

/// The message by which the shell tells the window how far a transfer is.
const TRANSFER: &str = "transfer";

/// The extensions of the kinds of file that the API takes, each by the media type under which the
/// copy documents its download.
pub const EXTENSIONS: [(&str, &[&str]); 11] = [
    ("application/pdf", &["pdf"]),
    (
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        &["pptx"],
    ),
    (
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        &["xlsx"],
    ),
    (
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        &["docx"],
    ),
    ("image/gif", &["gif"]),
    ("image/jpeg", &["jpg", "jpeg"]),
    ("image/png", &["png"]),
    ("image/webp", &["webp"]),
    ("text/csv", &["csv"]),
    ("text/markdown", &["md"]),
    ("text/plain", &["txt"]),
];

/// What the shell holds of the files that the window names: the file that the person chose last,
/// until an upload takes it, and what ends each transfer that is under way. A thread that panicked
/// while it held the lock left each part whole, since each change of it is one step.
#[derive(Default)]
pub struct Files(Mutex<InHand>);

/// What [`Files`] holds.
#[derive(Default)]
struct InHand {
    /// How many files the person chose, which gives each its number.
    chosen: u32,
    /// The file that the person chose last, by its number.
    last: Option<(u32, PathBuf)>,
    /// What ends each transfer that is under way, by the number that the window gave it.
    under_way: BTreeMap<u32, AbortHandle>,
}

/// A file that the person chose, as the window gets it: the number by which the window names it,
/// its name and its size in bytes, and nothing of where it is.
#[derive(Serialize)]
pub struct ChosenFile {
    file: u32,
    name: String,
    size: u64,
}

/// How far a transfer is, as the message [`TRANSFER`] says it: the number that the window gave it,
/// and the percent of its bytes that went.
#[derive(Clone, Serialize)]
struct Progress {
    transfer: u32,
    percent: u8,
}

/// How the choice of a file fails for the window, of which the log has a line.
#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ChooseFailure {
    /// The file that the person chose can't be read.
    Unreadable,
}

/// How an upload ends where it doesn't succeed.
#[derive(Serialize)]
#[serde(untagged)]
pub enum UploadFailure {
    /// As a request that the window sent ends (ARCH-05).
    Sent(SendFailure),
    /// Before a request was sent, or since the window stopped it.
    Own(OwnFailure),
}

/// How an upload ends for a reason of the shell's own.
#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum OwnFailure {
    /// The file can't be read any more, of which the log has a line, or the window named one that
    /// the person didn't choose last.
    Unreadable,
    /// The window stopped the upload.
    Stopped,
}

/// Opens the system's file picker over the window, which offers the kinds of file that the API
/// takes ([`EXTENSIONS`]) under the window's words `words`, and gives the window the file that the
/// person chose, or `null` where they chose none. It is the file that the next upload sends, in the
/// place of the one that they chose before.
///
/// # Errors
///
/// Fails, as [`ChooseFailure::Unreadable`], where the file can't be read, of which the log gets the
/// line `file.unreadable`, at `warn`, with the kind of the failure.
#[tauri::command]
pub async fn choose_file<R: Runtime>(
    app: AppHandle<R>,
    window: WebviewWindow<R>,
    words: String,
) -> Result<Option<ChosenFile>, ChooseFailure> {
    let (tell, told) = oneshot::channel();
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    // The system's pickers open from the thread that runs the window.
    let asked = app.run_on_main_thread(move || {
        let kinds = Kinds {
            words,
            extensions: EXTENSIONS
                .iter()
                .flat_map(|(_, each)| *each)
                .copied()
                .collect(),
        };
        // Where the command is gone, nobody waits for the picker.
        drop(tell.send(device.choose_file(&window, kinds)));
    });
    let picker = match asked {
        Ok(()) => told.await.ok(),
        Err(_) => None,
    };
    let Some(path) = (match picker {
        Some(picker) => picker.await,
        None => None,
    }) else {
        return Ok(None);
    };
    let read = file_at(&app, path.clone(), Box::new(|_| ())).await;
    let file = read.map_err(|()| ChooseFailure::Unreadable)?;
    let files = app.state::<Files>();
    let mut hand = files.0.lock().held();
    hand.chosen = hand.chosen.wrapping_add(1);
    hand.last = Some((hand.chosen, path));
    Ok(Some(ChosenFile {
        file: hand.chosen,
        name: file.name().to_owned(),
        size: file.size(),
    }))
}

/// Sends the file that the person chose as `file` with `request`, through the app's sender, and
/// gives the window the answer, or the failure. While it is under way, the message [`TRANSFER`]
/// says under the number `transfer` how far it is, and [`stop_transfer`] ends it.
///
/// # Errors
///
/// Fails as [`UploadFailure`] says.
#[tauri::command]
pub async fn upload<R: Runtime>(
    app: AppHandle<R>,
    request: FromObject<UploadRequest>,
    file: u32,
    transfer: u32,
) -> Result<OperationAnswer, UploadFailure> {
    let unreadable = || UploadFailure::Own(OwnFailure::Unreadable);
    let path = app.state::<Files>().take(file).ok_or_else(unreadable)?;
    let sends = {
        let app = app.clone();
        async move {
            let tells = {
                let app = app.clone();
                Box::new(move |percent| tell(&app, &Progress { transfer, percent }))
            };
            let file = file_at(&app, path, tells)
                .await
                .map_err(|()| unreadable())?;
            let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
            let log = Arc::clone(app.state::<Arc<Log>>().inner());
            app.state::<Sender>()
                .upload(&request.0, &Arc::new(file), &device, &log)
                .await
                .map_err(UploadFailure::Sent)
        }
    };
    under_way(&app, transfer, sends)
        .await
        .unwrap_or(Err(UploadFailure::Own(OwnFailure::Stopped)))
}

/// Ends the transfer that the window numbered `transfer`, where it is under way.
#[tauri::command]
pub fn stop_transfer(files: State<'_, Files>, transfer: u32) {
    let ends = files.0.lock().held().under_way.remove(&transfer);
    if let Some(ends) = ends {
        ends.abort();
    }
}

impl Files {
    /// The path of the file that the person chose last, which this takes, where its number is `file`.
    fn take(&self, file: u32) -> Option<PathBuf> {
        let mut hand = self.0.lock().held();
        let chosen = hand.last.take_if(|(number, _)| *number == file)?;
        Some(chosen.1)
    }
}

/// The file at `path`, whose upload tells `tells` how far it is, read where the async runtime puts
/// blocking work. Where it can't be read, the log gets the line `file.unreadable`, at `warn`, with
/// the kind of the failure and nothing of the path (SEC-11).
async fn file_at<R: Runtime>(
    app: &AppHandle<R>,
    path: PathBuf,
    tells: Box<dyn Fn(u8) + Send + Sync>,
) -> Result<UploadFile, ()> {
    tauri::async_runtime::spawn_blocking(move || UploadFile::at(&path, tells))
        .await
        .unwrap_or_else(|error| Err(FailureKind::of(&error)))
        .map_err(|kind| {
            app.state::<Arc<Log>>()
                .warn("file.unreadable", &[("kind", kind.name())]);
        })
}

/// Tells the window `progress`, by the message [`TRANSFER`]. Where the message can't be sent, the log
/// gets the line `message.unsent`, at `error`, with the message's name and the kind of the failure.
fn tell<R: Runtime>(app: &AppHandle<R>, progress: &Progress) {
    if let Err(error) = app.emit(TRANSFER, progress) {
        app.state::<Arc<Log>>().error(
            "message.unsent",
            &[
                ("message", TRANSFER),
                ("kind", FailureKind::of(&error).name()),
            ],
        );
    }
}

/// Runs `transfer` as the one that the window numbered `number`, which [`stop_transfer`] ends, and
/// gives what it gave, or `None` where it was ended, or where it panicked, of which the log has a
/// line (SHELL-008).
async fn under_way<R: Runtime, F>(app: &AppHandle<R>, number: u32, transfer: F) -> Option<F::Output>
where
    F: Future + Send + 'static,
    F::Output: Send + 'static,
{
    let running = tauri::async_runtime::spawn(transfer);
    let files = app.state::<Files>();
    files
        .0
        .lock()
        .held()
        .under_way
        .insert(number, running.inner().abort_handle());
    let ended = running.await;
    files.0.lock().held().under_way.remove(&number);
    ended.ok()
}
