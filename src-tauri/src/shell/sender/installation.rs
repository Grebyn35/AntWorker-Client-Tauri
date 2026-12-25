//! What the sender adds of the device to the body of a registration and of a sign-in: the
//! installation's ID, which the device store keeps, and the device's name (SHELL-034).

use std::sync::Arc;

use super::held::DeviceFields;
use crate::contract::requests::OperationRequest;
use crate::contract::schemas::{DeviceId, DeviceName};
use crate::shell::device::Device;
use crate::shell::device_store::DeviceStore;
use crate::shell::failure::FailureKind;
use crate::shell::log::Log;

/// The most characters of a device's name that the copy of the contract takes, `maxLength` of
/// `DeviceName`.
const NAME_BOUND: usize = 100;

/// The fields that the sender adds of the device to the body of `request`, or `None` where its
/// operation takes none: the installation's ID, which `store` keeps, and the device's name.
///
/// # Errors
///
/// Fails as [`DeviceStore::installation_id`] says.
pub async fn device_fields(
    request: &OperationRequest,
    store: &Arc<DeviceStore>,
    device: &Arc<dyn Device>,
    log: &Arc<Log>,
) -> Result<Option<DeviceFields>, FailureKind> {
    match request {
        OperationRequest::PostV1Sessions { .. }
        | OperationRequest::PostV1SessionsProvider { .. }
        | OperationRequest::PostV1Users { .. } => Ok(Some(DeviceFields {
            id: DeviceId(store.installation_id(device.as_ref(), log).await?),
            name: device_name(device, log).await,
        })),
        _ => Ok(None),
    }
}

/// The device's name that the system gives, cut to the first [`NAME_BOUND`] characters, or
/// `None` where it gives none, or an empty one, or its read fails, which is then a line of `log`
/// (SHELL-034).
async fn device_name(device: &Arc<dyn Device>, log: &Log) -> Option<DeviceName> {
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
