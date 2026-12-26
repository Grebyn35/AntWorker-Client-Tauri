//! The download of a file: the `choose_place` command, which opens the system's save panel, the
//! `download` command, which saves the file at the place that the person chose there, and the
//! `show_in_folder` command, which shows a saved file in its folder (SHELL-124 to SHELL-131). The
//! window names the place and the file by numbers, and never by a path.

use std::collections::BTreeMap;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Condvar, Mutex};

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
pub struct Downloads {
    hand: Mutex<InHand>,
    /// Told as each copy of a download to its place ends.
    copy_ended: Condvar,
}

/// What [`Downloads`] holds.
#[derive(Default)]
struct InHand {
    /// The place that the person chose last, until a download takes it.
    place: Latest,
    /// The folder in which the person chose a place last, which the next panel shows.
    folder: Option<PathBuf>,
    /// Each download that broke, its place with what came of it, by the number of its transfer.
    broken: BTreeMap<u32, (Place, Partial)>,
    /// Where each file was saved, by the number of its transfer.
    saved: BTreeMap<u32, PathBuf>,
    /// How far the copy to its place is of each download, by the number of its transfer, from its start
    /// or from the window's stop of the transfer.
    copies: BTreeMap<u32, Copying>,
}

/// A place that the person chose, by the number by which the window names it, and its path.
type Place = (u32, PathBuf);

/// The copy of a download that came whole, to its place.
#[derive(Default)]
struct Copying {
    /// Whether it has begun, which a stop may come before.
    is_under_way: bool,
    /// The file beside the place into which it is copied, once that is made.
    beside: Option<PathBuf>,
    stage: Stage,
}

/// How far a [`Copying`] is.
#[derive(Default)]
enum Stage {
    /// The file beside the place is written, which a stop ends.
    #[default]
    Written,
    /// The window stopped the download, so that the file beside the place goes once it is written.
    Stopped,
    /// The file beside the place takes the place's name, which no stop ends.
    TakesPlace,
}

impl Downloads {
    /// Drops what came of the transfer `transfer`, where it is a download that broke, and has the copy
    /// of it end that is under way, or that begins before the transfer has ended. Gives whether the stop
    /// ends the transfer: not where its file takes its place, or has.
    pub fn stop(&self, transfer: u32) -> bool {
        let mut hand = self.hand.lock().held();
        hand.broken.remove(&transfer);
        let is_saved = hand.saved.contains_key(&transfer);
        let stage = &mut hand.copies.entry(transfer).or_default().stage;
        if is_saved || matches!(stage, Stage::TakesPlace) {
            return false;
        }
        *stage = Stage::Stopped;
        true
    }

    /// Waits until each copy of a download to its place that is under way has ended, as where what may
    /// end the app may also leave it running. It blocks its thread.
    pub fn wait_for_copies(&self) {
        let mut hand = self.hand.lock().held();
        while hand.copies.values().any(|copy| copy.is_under_way) {
            hand = self.copy_ended.wait(hand).held();
        }
    }

