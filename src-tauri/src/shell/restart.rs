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
    /// The app runs on as it was.
    NotOpenedAgain,
}

/// Opens the app again, the version that is installed, and ends this process, once the clipboard
/// holds no secret that the app copied, and the lines of the log are in the file (SHELL-106).
///
/// # Errors
///
/// Fails where the code that opens the app again panics. The app then runs on as it was.
#[tauri::command]
pub async fn restart<R: Runtime>(app: AppHandle<R>) -> Result<(), OpenFailure> {
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    log.info("app.restarting", &[]);
    let opening = tauri::async_runtime::spawn_blocking({
        let log = Arc::clone(&log);
        move || {
            clipboard::clear(device.as_ref(), &log);
            log.flush();
            open_again(&app, device.as_ref());
        }
    });
    opening.await.map_err(|error| {
        let kind = FailureKind::of(&error);
        log.error("app.restart_failed", &[("kind", kind.name())]);
        OpenFailure::NotOpenedAgain
    })
}

/// Opens the app again on `device`, and ends this process, once Tauri has cleaned up what it holds
/// of `app`.
pub fn open_again<R: Runtime>(app: &AppHandle<R>, device: &dyn Device) {
    app.cleanup_before_exit();
    device.restart(&app.env());
}
