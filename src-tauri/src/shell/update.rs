//! The updates: when the app asks for a newer version, what it does with one, and how the
//! person's restart installs it (ADR-0004), and the version that runs, which the window reads.

use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, Runtime, State};
use tauri_plugin_updater::{Update, Updater, UpdaterExt};

use super::Device;
use super::clipboard;
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::restart::{OpenFailure, open_again};

/// How long the app waits after a check, with the download that it made, has ended, before it
/// asks for a newer version again.
pub const UPDATE_CHECK_EVERY: Duration = Duration::from_secs(4 * 60 * 60);

/// The name of the message that tells the window that an update is ready.
const READY_MESSAGE: &str = "update_ready";

/// The update that is ready to install, where there is one.
#[derive(Default)]
pub struct Updates {
    /// Each change of it is one assignment, so what a thread that panicked left is whole.
    ready: Mutex<Option<Arc<Ready>>>,
}

/// An update whose package is downloaded, and carries the signature that the update names.
struct Ready {
    update: Update,
    package: Vec<u8>,
}

impl Updates {
    fn ready(&self) -> Option<Arc<Ready>> {
        self.ready.lock().held().clone()
    }

    fn set_ready(&self, ready: Ready) {
        *self.ready.lock().held() = Some(Arc::new(ready));
    }
}

/// What the window learns of an update that is ready.
#[derive(Clone, Serialize)]
pub struct ReadyUpdate {
    /// The version that the update installs.
    version: String,
}

/// Why a restart to an update didn't open the app as the new version.
#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
pub enum RestartFailure {
    /// No update is ready.
    NothingReady,
    /// The update could not be put in place. The installed app is as it was.
    InstallFailed,
    /// The update was put in place, and the app was not opened again.
    NotOpenedAgain,
}

impl From<OpenFailure> for RestartFailure {
    fn from(failure: OpenFailure) -> Self {
        match failure {
            OpenFailure::NotOpenedAgain => Self::NotOpenedAgain,
        }
    }
}

/// Whether the app asks for updates: with the updater that it asks, or for none, and why.
enum Asking {
    /// An installer put the app on the device, and Tauri's updater is made.
    With(Box<Updater>),
    /// No installer put the app on the device.
    Off,
    /// The device can't tell whether an installer put the app there, or Tauri's updater can't be
    /// made, for a failure of this kind.
    Unavailable(FailureKind),
}

/// Starts to ask for a newer version, now and again once [`UPDATE_CHECK_EVERY`] has passed after
/// each check has ended, for as long as the app runs. An app that no installer installed asks for
/// none. Neither does one of which the device can't tell whether an installer put it there, or
/// for which Tauri's updater can't be made, which the log says as a failure that the app doesn't
/// make good: what keeps either, such as a path that holds a symbolic link on macOS, stays for as
/// long as the app runs.
///
/// It decides before it returns, as the app starts, and an answer that asks for none holds no
/// updater to ask with: the line of the log that says why the app asks for none is written by an
/// arm that starts nothing (SHELL-011).
pub fn watch<R: Runtime>(app: &AppHandle<R>) {
    let log = app.state::<Arc<Log>>();
    match asking(app) {
        Asking::With(updater) => {
            tauri::async_runtime::spawn(ask(app.clone(), *updater));
        }
        Asking::Off => log.info("update.off", &[]),
        Asking::Unavailable(kind) => log.error("update.unavailable", &[("kind", kind.name())]),
    }
}

/// Whether `app` asks for updates, as the device reads whether an installer put it there.
fn asking<R: Runtime>(app: &AppHandle<R>) -> Asking {
    match app.state::<Arc<dyn Device>>().installed() {
        Ok(true) => match app.updater() {
            Ok(updater) => Asking::With(Box::new(updater)),
            Err(error) => Asking::Unavailable(FailureKind::of(&error)),
        },
        Ok(false) => Asking::Off,
        Err(kind) => Asking::Unavailable(kind),
    }
}

