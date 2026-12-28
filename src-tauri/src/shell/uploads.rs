//! The upload of a file: the `choose_file` command, which opens the system's file picker, and the
//! `upload` command, which sends the file that the person chose there (SHELL-111, SHELL-112). The
//! window names the file by a number, and never by its path.

use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, Runtime, WebviewWindow};

use super::device::{Device, Kinds};
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::sender::{OperationAnswer, SendFailure, Sender, UploadFile};
use super::transfers::{Latest, OwnFailure, dialog, tells, under_way};
use crate::contract::FromObject;
use crate::contract::requests::UploadRequest;

/// What the person chooses in the system's file picker, by which it offers the kinds of file.
#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Wanted {
    /// A file of a workspace or of the person's own.
    File,
    /// A picture, such as the person's avatar.
    Picture,
}

impl Wanted {
    /// The extensions of the kinds of file that the API takes: of each media type under which the
    /// copy documents the download of a file, or of an avatar for a picture, in the order of their
    /// names.
    fn extensions(self) -> Vec<&'static str> {
        match self {
            Self::File => vec![
                "pdf", "pptx", "xlsx", "docx", "gif", "jpg", "jpeg", "png", "webp", "csv", "md",
                "txt",
            ],
            Self::Picture => vec!["gif", "jpg", "jpeg", "png", "webp"],
        }
    }
}

/// The file that the person chose last, until an upload takes it. A thread that panicked while it held
/// the lock left it whole, since each change of it is one step.
#[derive(Default)]
pub struct Uploads(Mutex<Latest>);

/// A file that the person chose, as the window gets it: the number by which the window names it,
/// its name and its size in bytes, and nothing of where it is.
#[derive(Serialize)]
pub struct ChosenFile {
    file: u32,
    name: String,
    size: u64,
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

/// Opens the system's file picker over the window, which offers the kinds of file that the API
/// takes of what is `wanted` ([`Wanted`]) under the window's words `words`, and gives the window the
/// file that the person chose, or `null` where they chose none. It is the file that the next upload sends, in the
/// place of the one that they chose before.
///
/// # Errors
///
/// Fails, as [`ChooseFailure::Unreadable`], where the file can't be read, of which the log gets the
/// line `file.unreadable`, at `error`, with the kind of the failure.
#[tauri::command]
pub async fn choose_file<R: Runtime>(
    app: AppHandle<R>,
    window: WebviewWindow<R>,
    wanted: Wanted,
    words: String,
) -> Result<Option<ChosenFile>, ChooseFailure> {
    let kinds = Kinds {
        words,
        extensions: wanted.extensions(),
    };
    let Some(path) = dialog(&app, move |device| device.choose_file(&window, kinds)).await else {
        return Ok(None);
    };
    let read = file_at(&app, path.clone(), Box::new(|_| ())).await;
    let file = read.map_err(|()| ChooseFailure::Unreadable)?;
    Ok(Some(ChosenFile {
        file: app.state::<Uploads>().0.lock().held().hold(path),
        name: file.name().to_owned(),
        size: file.size(),
    }))
}

/// Sends the file that the person chose as `file` with `request`, through the app's sender, and
/// gives the window the answer, or the failure. While it is under way, the message
/// `transfer` says under the number `transfer` how far it is, and `stop_transfer` ends it.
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
    let taken = app.state::<Uploads>().0.lock().held().take(file);
    let path = taken.ok_or_else(unreadable)?;
    let sends = {
        let app = app.clone();
        async move {
            let read = file_at(&app, path, tells(&app, transfer)).await;
            let file = Arc::new(read.map_err(|()| unreadable())?);
            let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
            let log = Arc::clone(app.state::<Arc<Log>>().inner());
            app.state::<Sender>()
                .upload(&request.0, &file, &device, &log)
                .await
                .map_err(|failure| match failure {
                    SendFailure::NoAnswer if file.is_lost() => unreadable(),
                    failure => UploadFailure::Sent(failure),
                })
        }
    };
    under_way(&app, transfer, sends)
        .await
        .unwrap_or(Err(UploadFailure::Own(OwnFailure::Stopped)))
}

/// The file at `path`, whose upload tells `tells` how far it is, read where the async runtime puts
/// blocking work. Where it can't be read, the log gets the line `file.unreadable`, at `error`, with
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
                .error("file.unreadable", &[("kind", kind.name())]);
        })
}
