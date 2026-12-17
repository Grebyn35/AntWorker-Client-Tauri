//! What a shell test stands in for of the system, behind one trait (TEST-03).

use std::future::Future;
use std::io::{self, Write};
use std::path::PathBuf;
use std::pin::Pin;
use std::time::{Duration, SystemTime};

use tauri::{Env, Url};
use tauri_plugin_updater::Update;
use zeroize::Zeroizing;

use super::failure::FailureKind;
#[cfg(target_os = "linux")]
use super::machine_info;
use super::secrets;
use super::system_clipboard::{Cleared, SystemClipboard};

/// What a shell test stands in for of the system: the directory of the log, the standard
/// output, the clock, the passing of time, the generator of random numbers, whether an installer
/// put the app on the device, the install of an update with the opening of the app again, the
/// setting of how dates and numbers are written, the system's store of secrets, the directory of
/// the device store, the device's name, the system's clipboard, and the system's opener of
/// addresses.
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
}

/// The system that the app runs on, with the system's clipboard that the app holds from its first
/// copy on ([`SystemClipboard`]). The app's start makes one, which the app holds as its state for
/// as long as it runs.
#[derive(Default)]
pub struct SystemDevice {
    clipboard: SystemClipboard,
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
        getrandom::u32().map_err(randomness_failure)
    }

    fn random_bytes(&self, bytes: &mut [u8]) -> Result<(), FailureKind> {
        getrandom::fill(bytes).map_err(randomness_failure)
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
        region_setting()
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
        device_name()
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
}

/// The computer's name as its DNS host name: the value `Hostname` of the key
/// `SYSTEM\CurrentControlSet\Services\Tcpip\Parameters` of the machine's part of the
/// registry.
#[cfg(windows)]
fn device_name() -> Result<Option<String>, FailureKind> {
    match windows_registry::LOCAL_MACHINE
        .open(r"SYSTEM\CurrentControlSet\Services\Tcpip\Parameters")
        .and_then(|key| key.get_string("Hostname"))
    {
        Ok(value) => Ok(Some(value)),
        Err(error) if error.code().0 == NOT_FOUND => Ok(None),
        Err(error) => Err(registry_failure(error.code().0)),
    }
}

/// The computer's name that the person sets in the system's settings, which the current host's
/// `localizedName` gives.
#[cfg(target_os = "macos")]
#[expect(
    deprecated,
    reason = "NSHost is deprecated, and the one other call that gives this name, `SCDynamicStore::computer_name`, is `unsafe` (CODE-06)"
)]
fn device_name() -> Result<Option<String>, FailureKind> {
    Ok(objc2_foundation::NSHost::currentHost()
        .localizedName()
        .map(|name| name.to_string()))
}

/// The computer's pretty name, `PRETTY_HOSTNAME` of `/etc/machine-info` as systemd reads it
/// ([`machine_info`]), where that file names one, and otherwise its host name, the text of
/// `/proc/sys/kernel/hostname`.
#[cfg(target_os = "linux")]
#[expect(
    clippy::disallowed_methods,
    reason = "the sender reads the device's name where the async runtime puts blocking work (CODE-07)"
)]
fn device_name() -> Result<Option<String>, FailureKind> {
    let read = |path: &str| match std::fs::read_to_string(path) {
        Ok(text) => Ok(Some(text)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(FailureKind::of(&error.kind())),
    };
    let pretty = read("/etc/machine-info")?.and_then(|info| machine_info::pretty_hostname(&info));
    match pretty {
        Some(name) => Ok(Some(name)),
        None => Ok(read("/proc/sys/kernel/hostname")?.map(|name| name.trim().to_owned())),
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

/// The regional format, which the person chooses in the system's settings of language and
/// region, by the name of its locale: the value `LocaleName` of the key
/// `Control Panel\International` ([`registry_string`]).
#[cfg(windows)]
fn region_setting() -> Result<Option<String>, FailureKind> {
    registry_string(r"Control Panel\International", "LocaleName")
}

/// The value `name` of the key `path` of the person's own part of the registry: `None` where the
/// registry holds no such key or no such value, which `windows-registry` gives as the HRESULT
/// [`NOT_FOUND`], and the kind of the failure where it fails otherwise ([`registry_failure`]).
#[cfg(windows)]
fn registry_string(path: &str, name: &str) -> Result<Option<String>, FailureKind> {
    match windows_registry::CURRENT_USER
        .open(path)
        .and_then(|key| key.get_string(name))
    {
        Ok(value) => Ok(Some(value)),
        Err(error) if error.code().0 == NOT_FOUND => Ok(None),
        Err(error) => Err(registry_failure(error.code().0)),
    }
}

/// The kind of a failure that `windows-registry` gives as the HRESULT `code`: the kind of the
/// system's error code in the HRESULT's lower 16 bits ([`FailureKind::of_system_code`]), where
/// `HRESULT::from_win32` keeps it. `windows-registry` makes each failure of `open` and of
/// `get_string` by `HRESULT::from_win32`.
#[cfg(windows)]
fn registry_failure(code: i32) -> FailureKind {
    FailureKind::of_system_code((code.cast_unsigned() & 0xFFFF).cast_signed())
}

/// The HRESULT with which `windows-registry` fails where the registry holds no key, or no value,
/// of the name that it reads: the system's `ERROR_FILE_NOT_FOUND`, 2, as an HRESULT.
#[cfg(windows)]
const NOT_FOUND: i32 = 0x8007_0002_u32.cast_signed();

/// The region that the person chooses in the system's settings of language and region, in the
/// identifier of the locale that the system makes of it and the language.
#[cfg(target_os = "macos")]
fn region_setting() -> Result<Option<String>, FailureKind> {
    Ok(Some(
        objc2_foundation::NSLocale::currentLocale()
            .localeIdentifier()
            .to_string(),
    ))
}

/// The locale of the time, which is the first of `LC_ALL`, `LC_TIME` and `LANG` that holds a
/// value, as the C library takes it.
#[cfg(target_os = "linux")]
fn region_setting() -> Result<Option<String>, FailureKind> {
    for variable in ["LC_ALL", "LC_TIME", "LANG"] {
        match std::env::var(variable) {
            Ok(value) if !value.is_empty() => return Ok(Some(value)),
            Ok(_) | Err(std::env::VarError::NotPresent) => {}
            Err(error) => return Err(FailureKind::of(&error)),
        }
    }
    Ok(None)
}

/// The kind of a failure of getrandom's, whose debug form names its type alone: the kind of the
/// system's error code where it holds one ([`FailureKind::of_system_code`]), `Unsupported` where
/// getrandom reaches no randomness of the system, and `Other` for the failures of its own.
fn randomness_failure(error: getrandom::Error) -> FailureKind {
    match error.raw_os_error() {
        Some(code) => FailureKind::of_system_code(code),
        None if error == getrandom::Error::UNSUPPORTED => {
            FailureKind::of(&io::ErrorKind::Unsupported)
        }
        None => FailureKind::of(&io::ErrorKind::Other),
    }
}
