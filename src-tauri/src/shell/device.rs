//! What a shell test stands in for of the system, behind one trait (TEST-03).

use std::fs::File;
use std::future::Future;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::pin::Pin;
#[cfg(target_os = "macos")]
use std::process::Command;
use std::time::{Duration, SystemTime};

use raw_window_handle::{HasDisplayHandle, HasWindowHandle};
use tauri::{Env, Url};
use tauri_plugin_updater::Update;
use tempfile::NamedTempFile;
use zeroize::Zeroizing;

use super::computer::Computer;
use super::failure::FailureKind;
use super::secrets;
use super::system_clipboard::{Cleared, SystemClipboard};

/// What a shell test stands in for of the system: the directory of the log, the standard
/// output, the clock, the passing of time, the generator of random numbers, whether an installer
/// put the app on the device, the install of an update with the opening of the app again, the
/// setting of how dates and numbers are written, the system's store of secrets, the directory of
/// the device store, the device's name, the system's clipboard, the system's opener of addresses, the
/// system's file picker and save panel, the directory of what the app may lose, the person's folder
/// for downloads, the copy of a download to its place, and the showing of a file in its folder.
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

    /// A number from the system's generator of random numbers.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the generator gives none.
    fn random(&self) -> Result<u32, FailureKind>;

    /// Fills `bytes` from the system's generator of random numbers.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the generator gives none.
    fn random_bytes(&self, bytes: &mut [u8]) -> Result<(), FailureKind>;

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

    /// The system's setting of how dates and numbers are written, as the system names it, such as
    /// `sv-SE` on Windows, `en_SE` on macOS and `sv_SE.UTF-8` on Linux, or `None` where the
    /// system holds none.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system holds a setting that can't be read.
    fn region_setting(&self) -> Result<Option<String>, FailureKind>;

    /// The secret that the system's store of secrets holds for the app `app`, by its
    /// identifier, under `name`, or `None` where it holds none. It may block its thread, as
    /// while the system asks the person to let the app read it.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the store can't be reached, or can't read
    /// what it holds under `name`.
    fn secret(&self, app: &str, name: &str) -> Result<Option<Zeroizing<String>>, FailureKind>;

    /// Writes `secret` into the system's store of secrets, for the app `app` under `name`, in
    /// place of what the store held there. It may block its thread, as [`Device::secret`] does.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the store can't be reached, or doesn't take
    /// `secret`.
    fn set_secret(&self, app: &str, name: &str, secret: &str) -> Result<(), FailureKind>;

    /// Removes what the system's store of secrets holds for the app `app` under `name`, where
    /// it holds something. It may block its thread, as [`Device::secret`] does.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the store can't be reached, or can't remove
    /// what it holds there.
    fn remove_secret(&self, app: &str, name: &str) -> Result<(), FailureKind>;

    /// The directory that holds the device store. `None` leaves it to the system's own place for
    /// an app's data.
    fn data_dir(&self) -> Option<PathBuf>;

    /// The name that the system gives the computer, or `None` where it gives none. It may block
    /// its thread, as while it reads a file.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system holds a name that can't be read.
    fn device_name(&self) -> Result<Option<String>, FailureKind>;

    /// Puts `text` on the system's clipboard, in the place of what it held.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the clipboard doesn't take it.
    fn copy(&self, text: &str) -> Result<(), FailureKind>;

    /// Puts the secret `text` on the system's clipboard, in the place of what it held, with the
    /// system's mark for a history of the clipboard, and keeps what tells whether something was
    /// copied since, for [`Device::clear_secret`].
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the clipboard doesn't take it, and where what
    /// tells whether something was copied since can't be read once the clipboard took it. In that
    /// case it empties the clipboard first, or fails with the kind of the emptying's failure where
    /// the clipboard can't be emptied, and [`Device::clear_secret`] finds no secret after it.
    fn copy_secret(&self, text: &str) -> Result<(), FailureKind>;

    /// Empties the system's clipboard where it holds the secret of the last
    /// [`Device::copy_secret`], with nothing copied since, and says what it did. A secret is
    /// cleared once: a second call finds none.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the clipboard can't be read or emptied.
    fn clear_secret(&self) -> Result<Cleared, FailureKind>;

    /// Gives the system's opener `address`, which opens it in the program that the system names
    /// for it (SHELL-072).
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the opener doesn't take it.
    fn open_page(&self, address: &Url) -> Result<(), FailureKind>;

    /// Opens the system's file picker over the window `over`, which offers the files of `kinds`, and
    /// completes with the path of the file that the person chose, or with `None` where they chose
    /// none. It is called on the thread that runs the window, from which the system opens it.
    fn choose_file(&self, over: &dyn Over, kinds: Kinds) -> Choice;

    /// The directory of the files that the app may lose at any time. `None` leaves it to the system's
    /// own place for an app's.
    fn cache_dir(&self) -> Option<PathBuf>;

    /// The person's folder for downloads. `None` leaves it to the system's own.
    fn downloads_dir(&self) -> Option<PathBuf>;

    /// Opens the system's save panel over the window `over`, with the file's name `name` filled in and
    /// the folder `folder` open, where one is given, and completes with the path that the person
    /// chose, or with `None` where they chose none. It is called on the thread that runs the window, from
    /// which the system opens it.
    fn choose_place(&self, over: &dyn Over, name: &str, folder: Option<&Path>) -> Choice;

    /// Copies the bytes of `from`, a file that came whole, from where it stands, into `to`, a new file
    /// beside the place that the person chose, and gives them to the device to keep. It may block its
    /// thread.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system doesn't take them.
    fn copy_bytes(&self, from: &mut File, to: &mut File) -> Result<(), FailureKind>;

    /// Has `whole`, the file beside the place at `path` into which a download was copied, take the place's
    /// name, in the place of what stands there. It may block its thread.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system doesn't let it.
    fn take_place(&self, whole: NamedTempFile, path: &Path) -> Result<(), FailureKind>;

    /// Shows the file at `path` in its folder, in the system's own program for files: with the file
    /// marked on macOS, and on Windows where Explorer has shown the folder before, and the folder alone on
    /// Linux, where no one way marks it on every desktop. It may block its thread.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system doesn't take it.
    fn show_in_folder(&self, path: &Path) -> Result<(), FailureKind>;
}

