//! What the system says of the computer: the name that it gives it (SHELL-034), and its setting of
//! how dates and numbers are written (SHELL-019). [`super::SystemDevice`] reads both here, each in
//! the system's own way.

#[cfg(target_os = "linux")]
use std::path::{Path, PathBuf};

use super::failure::FailureKind;
#[cfg(target_os = "linux")]
use super::machine_info;

/// The computer that the app runs on, by the places where its system keeps what it says of it.
/// `default` names the system's own places. A shell test names others, whose content it gives,
/// where the system's own is not the test's to change, such as a file that only the computer's
/// administrator writes. On macOS a call of the system gives both, and there is no place to name.
#[cfg_attr(target_os = "macos", derive(Default))]
pub struct Computer {
    /// The file that sets the computer's pretty name.
    #[cfg(target_os = "linux")]
    pub machine_info: PathBuf,
    /// The file that holds the computer's host name.
    #[cfg(target_os = "linux")]
    pub host_name: PathBuf,
    /// The key of the person's own part of the registry that holds the regional format.
    #[cfg(windows)]
    pub regional_format: String,
}

#[cfg(target_os = "linux")]
impl Default for Computer {
    fn default() -> Self {
        Self {
            machine_info: PathBuf::from("/etc/machine-info"),
            host_name: PathBuf::from("/proc/sys/kernel/hostname"),
        }
    }
}

#[cfg(windows)]
impl Default for Computer {
    fn default() -> Self {
        Self {
            regional_format: r"Control Panel\International".to_owned(),
        }
    }
}

#[cfg(target_os = "linux")]
impl Computer {
    /// The computer's pretty name, which `machine_info.rs` reads of [`Computer::machine_info`],
    /// where that file names one, and otherwise the text of [`Computer::host_name`]. `None` where
    /// the first names none, or isn't there, and the second isn't there.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where a file that is there can't be read.
    pub fn name(&self) -> Result<Option<String>, FailureKind> {
        let pretty =
            text(&self.machine_info)?.and_then(|info| machine_info::pretty_hostname(&info));
        match pretty {
            Some(name) => Ok(Some(name)),
            None => Ok(text(&self.host_name)?.map(|name| name.trim().to_owned())),
        }
    }

    /// The locale of the time, which is the first of `LC_ALL`, `LC_TIME` and `LANG` that holds a
    /// value, as the C library takes it.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where one of them holds no Unicode, and none before it
    /// holds a value.
    pub fn region_setting(&self) -> Result<Option<String>, FailureKind> {
        for variable in ["LC_ALL", "LC_TIME", "LANG"] {
            match std::env::var(variable) {
                Ok(value) if !value.is_empty() => return Ok(Some(value)),
                Ok(_) | Err(std::env::VarError::NotPresent) => {}
                Err(error) => return Err(FailureKind::of(&error)),
            }
        }
        Ok(None)
    }
}

/// The text of the file at `path`, or `None` where there is none.
#[cfg(target_os = "linux")]
#[expect(
    clippy::disallowed_methods,
    reason = "the sender reads the device's name where the async runtime puts blocking work (CODE-07)"
)]
fn text(path: &Path) -> Result<Option<String>, FailureKind> {
    match std::fs::read_to_string(path) {
        Ok(text) => Ok(Some(text)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(FailureKind::of(&error.kind())),
    }
}

#[cfg(target_os = "macos")]
impl Computer {
    /// The computer's name that the person sets in the system's settings, which the current host's
    /// `localizedName` gives.
    ///
    /// # Errors
    ///
    /// Never fails: the call gives no name where it can't tell it.
    #[expect(
        deprecated,
        reason = "NSHost is deprecated, and the one other call that gives this name, `SCDynamicStore::computer_name`, is `unsafe` (CODE-06)"
    )]
    pub fn name(&self) -> Result<Option<String>, FailureKind> {
        Ok(objc2_foundation::NSHost::currentHost()
            .localizedName()
            .map(|name| name.to_string()))
    }

    /// The region that the person chooses in the system's settings of language and region, in the
    /// identifier of the locale that the system makes of it and the language.
    ///
    /// # Errors
    ///
    /// Never fails: the system always has a current locale.
    pub fn region_setting(&self) -> Result<Option<String>, FailureKind> {
        Ok(Some(
            objc2_foundation::NSLocale::currentLocale()
                .localeIdentifier()
                .to_string(),
        ))
    }
}

#[cfg(windows)]
impl Computer {
    /// The computer's name as its DNS host name: the value `Hostname` of the key
    /// `SYSTEM\CurrentControlSet\Services\Tcpip\Parameters` of the machine's part of the
    /// registry.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the registry holds the value and doesn't give
    /// it ([`registry_text`]).
    pub fn name(&self) -> Result<Option<String>, FailureKind> {
        registry_text(
            windows_registry::LOCAL_MACHINE,
            r"SYSTEM\CurrentControlSet\Services\Tcpip\Parameters",
            "Hostname",
        )
    }

    /// The regional format, which the person chooses in the system's settings of language and
    /// region, by the name of its locale: the value `LocaleName` of the key
    /// [`Computer::regional_format`] of the person's own part of the registry.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the registry holds the value and doesn't give
    /// it ([`registry_text`]).
    pub fn region_setting(&self) -> Result<Option<String>, FailureKind> {
        registry_text(
            windows_registry::CURRENT_USER,
            &self.regional_format,
            "LocaleName",
        )
    }
}

/// The text that the registry holds as the value `name` of the key `path` of its part `part`:
/// `None` where it holds no such key or no such value, which `windows-registry` gives as the
/// HRESULT [`NOT_FOUND`], and the kind of the failure where it fails otherwise, as for a value
/// that is no text. `windows-registry` makes each failure of `open` and of `get_string` by
/// `HRESULT::from_win32`, which keeps the system's error code in the HRESULT's lower 16 bits
/// ([`FailureKind::of_system_code`]).
#[cfg(windows)]
fn registry_text(
    part: &windows_registry::Key,
    path: &str,
    name: &str,
) -> Result<Option<String>, FailureKind> {
    match part.open(path).and_then(|key| key.get_string(name)) {
        Ok(value) => Ok(Some(value)),
        Err(error) if error.code().0 == NOT_FOUND => Ok(None),
        Err(error) => Err(FailureKind::of_system_code(
            (error.code().0.cast_unsigned() & 0xFFFF).cast_signed(),
        )),
    }
}

/// The HRESULT with which `windows-registry` fails where the registry holds no key, or no value,
/// of the name that it reads: the system's `ERROR_FILE_NOT_FOUND`, 2, as an HRESULT.
#[cfg(windows)]
const NOT_FOUND: i32 = 0x8007_0002_u32.cast_signed();
