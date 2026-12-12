//! The `shell` area's part of the shell: the window with its limits, the log, the updates, the
//! device's region and name, the system's store of secrets, and the sender of the requests to the
//! API, with the device store of the installation's ID.
//!
//! This is the area's index file (ARCH-10).

mod device;
mod failure;
mod lock;
mod log;
#[cfg(target_os = "linux")]
mod machine_info;
mod region;
mod secrets;
mod sender;
mod update;
mod window;
mod window_line;

use std::sync::Arc;

use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Builder, Manager, Runtime};

pub use device::{Device, SystemDevice};
pub use failure::FailureKind;
pub use log::LOG_FILE;
pub use sender::ANSWER_BOUND;
pub use update::UPDATE_CHECK_EVERY;

use log::Log;
use sender::{Sender, Settings};

/// Adds the area to the app that `builder` builds: its commands, its log, and the updater that
/// it asks, on `device`. The area's own plugin comes first, so that its log is open, and takes
/// a panic, while the updater's is set up.
pub fn join<R: Runtime>(builder: Builder<R>, device: Arc<dyn Device>) -> Builder<R> {
    builder
        .plugin(plugin(device))
        .plugin(tauri_plugin_updater::Builder::new().build())
}

/// Starts the area, once the app is ready to open a window: it opens the window, and begins to
/// ask for updates.
///
/// # Errors
///
/// Fails where the system opens no window.
pub fn start<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let version = app.package_info().version.to_string();
    app.state::<Arc<Log>>()
        .info("app.started", &[("version", &version)]);
    window::open(app)?;
    tauri::async_runtime::spawn(update::watch(app.clone()));
    Ok(())
}

/// The area's plugin, whose settings, `plugins.shell` of the build's settings, are [`Settings`].
fn plugin<R: Runtime>(device: Arc<dyn Device>) -> TauriPlugin<R, Settings> {
    tauri::plugin::Builder::<R, Settings>::new("shell")
        .invoke_handler(tauri::generate_handler![
            window_line::log,
            region::region,
            sender::send,
            update::restart_to_update,
            update::update_status,
        ])
        .setup(move |app, api| {
            let log = Arc::new(Log::open(app, Arc::clone(&device))?);
            log::record_panics(Arc::clone(&log));
            let data_dir = device.data_dir().or_else(|| app.path().app_data_dir().ok());
            let sender = Sender::new(
                api.config().api.clone(),
                app.config().identifier.clone(),
                data_dir,
                Arc::clone(&device),
                Arc::clone(&log),
            )
            .map_err(|kind| format!("the sender can't be made: {}", kind.name()))?;
            app.manage(sender);
            app.manage(log);
            app.manage(update::Updates::default());
            app.manage(device);
            Ok(())
        })
        .build()
}
