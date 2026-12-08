//! What a shell test stands in for of the system, behind one trait (TEST-03).

use std::future::Future;
use std::io::{self, Write};
use std::path::PathBuf;
use std::pin::Pin;
use std::time::{Duration, SystemTime};

use tauri::Env;
use tauri_plugin_updater::Update;

use super::failure::FailureKind;

/// What a shell test stands in for of the system: the directory of the log, the standard
/// output, the clock, whether an installer put the app on the device, and the install of an
/// update with the opening of the app again.
pub trait Device: Send + Sync + 'static {
    /// The directory that holds the app's log file. `None` leaves it to the system's own place
    /// for an app's logs.
    fn log_dir(&self) -> Option<PathBuf>;

    /// Writes `line`, and the end of a line, to the standard output.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the standard output takes no more, as when
    /// what read it has gone.
    fn print(&self, line: &str) -> Result<(), FailureKind>;

    /// The time now.
    fn now(&self) -> SystemTime;

    /// Completes once `time` has passed.
    fn wait(&self, time: Duration) -> Pin<Box<dyn Future<Output = ()> + Send>>;

    /// Whether an installer put this app on the device, as the system's device reads it from the
    /// running program. An app that none did has no installed app to update.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system doesn't say where the running
    /// program is, as the system's device asks it on macOS alone.
    fn installed(&self) -> Result<bool, FailureKind>;

    /// Puts `package`, the package of `update`, in the place of the installed app. On Windows
    /// this starts the installer and ends this process, and the installer opens the app again.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the package doesn't carry the signature that
    /// `update` names, or can't be put in place.
    fn install(&self, update: &Update, package: &[u8]) -> Result<(), FailureKind>;

    /// Opens the app again, and ends this process.
    fn restart(&self, env: &Env);
}

/// The system that the app runs on.
pub struct SystemDevice;

impl Device for SystemDevice {
    fn log_dir(&self) -> Option<PathBuf> {
        None
    }

    fn print(&self, line: &str) -> Result<(), FailureKind> {
        writeln!(io::stdout().lock(), "{line}").map_err(|error| FailureKind::of(&error.kind()))
    }

    #[expect(
        clippy::disallowed_methods,
        reason = "the shell's one read of the system's clock (CODE-20)"
    )]
    fn now(&self) -> SystemTime {
        SystemTime::now()
    }

    #[expect(
        clippy::disallowed_methods,
        reason = "the shell's one wait on the system's clock (CODE-20)"
    )]
    fn wait(&self, time: Duration) -> Pin<Box<dyn Future<Output = ()> + Send>> {
        Box::pin(tokio::time::sleep(time))
    }

    fn installed(&self) -> Result<bool, FailureKind> {
        installed()
    }

    fn install(&self, update: &Update, package: &[u8]) -> Result<(), FailureKind> {
        update
            .install(package)
            .map_err(|error| FailureKind::of(&error))
    }

    fn restart(&self, env: &Env) {
        tauri::process::restart(env)
    }
}

/// Whether the running program is the one that an `.AppImage` started: the build marks the
/// program for the `.AppImage`, and the file that an update replaces is the one that the system
/// started.
#[cfg(target_os = "linux")]
fn installed() -> Result<bool, FailureKind> {
    use tauri::utils::config::BundleType;

    Ok(matches!(
        tauri::utils::platform::bundle_type(),
        Some(BundleType::AppImage)
    ) && Env::default().appimage.is_some())
}

/// Whether the running program is inside an `.app` bundle, which is what an update replaces.
#[cfg(target_os = "macos")]
fn installed() -> Result<bool, FailureKind> {
    let program = std::env::current_exe().map_err(|error| FailureKind::of(&error.kind()))?;
    Ok(program
        .ancestors()
        .any(|path| path.extension().is_some_and(|extension| extension == "app")))
}

/// Whether the build marked the running program for the setup program, which an update runs.
#[cfg(windows)]
fn installed() -> Result<bool, FailureKind> {
    use tauri::utils::config::BundleType;

    Ok(matches!(
        tauri::utils::platform::bundle_type(),
        Some(BundleType::Nsis)
    ))
}