/// What a dialog of the system's completes with: a path that the person chose, or `None` where they
/// chose none.
pub type Choice = Pin<Box<dyn Future<Output = Option<PathBuf>> + Send>>;

/// A window that a dialog of the system's opens over.
pub trait Over: HasWindowHandle + HasDisplayHandle {}

impl<W: HasWindowHandle + HasDisplayHandle> Over for W {}

/// The kinds of file that a picker offers: the words that name them for the person, and their
/// extensions, with no dot.
pub struct Kinds {
    /// The words.
    pub words: String,
    /// The extensions.
    pub extensions: Vec<&'static str>,
}

/// A UUID of version 4 from `device`'s generator of random numbers (SEC-13), in its 36 characters.
///
/// # Errors
///
/// Fails, with the kind of the failure, where the generator gives none.
pub fn random_uuid(device: &dyn Device) -> Result<String, FailureKind> {
    let mut bytes = [0; 16];
    device.random_bytes(&mut bytes)?;
    let uuid = uuid::Builder::from_random_bytes(bytes).into_uuid();
    Ok(uuid.hyphenated().to_string())
}

/// The system that the app runs on: the computer whose name and setting it reads, and the system's
/// clipboard, which it holds from its first copy on. The app's start makes one, which the app holds
/// as its state for as long as it runs.
#[derive(Default)]
pub struct SystemDevice {
    clipboard: SystemClipboard,
    computer: Computer,
}

