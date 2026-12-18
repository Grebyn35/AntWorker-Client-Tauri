//! The device's name, which the sender adds to the body of a registration and of a sign-in, with
//! the installation's ID that the device store keeps (SHELL-034).

use std::sync::Arc;

use crate::contract::schemas::DeviceName;
use crate::shell::device::Device;
use crate::shell::failure::FailureKind;
use crate::shell::log::Log;

/// The most characters of a device's name that the copy of the contract takes, `maxLength` of
/// `DeviceName`.
const NAME_BOUND: usize = 100;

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
