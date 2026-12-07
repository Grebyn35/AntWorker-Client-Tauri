//! The updates: when the app asks for a newer version, what it does with one, and how the
//! person's restart installs it (ADR-0004).

use std::sync::{Arc, Mutex, PoisonError};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, Runtime, State};
use tauri_plugin_updater::{Update, UpdaterExt};

use super::Device;
use super::log::{Log, kind_of};

/// How long the app waits after it asked for a newer version before it asks again.
pub const UPDATE_CHECK_EVERY: Duration = Duration::from_secs(4 * 60 * 60);

/// The name of the message that tells the window that an update is ready.
const READY_MESSAGE: &str = "update_ready";

/// The update that is ready to install, where there is one.
#[derive(Default)]
pub struct Updates {
    ready: Mutex<Option<Arc<Ready>>>,
}

/// An update whose package is downloaded, and carries the signature that the update names.
struct Ready {
    update: Update,
    package: Vec<u8>,
}

impl Updates {
    fn ready(&self) -> Option<Arc<Ready>> {
        self.ready
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    fn set_ready(&self, ready: Ready) {
        *self.ready.lock().unwrap_or_else(PoisonError::into_inner) = Some(Arc::new(ready));
    }
}

/// What the window learns of an update that is ready.
#[derive(Clone, Serialize)]
pub struct ReadyUpdate {
    /// The version that the update installs.
    version: String,
}

/// Why a restart installed nothing.
#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
pub enum RestartFailure {
    /// No update is ready.
    NothingReady,
    /// The update could not be put in place. The installed app is as it was.
    InstallFailed,
}

/// Asks for a newer version now, and again each time [`UPDATE_CHECK_EVERY`] has passed, for as
/// long as the app runs. An app that no installer installed asks for none.
pub async fn watch<R: Runtime>(app: AppHandle<R>) {
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    if !device.installed() {
        app.state::<Arc<Log>>().info("update.off", &[]);
        return;
    }
    loop {
        check(&app).await;
        device.wait(UPDATE_CHECK_EVERY).await;
    }
}

/// Asks once for a newer version. One that is found is downloaded, and, once its signature is
/// checked, is ready, which the window is told. A failure is a line of the log and nothing else.
async fn check<R: Runtime>(app: &AppHandle<R>) {
    let log = app.state::<Arc<Log>>();
    let updates = app.state::<Updates>();
    let found = match app.updater() {
        Ok(updater) => updater.check().await,
        Err(error) => Err(error),
    };
    let update = match found {
        Ok(Some(update)) => update,
        Ok(None) => {
            log.info("update.none", &[]);
            return;
        }
        Err(error) => {
            log.warn("update.check_failed", &[("kind", &kind_of(&error))]);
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
            log.warn(
                "update.download_failed",
                &[("version", &update.version), ("kind", &kind_of(&error))],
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
        log.error("update.ready_not_told", &[("kind", &kind_of(&error))]);
    }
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
/// Fails where no update is ready, and where the update can't be put in place. The app then
/// runs on as it was, and the update stays ready.
#[tauri::command]
pub async fn restart_to_update<R: Runtime>(app: AppHandle<R>) -> Result<(), RestartFailure> {
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    let Some(ready) = app.state::<Updates>().ready() else {
        return Err(RestartFailure::NothingReady);
    };
    log.info("update.installing", &[("version", &ready.update.version)]);
    let env = app.env();
    let installing = tauri::async_runtime::spawn_blocking({
        let log = Arc::clone(&log);
        let app = app.clone();
        move || {
            // The lines above are in the file before the installer may end this process.
            log.flush();
            device.install(&ready.update, &ready.package)?;
            log.info("update.installed", &[("version", &ready.update.version)]);
            log.flush();
            app.cleanup_before_exit();
            device.restart(&env);
            Ok::<(), String>(())
        }
    });
    let kind = match installing.await {
        Ok(Ok(())) => return Ok(()),
        Ok(Err(kind)) => kind,
        Err(error) => kind_of(&error),
    };
    log.error("update.install_failed", &[("kind", &kind)]);
    Err(RestartFailure::InstallFailed)
}
