//! The pictures that the screens show, such as a person's avatar: the `picture` command, which
//! asks the API for one by the path that an answer gave the window, and gives the window its bytes
//! (SHELL-086, SHELL-087, ADR-0057).

use std::sync::Arc;

use tauri::State;
use tauri::ipc::Response;

use super::device::Device;
use super::log::Log;
use super::sender::{PicturePath, SendFailure, Sender};

/// Asks the API for the picture of `path`, as [`Sender::picture`] does, and gives the window its
/// bytes, as they came, with nothing around them. Tauri reads `path` as [`PicturePath`] says, and
/// sends nothing where it doesn't read.
///
/// # Errors
///
/// Fails as [`SendFailure`] says.
#[tauri::command]
pub async fn picture(
    sender: State<'_, Sender>,
    device: State<'_, Arc<dyn Device>>,
    log: State<'_, Arc<Log>>,
    path: PicturePath,
) -> Result<Response, SendFailure> {
    let picture = sender.picture(&path, device.inner(), log.inner()).await?;
    Ok(Response::new(picture.0))
}
