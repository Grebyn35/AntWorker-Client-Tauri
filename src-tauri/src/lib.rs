//! The shell: the half of the app that is a program on the device.
//!
//! This is the shell's composition file (ARCH-12): it names each area that has a part in the
//! shell, and joins the areas into one app.

pub mod contract;
mod shell;
mod startup;

use std::sync::Arc;

use tauri::{App, Builder, Context, Runtime};

pub use shell::{
    ANSWER_BOUND, Choice, Cleared, Computer, Device, EXTENSIONS, FailureKind, Kinds, LOG_FILE,
    Over, SystemDevice, UPDATE_CHECK_EVERY, openable,
};

/// Runs the app on this device until its window closes.
///
/// # Panics
///
/// Panics where the app can't be built from what the build holds, such as a setting of the
/// updater that doesn't parse, and where `shell` can't start, such as where the system opens no
/// window, which Tauri panics on as the app runs.
#[expect(
    clippy::panic,
    reason = "an app that can't be built from what its build holds has nothing to run, and says why as it ends"
)]
pub fn run() {
    // The builder sets its own menu on macOS, the system's standard one, which the app keeps: a
    // field takes the system's keys there, such as copy and paste, through that menu alone.
    match build(
        Builder::default(),
        context(),
        Arc::new(SystemDevice::default()),
    ) {
        Ok(app) => app.run(|_, _| {}),
        Err(error) => panic!("the app could not be built: {error}"),
    }
}

/// What the build holds for the app: its settings, the window's files, and the window's grants.
#[must_use]
pub fn context<R: Runtime>() -> Context<R> {
    tauri::generate_context!()
}

/// Builds the app from its areas, on `device`.
///
/// # Errors
///
/// Fails where Tauri can't build the app from `context`, or the plugin of an area can't start. The
/// areas themselves start once the app runs.
pub fn build<R: Runtime>(
    builder: Builder<R>,
    context: Context<R>,
    device: Arc<dyn Device>,
) -> tauri::Result<App<R>> {
    shell::join(builder, device)
        .plugin(startup::plugin())
        .setup(|app| {
            // The sender asks `startup` for its answers, and tells it of the refusals that it
            // answers by itself, from the first request on (ADR-0034), and the telemetry asks it
            // whether the person consents.
            shell::answer_with(app.handle(), startup::answers(app.handle()));
            shell::consent_with(app.handle(), startup::consents(app.handle()));
            shell::start(app.handle())?;
            startup::start(app.handle());
            Ok(())
        })
        .build(context)
}