impl SystemDevice {
    /// The system that the app runs on, whose computer is `computer`.
    #[must_use]
    pub fn on(computer: Computer) -> Self {
        Self {
            clipboard: SystemClipboard::default(),
            computer,
        }
    }
}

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

    fn random(&self) -> Result<u32, FailureKind> {
        getrandom::u32().map_err(FailureKind::of_randomness)
    }

    fn random_bytes(&self, bytes: &mut [u8]) -> Result<(), FailureKind> {
        getrandom::fill(bytes).map_err(FailureKind::of_randomness)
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

    fn region_setting(&self) -> Result<Option<String>, FailureKind> {
        self.computer.region_setting()
    }

    fn secret(&self, app: &str, name: &str) -> Result<Option<Zeroizing<String>>, FailureKind> {
        secrets::read(app, name)
    }

    fn set_secret(&self, app: &str, name: &str, secret: &str) -> Result<(), FailureKind> {
        secrets::write(app, name, secret)
    }

    fn remove_secret(&self, app: &str, name: &str) -> Result<(), FailureKind> {
        secrets::remove(app, name)
    }

    fn data_dir(&self) -> Option<PathBuf> {
        None
    }

    fn device_name(&self) -> Result<Option<String>, FailureKind> {
        self.computer.name()
    }

    fn copy(&self, text: &str) -> Result<(), FailureKind> {
        self.clipboard.write(text)
    }

    fn copy_secret(&self, text: &str) -> Result<(), FailureKind> {
        self.clipboard.write_secret(text)
    }

    fn clear_secret(&self) -> Result<Cleared, FailureKind> {
        self.clipboard.clear_secret()
    }

    fn open_page(&self, address: &Url) -> Result<(), FailureKind> {
        open::that_detached(address.as_str()).map_err(|error| FailureKind::of(&error.kind()))
    }

    fn choose_file(&self, over: &dyn Over, kinds: Kinds) -> Choice {
        let chosen = rfd::AsyncFileDialog::new()
            .set_parent(over)
            .add_filter(kinds.words, &kinds.extensions)
            .pick_file();
        Box::pin(async move { chosen.await.map(|file| file.path().to_owned()) })
    }

    fn cache_dir(&self) -> Option<PathBuf> {
        None
    }

    fn downloads_dir(&self) -> Option<PathBuf> {
        None
    }

    fn choose_place(&self, over: &dyn Over, name: &str, folder: Option<&Path>) -> Choice {
        let mut panel = rfd::AsyncFileDialog::new()
            .set_parent(over)
            .set_file_name(name);
        if let Some(folder) = folder {
            panel = panel.set_directory(folder);
        }
        let chosen = panel.save_file();
        Box::pin(async move { chosen.await.map(|file| file.path().to_owned()) })
    }

    fn copy_bytes(&self, from: &mut File, to: &mut File) -> Result<(), FailureKind> {
        io::copy(from, to)
            .and_then(|_| to.sync_all())
            .map_err(|error| FailureKind::of(&error.kind()))
    }

    fn take_place(&self, whole: NamedTempFile, path: &Path) -> Result<(), FailureKind> {
        let taken = whole.persist(path).map(drop);
        taken.map_err(|failure| FailureKind::of(&failure.error.kind()))
    }

    fn show_in_folder(&self, path: &Path) -> Result<(), FailureKind> {
        shown_in_folder(path).map_err(|error| FailureKind::of(&error.kind()))
    }
}

/// Has Windows' Explorer show the folder of the file at `path`, by the system's function for it, which is
/// given the file, and not a text of arguments that holds its path, and which says whether it failed.
#[cfg(windows)]
fn shown_in_folder(path: &Path) -> io::Result<()> {
    opener::reveal(path).map_err(|error| match error {
        opener::OpenError::Io(error) => error,
        error => io::Error::other(error),
    })
}

/// Has macOS' Finder show the folder of the file at `path`, with the file marked.
#[cfg(target_os = "macos")]
fn shown_in_folder(path: &Path) -> io::Result<()> {
    let ended = Command::new("open").arg("-R").arg(path).status()?;
    let failed = || io::Error::from(io::ErrorKind::Other);
    ended.success().then_some(()).ok_or_else(failed)
}

/// Gives the desktop's opener the folder of the file at `path`.
#[cfg(target_os = "linux")]
fn shown_in_folder(path: &Path) -> io::Result<()> {
    open::that_detached(path.parent().unwrap_or(path))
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
