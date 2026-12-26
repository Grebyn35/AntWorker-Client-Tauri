//! The download of a file: the `choose_place` command, which opens the system's save panel, the
//! `download` command, which saves the file at the place that the person chose there, and the
//! `show_in_folder` command, which shows a saved file in its folder (SHELL-124 to SHELL-131). The
//! window names the place and the file by numbers, and never by a path.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::{AppHandle, Manager, Runtime, WebviewWindow};

use super::device::Device;
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::sender::{Partial, SendFailure, Sender, Undownloaded};
use super::transfers::{Latest, OwnFailure, dialog, tells, under_way};
use crate::contract::FromObject;
use crate::contract::requests::DownloadRequest;

/// What the shell holds of the downloads. A thread that panicked while it held the lock left each
/// part whole, since each change of it is one step.
#[derive(Default)]
pub struct Downloads(Mutex<InHand>);

/// What [`Downloads`] holds.
#[derive(Default)]
struct InHand {
    /// The place that the person chose last, until a download takes it.
    place: Latest,
    /// The folder in which the person chose a place last, which the next panel shows.
    folder: Option<PathBuf>,
    /// The place of each download that broke, with what came of it, by the number of its transfer.
    broken: BTreeMap<u32, (PathBuf, Partial)>,
    /// Where each file was saved, by the number of its transfer.
    saved: BTreeMap<u32, PathBuf>,
    /// The file beside its place into which each download is copied that came whole, by the number of
    /// its transfer, while it is.
    copied: BTreeMap<u32, PathBuf>,
}

impl Downloads {
    /// Drops what came of the download `transfer`, where it broke.
    pub fn forget(&self, transfer: u32) {
        self.0.lock().held().broken.remove(&transfer);
    }

    /// Removes each file that stands beside its place while a download is copied into it, as the app
    /// ends, which ends the copy.
    #[expect(
        clippy::disallowed_methods,
        reason = "the app ends, so that no async code waits for the thread (CODE-07)"
    )]
    pub fn clear(&self) {
        for beside in self.0.lock().held().copied.values() {
            // One that took its place's name meanwhile isn't there.
            drop(std::fs::remove_file(beside));
        }
    }

    /// The place of the download `transfer`, with what came of it, where it broke, or the place
    /// numbered `place`, where the person chose that last.
    fn begins(&self, transfer: u32, place: u32) -> Option<(PathBuf, Option<Partial>)> {
        let mut hand = self.0.lock().held();
        match hand.broken.remove(&transfer) {
            Some((path, partial)) => Some((path, Some(partial))),
            None => hand.place.take(place).map(|path| (path, None)),
        }
    }
}

/// A place that the person chose for a file, as the window gets it: the number by which the window
/// names it, the file's name there, and the name of its folder, and nothing of where that is.
#[derive(Serialize)]
pub struct ChosenPlace {
    place: u32,
    name: String,
    folder: String,
}

/// How a download ends where it doesn't succeed.
#[derive(Serialize)]
#[serde(untagged)]
pub enum DownloadFailure {
    /// As a request that the window sent ends (ARCH-05).
    Sent(SendFailure),
    /// For a reason of the shell's own.
    Own(OwnFailure),
}

/// How the showing of a file in its folder fails for the window.
#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ShowFailure {
    /// The system didn't show the folder, of which the log has a line, or the window named a download
    /// that saved no file.
    NotShown,
}

/// Opens the system's save panel over the window, with `name` filled in as [`file_name`] writes it,
/// in the folder in which the person chose a place last, or, before they did, in the one that the
/// system keeps for downloads, or in their home folder where it keeps none, and gives the window the
/// place that the person chose, or `null` where they chose none. It is the place of the next
/// download, instead of the one that they chose before.
#[tauri::command]
pub async fn choose_place<R: Runtime>(
    app: AppHandle<R>,
    window: WebviewWindow<R>,
    name: String,
) -> Option<ChosenPlace> {
    let last = app.state::<Downloads>().0.lock().held().folder.clone();
    let paths = app.path();
    let of_system = paths.download_dir().or_else(|_| paths.home_dir()).ok();
    let path = dialog(&app, move |device| {
        let folder = last.or_else(|| device.downloads_dir()).or(of_system);
        device.choose_place(&window, &file_name(&name), folder.as_deref())
    })
    .await?;
    let folder = path.parent()?.to_owned();
    let chosen = |of: &Path| {
        let name = of.file_name().unwrap_or(of.as_os_str());
        name.to_string_lossy().into_owned()
    };
    let (name, folder_name) = (chosen(&path), chosen(&folder));
    let downloads = app.state::<Downloads>();
    let mut hand = downloads.0.lock().held();
    hand.folder = Some(folder);
    Some(ChosenPlace {
        place: hand.place.hold(path),
        name,
        folder: folder_name,
    })
}

