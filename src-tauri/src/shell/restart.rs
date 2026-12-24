//! The opening of the app again, which the window asks for where a screen threw (SHELL-105), and
//! with which a restart to an update ends (SHELL-014).

use std::sync::Arc;

use serde::Serialize;
use tauri::{AppHandle, Manager, Runtime};

use super::Device;
use super::clipboard;
use super::failure::FailureKind;
use super::log::Log;

/// Why the app was not opened again.
#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
pub enum OpenFailure {
    /// The code that opens it panicked. The app runs on.
    NotOpenedAgain,
}

/// Opens the app again, the version that is installed, and ends this process (SHELL-106).
///
/// # Errors
///
/// Fails as [`open_again`] does.
#[tauri::command]
pub async fn restart<R: Runtime>(app: AppHandle<R>) -> Result<(), OpenFailure> {
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    log.info("app.restarting", &[]);
    open_again(app, device, log).await
}

/// Opens the app again on `device`, and ends this process, where the async runtime puts blocking
/// work. Before that, it empties the clipboard of a secret that the app copied, as
/// [`clipboard::clear`] does, and has the lines of `log` in the file.
///
/// # Errors
///
/// Fails where the code that opens the app again panics, which the log gets the line
/// `app.restart_failed` of. The app then runs on.
pub async fn open_again<R: Runtime>(
    app: AppHandle<R>,
    device: Arc<dyn Device>,
    log: Arc<Log>,
) -> Result<(), OpenFailure> {
    let opening = tauri::async_runtime::spawn_blocking({
        let log = Arc::clone(&log);
        move || {
            clipboard::clear(device.as_ref(), &log);
            log.flush();
            device.restart(&app.env());
        }
    });
    opening.await.map_err(|error| {
        let kind = FailureKind::of(&error);
        log.error("app.restart_failed", &[("kind", kind.name())]);
        OpenFailure::NotOpenedAgain
    })
}