    /// Removes each file that stands beside its place while a download is copied into it, as the app
    /// ends, which ends the copy. Where the system doesn't, `log` gets the line `file.unremoved`, at
    /// `error`, with the kind of the failure and nothing of the path (SEC-11).
    #[expect(
        clippy::disallowed_methods,
        reason = "each caller runs on the thread that ends the app, or where the async runtime puts blocking work (CODE-07)"
    )]
    pub fn clear(&self, log: &Log) {
        for copy in self.hand.lock().held().copies.values() {
            let removed = copy.beside.as_ref().map(std::fs::remove_file);
            // One that took its place's name meanwhile isn't there.
            if let Some(Err(error)) = removed
                && error.kind() != ErrorKind::NotFound
            {
                let kind = FailureKind::of(&error.kind());
                log.error("file.unremoved", &[("kind", kind.name())]);
            }
        }
    }

    /// The place numbered `place`, with what came of the download `transfer`, where that broke and was
    /// to be saved there, or alone, where the person chose the place last.
    fn begins(&self, transfer: u32, place: u32) -> Option<(Place, Option<Partial>)> {
        let mut hand = self.hand.lock().held();
        hand.copies.remove(&transfer);
        hand.saved.remove(&transfer);
        match hand.broken.remove(&transfer) {
            Some((chosen, partial)) if chosen.0 == place => Some((chosen, Some(partial))),
            _ => hand.place.take(place).map(|path| ((place, path), None)),
        }
    }

    /// Copies `partial`, what came of the download `transfer`, which is the whole file, to its place,
    /// `path`: into a file beside it, which then takes its name, so that what stands there is whole or
    /// as it was. Gives whether it did, which it doesn't where the window stopped the download
    /// meanwhile ([`Self::stop`]). It may block its thread.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system doesn't let the file be written there.
    fn save(
        &self,
        device: &dyn Device,
        transfer: u32,
        partial: Partial,
        path: PathBuf,
    ) -> Result<bool, FailureKind> {
        let change = |how: &dyn Fn(&mut Copying)| {
            how(self.hand.lock().held().copies.entry(transfer).or_default());
        };
        change(&|copy| copy.is_under_way = true);
        let whole = partial.copied_beside(&path, device, |beside| {
            change(&|copy| copy.beside = Some(beside.to_owned()));
        });
        let is_stopped = {
            let mut hand = self.hand.lock().held();
            let stage = &mut hand.copies.entry(transfer).or_default().stage;
            let is_stopped = matches!(stage, Stage::Stopped);
            if !is_stopped {
                *stage = Stage::TakesPlace;
            }
            is_stopped
        };
        // Dropped, the file beside the place goes.
        let saved = whole.and_then(|whole| {
            if !is_stopped {
                let taken = whole.persist(&path);
                taken.map_err(|failure| FailureKind::of(&failure.error.kind()))?;
            }
            Ok(!is_stopped)
        });
        let mut hand = self.hand.lock().held();
        hand.copies.remove(&transfer);
        if matches!(saved, Ok(true)) {
            hand.saved.insert(transfer, path);
        }
        drop(hand);
        self.copy_ended.notify_all();
        saved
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
    let last = app.state::<Downloads>().hand.lock().held().folder.clone();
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
    let mut hand = downloads.hand.lock().held();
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
    match ended {
        Ok(()) => {}
        Err(Undownloaded::Broke(broken)) => {
            log.warn("download.broke", &broken.values());
            let mut hand = downloads.hand.lock().held();
            hand.broken.insert(transfer, (place, partial));
            return Err(DownloadFailure::Own(OwnFailure::Broke));
        }
        Err(Undownloaded::Sent(failure)) => {
            if matches!(failure, SendFailure::NoAnswer) && resumed {
                let mut hand = downloads.hand.lock().held();
                hand.broken.insert(transfer, (place, partial));
            }
            return Err(DownloadFailure::Sent(failure));
        }
        Err(Undownloaded::Unwritten(kind)) => return Err(unwritable(kind)),
    }
    let app = app.clone();
    let saved = blocking(move || {
        let downloads = app.state::<Downloads>();
        downloads.save(device.as_ref(), transfer, partial, place.1)
    });
    let saved = saved.await;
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
    let downloads = app.state::<Downloads>();
    let saved = downloads.hand.lock().held().saved.get(&transfer).cloned();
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
/// the names of a path or which Windows takes in none, and before a name of dots and spaces alone, or
/// of none.
fn file_name(name: &str) -> String {
    let apart = |c: char| c.is_control() || r#"/\:*?"<>|"#.contains(c);
    let name = name.replace(apart, "_");
    if name.trim_matches(['.', ' ']).is_empty() {
        format!("_{name}")
    } else {
        name
    }
}