/// Asks `updater` for a newer version now, and again once [`UPDATE_CHECK_EVERY`] has passed after
/// each check has ended, for as long as the app runs.
async fn ask<R: Runtime>(app: AppHandle<R>, updater: Updater) {
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    loop {
        check(&app, &updater).await;
        device.wait(UPDATE_CHECK_EVERY).await;
    }
}

/// Asks `updater` once for a newer version. One that is found, and is not the one that is ready
/// already, is downloaded, and, once its signature is checked, is ready, which the window is
/// told. A failure is a line of the log and nothing else.
async fn check<R: Runtime>(app: &AppHandle<R>, updater: &Updater) {
    let log = app.state::<Arc<Log>>();
    let updates = app.state::<Updates>();
    let update = match updater.check().await {
        Ok(Some(update)) => update,
        Ok(None) => {
            log.info("update.none", &[]);
            return;
        }
        Err(error) => {
            let kind = FailureKind::of(&error);
            log.warn("update.check_failed", &[("kind", kind.name())]);
            return;
        }
    };
    if updates
        .ready()
        .is_some_and(|ready| ready.update.version == update.version)
    {
        return;
    }
    log.info("update.found", &[("version", &update.version)]);
    let package = match update.download(|_, _| {}, || {}).await {
        Ok(package) => package,
        Err(error) => {
            let kind = FailureKind::of(&error);
            log.warn(
                "update.download_failed",
                &[("version", &update.version), ("kind", kind.name())],
            );
            return;
        }
    };
    let ready = ReadyUpdate {
        version: update.version.clone(),
    };
    updates.set_ready(Ready { update, package });
    log.info("update.ready", &[("version", &ready.version)]);
    if let Err(error) = app.emit(READY_MESSAGE, ready) {
        let kind = FailureKind::of(&error);
        log.error("update.ready_not_told", &[("kind", kind.name())]);
    }
}

/// The version of the app that runs, which is the version of the shell's package in
/// `src-tauri/Cargo.toml`, and which the account menu shows (SHELL-075).
#[tauri::command]
pub fn version<R: Runtime>(app: AppHandle<R>) -> String {
    app.package_info().version.to_string()
}

/// The update that is ready to install, or none.
#[tauri::command]
pub fn update_status(updates: State<'_, Updates>) -> Option<ReadyUpdate> {
    updates.ready().map(|ready| ReadyUpdate {
        version: ready.update.version.clone(),
    })
}

/// Installs the update that is ready, and opens the app again as the new version.
///
/// # Errors
///
/// Fails where no update is ready, where the update can't be put in place, and, once it is in
/// place, as [`open_again`] does. The app then runs on, and an update that was ready stays so.
#[tauri::command]
pub async fn restart_to_update<R: Runtime>(app: AppHandle<R>) -> Result<(), RestartFailure> {
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    let Some(ready) = app.state::<Updates>().ready() else {
        return Err(RestartFailure::NothingReady);
    };
    install(ready, Arc::clone(&device), &log).await?;
    Ok(open_again(app, device, log).await?)
}

/// Puts `ready` in place through `device`, off the async runtime's threads, with the lines of `log`
/// about it.
///
/// # Errors
///
/// Fails where the update can't be put in place, which `log` then says.
async fn install(
    ready: Arc<Ready>,
    device: Arc<dyn Device>,
    log: &Arc<Log>,
) -> Result<(), RestartFailure> {
    log.info("update.installing", &[("version", &ready.update.version)]);
    let installing = tauri::async_runtime::spawn_blocking({
        let log = Arc::clone(log);
        move || {
            // A secret that the app copied leaves the clipboard before the installer may end
            // this process (SHELL-071), and the lines above are in the file.
            clipboard::clear(device.as_ref(), &log);
            log.flush();
            device.install(&ready.update, &ready.package)?;
            log.info("update.installed", &[("version", &ready.update.version)]);
            Ok::<(), FailureKind>(())
        }
    });
    installing
        .await
        .unwrap_or_else(|error| Err(FailureKind::of(&error)))
        .map_err(|kind| {
            log.error("update.install_failed", &[("kind", kind.name())]);
            RestartFailure::InstallFailed
        })
}