/// Downloads the file of `size` bytes that `request` names, through the app's sender, and saves it at
/// the place that the person chose as `place`. While it is under way, the message `transfer` says
/// under the number `transfer` how far it is, and `stop_transfer` ends it. One that broke goes on
/// where it did, once the window asks for it again under its number.
///
/// # Errors
///
/// Fails as [`DownloadFailure`] says.
#[tauri::command]
pub async fn download<R: Runtime>(
    app: AppHandle<R>,
    request: FromObject<DownloadRequest>,
    place: u32,
    size: u64,
    transfer: u32,
) -> Result<(), DownloadFailure> {
    let own = DownloadFailure::Own;
    let begun = app.state::<Downloads>().begins(transfer, place);
    let (path, partial) = begun.ok_or(own(OwnFailure::Unwritable))?;
    let saves = {
        let app = app.clone();
        async move { saves(&app, &request.0, (path, partial), size, transfer).await }
    };
    under_way(&app, transfer, saves)
        .await
        .unwrap_or(Err(own(OwnFailure::Stopped)))
}

/// Downloads the file that `request` names, of `size` bytes, as the transfer `transfer`, goes on from
/// what came of it, where something did, and saves it at `path`. The log gets the line
/// `download.broke`, at `warn`, where the connection broke, and `file.unwritable`, at `error`, where
/// the device takes the file nowhere, each with the kind of the failure and nothing of the path
/// (SEC-11).
async fn saves<R: Runtime>(
    app: &AppHandle<R>,
    request: &DownloadRequest,
    (path, partial): (PathBuf, Option<Partial>),
    size: u64,
    transfer: u32,
) -> Result<(), DownloadFailure> {
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    let unwritable = |kind: FailureKind| {
        log.error("file.unwritable", &[("kind", kind.name())]);
        DownloadFailure::Own(OwnFailure::Unwritable)
    };
    let directory = device
        .cache_dir()
        .or_else(|| app.path().app_cache_dir().ok());
    let partial = match (partial, directory) {
        (Some(partial), _) => Ok(partial),
        (None, Some(directory)) => blocking(move || Partial::new(&directory)).await,
        (None, None) => Err(FailureKind::of(&std::io::ErrorKind::NotFound)),
    };
    let mut partial = partial.map_err(unwritable)?;
    let sender = app.state::<Sender>();
    let of = (size, &tells(app, transfer));
    let ended = sender
        .download(request, &mut partial, of, &device, &log)
        .await;
    let downloads = app.state::<Downloads>();
    match ended {
        Ok(()) => {}
        Err(Undownloaded::Broke(kind)) => {
            log.warn("download.broke", &[("kind", kind.name())]);
            let mut hand = downloads.0.lock().held();
            hand.broken.insert(transfer, (path, partial));
            return Err(DownloadFailure::Own(OwnFailure::Broke));
        }
        Err(Undownloaded::Sent(failure)) => {
            if matches!(failure, SendFailure::NoAnswer) && !partial.is_empty() {
                let mut hand = downloads.0.lock().held();
                hand.broken.insert(transfer, (path, partial));
            }
            return Err(DownloadFailure::Sent(failure));
        }
        Err(Undownloaded::Unwritten(kind)) => return Err(unwritable(kind)),
    }
    let saved = {
        let (app, path) = (app.clone(), path.clone());
        blocking(move || {
            let downloads = app.state::<Downloads>();
            let ended = partial.save(&path, |beside| {
                let mut hand = downloads.0.lock().held();
                hand.copied.insert(transfer, beside.to_owned());
            });
            downloads.0.lock().held().copied.remove(&transfer);
            ended
        })
        .await
    };
    saved.map_err(unwritable)?;
    downloads.0.lock().held().saved.insert(transfer, path);
    Ok(())
}

/// Shows the file that the download `transfer` saved in its folder, as the system shows one.
///
/// # Errors
///
/// Fails, as [`ShowFailure::NotShown`], where the system doesn't show it, of which the log gets the
/// line `folder.failed`, at `error`, with the kind of the failure, and where the download saved none.
#[tauri::command]
pub async fn show_in_folder<R: Runtime>(
    app: AppHandle<R>,
    transfer: u32,
) -> Result<(), ShowFailure> {
    let downloads = app.state::<Downloads>();
    let saved = downloads.0.lock().held().saved.get(&transfer).cloned();
    let path = saved.ok_or(ShowFailure::NotShown)?;
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    tauri::async_runtime::spawn_blocking(move || device.show_in_folder(&path))
        .await
        .unwrap_or_else(|error| Err(FailureKind::of(&error)))
        .map_err(|kind| {
            let log = app.state::<Arc<Log>>();
            log.error("folder.failed", &[("kind", kind.name())]);
            ShowFailure::NotShown
        })
}

/// Does `work` where the async runtime puts blocking work.
///
/// # Errors
///
/// Fails, with the kind of the failure, as `work` does.
async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> std::io::Result<T> + Send + 'static,
) -> Result<T, FailureKind> {
    match tauri::async_runtime::spawn_blocking(work).await {
        Ok(ended) => ended.map_err(|error| FailureKind::of(&error.kind())),
        Err(error) => Err(FailureKind::of(&error)),
    }
}

/// The name of a file that the API gave as `name`, as the save panel takes one, in which it names no
/// folder and no device (SEC-17): `_` stands for each character by which a system parts the names of
/// a path or marks one, and for each that shows nothing, and before a name of dots and spaces alone,
/// or of none.
fn file_name(name: &str) -> String {
    let apart = |c: char| c.is_control() || r#"/\:*?"<>|"#.contains(c);
    let name = name.replace(apart, "_");
    if name.trim_matches(['.', ' ']).is_empty() {
        format!("_{name}")
    } else {
        name
    }
}
