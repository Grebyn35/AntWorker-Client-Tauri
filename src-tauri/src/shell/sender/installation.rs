//! The installation's ID, which the device store keeps (SHELL-033), and the device's name, which
//! the sender adds with it to the body of a registration and of a sign-in (SHELL-034).

use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::Arc;

use tokio::sync::OnceCell;

use crate::contract::schemas::{DeviceId, DeviceName};
use crate::contract::{Fields, Json};
use crate::shell::device::Device;
use crate::shell::failure::FailureKind;
use crate::shell::log::Log;

/// The device store's file, in the directory of the app's data.
const DEVICE_STORE: &str = "device.json";

/// The most characters of a device's name that the copy of the contract takes, `maxLength` of
/// `DeviceName`.
const NAME_BOUND: usize = 100;

/// How the device store fails.
#[derive(Debug)]
enum StoreFailure {
    /// The system names no directory of the app's data.
    NoDirectory,
    /// The store holds what is no object of one `installation_id` of the copy's `DeviceId`.
    Unreadable,
}

/// The installation's ID, read from the device store or made, once.
pub struct Installation {
    /// The directory of the device store, where the system names one.
    dir: Option<PathBuf>,
    id: OnceCell<String>,
}

impl Installation {
    /// The installation whose device store is in `dir`.
    pub fn new(dir: Option<PathBuf>) -> Self {
        Self {
            dir,
            id: OnceCell::new(),
        }
    }

    /// The installation's ID: the one that the device store holds, or else a new one, which it
    /// writes there (SHELL-033). Each failure of the store is a line of `log`.
    pub async fn id(&self, log: &Arc<Log>) -> DeviceId {
        let id = self
            .id
            .get_or_init(|| async {
                let dir = self.dir.clone();
                let log = Arc::clone(log);
                tauri::async_runtime::spawn_blocking(move || kept_or_made(dir.as_deref(), &log))
                    .await
                    .unwrap_or_else(|_| made())
            })
            .await;
        DeviceId(id.clone())
    }
}

/// The device's name that the system gives, cut to the first [`NAME_BOUND`] characters, or
/// `None` where it gives none, or an empty one, or its read fails, which is then a line of `log`
/// (SHELL-034).
pub async fn device_name(device: &Arc<dyn Device>, log: &Log) -> Option<DeviceName> {
    let device = Arc::clone(device);
    let read = tauri::async_runtime::spawn_blocking(move || device.device_name())
        .await
        .unwrap_or_else(|error| Err(FailureKind::of(&error)));
    match read {
        Ok(name) => name
            .map(|name| name.chars().take(NAME_BOUND).collect::<String>())
            .filter(|name| !name.is_empty())
            .map(DeviceName),
        Err(kind) => {
            log.warn("device.name_unread", &[("kind", kind.name())]);
            None
        }
    }
}

/// The ID that the device store in `dir` holds, or else a new one, which it writes there.
fn kept_or_made(dir: Option<&Path>, log: &Log) -> String {
    let failed = |what: &str, kind: &FailureKind| {
        log.warn(
            "device_store.failed",
            &[("what", what), ("kind", kind.name())],
        );
    };
    let Some(dir) = dir else {
        failed("write", &FailureKind::of(&StoreFailure::NoDirectory));
        return made();
    };
    match read(dir) {
        Ok(Some(id)) => return id,
        Ok(None) => {}
        Err(kind) => failed("read", &kind),
    }
    let id = made();
    if let Err(error) = write(dir, &id) {
        failed("write", &FailureKind::of(&error.kind()));
    }
    id
}

/// A new ID of an installation: a UUID of version 4, from the system's generator of random
/// numbers (SEC-13).
fn made() -> String {
    uuid::Uuid::new_v4().hyphenated().to_string()
}

/// The ID that the device store in `dir` holds, or `None` where there is no store.
///
/// # Errors
///
/// Fails, with the kind of the failure, where the file can't be read, or holds what is no
/// object of one `installation_id` of the form of the copy's `DeviceId`: 1 to 64 letters and
/// digits of ASCII, `_` and `-`. Bytes that are no UTF-8 are such, as JSON reads them, and so of
/// the kind `Unreadable`, where the standard library's reading of a text would fail with its own
/// kind.
#[expect(
    clippy::disallowed_methods,
    reason = "the device store is read where the async runtime puts blocking work (CODE-07)"
)]
fn read(dir: &Path) -> Result<Option<String>, FailureKind> {
    let bytes = match fs::read(dir.join(DEVICE_STORE)) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(FailureKind::of(&error.kind())),
    };
    let unreadable = || FailureKind::of(&StoreFailure::Unreadable);
    let Fields(mut fields) =
        serde_json::from_slice::<Fields<Json>>(&bytes).map_err(|_| unreadable())?;
    let id = fields.remove("installation_id").ok_or_else(unreadable)?;
    match id.0.as_str() {
        Some(id)
            if fields.is_empty()
                && (1..=64).contains(&id.len())
                && id.chars().all(|letter| {
                    letter.is_ascii_alphanumeric() || letter == '_' || letter == '-'
                }) =>
        {
            Ok(Some(id.to_owned()))
        }
        _ => Err(unreadable()),
    }
}

/// Writes `id` as the device store in `dir`: into a file beside it, which then takes its place,
/// so that the store is whole at any time. On macOS and Linux the directory and the file are the
/// person's account's alone, as the log's are (SHELL-035).
#[expect(
    clippy::disallowed_methods,
    reason = "the device store is written where the async runtime puts blocking work (CODE-07)"
)]
fn write(dir: &Path, id: &str) -> io::Result<()> {
    let mut builder = fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.create(dir)?;
    let new = dir.join(format!("{DEVICE_STORE}.new"));
    match fs::remove_file(&new) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => return Err(error),
        _ => {}
    }
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    let mut file = options.open(&new)?;
    file.write_all(
        serde_json::json!({ "installation_id": id })
            .to_string()
            .as_bytes(),
    )?;
    file.sync_all()?;
    fs::rename(&new, dir.join(DEVICE_STORE))
}
