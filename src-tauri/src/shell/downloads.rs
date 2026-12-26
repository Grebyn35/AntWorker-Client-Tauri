//! The download of a file: the `choose_place` command, which opens the system's save panel, the
//! `download` command, which saves the file at the place that the person chose there, and the
//! `show_in_folder` command, which shows a saved file in its folder (SHELL-124 to SHELL-131). The
//! window names the place and the file by numbers, and never by a path.

use std::collections::BTreeMap;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::{AppHandle, Manager, Runtime, WebviewWindow};

use super::device::Device;
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::saves::Saves;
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
    /// Each download that broke, its place with what came of it, by the number of its transfer.
    broken: BTreeMap<u32, (Place, Partial)>,
}

/// A place that the person chose, by the number by which the window names it, and its path.
type Place = (u32, PathBuf);

impl Downloads {
    /// Drops what came of the download `transfer`, where it broke, and has `saves` hold that the window
    /// stopped it, in one step, so that one that breaks as the stop comes keeps nothing ([`Self::keep`]).
    /// Gives whether the stop ends the transfer ([`Saves::stop`]).
    pub fn stop(&self, transfer: u32, saves: &Saves) -> bool {
        let mut hand = self.0.lock().held();
        hand.broken.remove(&transfer);
        saves.stop(transfer)
    }

    /// Holds `broken`, what came of the download `transfer` with its place, for the next ask, but where the
    /// window has stopped it, which `saves` holds. No test can bring a stop between the two.
    fn keep(&self, transfer: u32, saves: &Saves, broken: (Place, Partial)) {
        let mut hand = self.0.lock().held();
        if !saves.is_stopped(transfer) {
            hand.broken.insert(transfer, broken);
        }
    }

    /// The place numbered `place`, with what came of the download `transfer`, where that broke and was
    /// to be saved there, or alone, where the person chose the place last.
    fn begins(&self, transfer: u32, place: u32) -> Option<(Place, Option<Partial>)> {
        let mut hand = self.0.lock().held();
        match hand.broken.remove(&transfer) {
            Some((chosen, partial)) if chosen.0 == place => Some((chosen, Some(partial))),
            _ => hand.place.take(place).map(|path| ((place, path), None)),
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
    let of_system = {
        let app = app.clone();
        // On Linux, a file of the person's names the folder.
        let read = move || app.path().download_dir().or_else(|_| app.path().home_dir());
        let read = tauri::async_runtime::spawn_blocking(read).await;
        // Where the read gives neither, the panel opens in the folder that the system picks.
        read.ok().and_then(Result::ok)
    };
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
    app.state::<Saves>().begins(transfer);
    let begun = app.state::<Downloads>().begins(transfer, place);
    let (place, partial) = begun.ok_or(own(OwnFailure::Unwritable))?;
    let saves = {
        let app = app.clone();
        async move { saves(&app, &request.0, (place, partial), size, transfer).await }
    };
    under_way(&app, transfer, saves)
        .await
        .unwrap_or(Err(own(OwnFailure::Stopped)))
}

/// Downloads the file that `request` names, of `size` bytes, as the transfer `transfer`, goes on from
/// what came of it, where it broke before, and saves it at `place`. The log gets the line
/// `download.broke`, at `warn`, where the connection broke, with the operation and the trace ID that
/// the answer gave, where it gave one (CODE-21), and `file.unwritable`, at `error`, where the device
/// takes the file nowhere, each with the kind of the failure and nothing of the path (SEC-11).
async fn saves<R: Runtime>(
    app: &AppHandle<R>,
    request: &DownloadRequest,
    (place, partial): (Place, Option<Partial>),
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
    let resumed = partial.is_some();
    let partial = match (partial, directory) {
        (Some(partial), _) => Ok(partial),
        (None, Some(directory)) => {
            let new = move || Partial::new(&directory);
            blocking(move || new().map_err(|error| FailureKind::of(&error.kind()))).await
        }
        (None, None) => Err(FailureKind::of(&ErrorKind::NotFound)),
    };
    let mut partial = partial.map_err(unwritable)?;
    let sender = app.state::<Sender>();
    let of = (size, &tells(app, transfer));
    let ended = sender
        .download(request, &mut partial, of, &device, &log)
        .await;
    let downloads = app.state::<Downloads>();
    let whole = match ended {
        Ok(whole) => whole,
        Err(Undownloaded::Broke(broken)) => {
            log.warn("download.broke", &broken.values());
            downloads.keep(transfer, &app.state::<Saves>(), (place, partial));
            return Err(DownloadFailure::Own(OwnFailure::Broke));
        }
        Err(Undownloaded::Sent(failure)) => {
            if matches!(failure, SendFailure::NoAnswer) && resumed {
                downloads.keep(transfer, &app.state::<Saves>(), (place, partial));
            }
            return Err(DownloadFailure::Sent(failure));
        }
        Err(Undownloaded::Unwritten(kind)) => return Err(unwritable(kind)),
    };
    let saving = app.state::<Saves>().came_whole(transfer);
    whole.written().await.map_err(unwritable)?;
    let saved = blocking(move || saving.save(device.as_ref(), partial, &place.1)).await;
    let is_saved = saved.map_err(unwritable)?;
    let stopped = DownloadFailure::Own(OwnFailure::Stopped);
    is_saved.then_some(()).ok_or(stopped)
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
    let saved = app.state::<Saves>().saved(transfer);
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
/// Fails, with the kind of the failure, as `work` does, and where it panics.
async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, FailureKind> + Send + 'static,
) -> Result<T, FailureKind> {
    let ended = tauri::async_runtime::spawn_blocking(work).await;
    ended.unwrap_or_else(|error| Err(FailureKind::of(&error)))
}

/// The name of a file that the API gave as `name`, as the save panel takes one, in which it names no
/// folder (SEC-17): `_` stands for each control character, for each character by which a system parts
/// the names of a path or which Windows takes in none, for each `%` of a name that holds two or more,
/// between which Windows' panel reads the name of a variable, such as one that holds a folder, and before a
/// name of dots and spaces alone, or of none.
fn file_name(name: &str) -> String {
    let names_variables = name.matches('%').count() > 1;
    let apart =
        |c: char| c.is_control() || r#"/\:*?"<>|"#.contains(c) || (c == '%' && names_variables);
    let name = name.replace(apart, "_");
    if name.trim_matches(['.', ' ']).is_empty() {
        format!("_{name}")
    } else {
        name
    }
}
