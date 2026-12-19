//! The pictures that the API serves, as the window asks the shell for one (SHELL-086): the
//! command, whose answer is the picture's bytes, and a picture of each kind that the copy
//! documents for their answers of 200.

use std::thread;

use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody, InvokeResponseBody};
use tauri::test::{INVOKE_KEY, get_ipc_response};
use tauri::webview::InvokeRequest;

use super::Started;
use super::app::{WINDOW_ADDRESS, joined};

/// The operation of a person's avatar.
pub const AVATAR: &str = "GET /v1/public/avatars/{avatar_id}";

/// The operation of a workspace's picture.
pub const WORKSPACE_PICTURE: &str = "GET /v1/public/workspace-pictures/{picture_id}";

/// An avatar's ID.
pub const AVATAR_ID: &str = "7b8c9d0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e";

/// The path of the avatar of [`AVATAR_ID`], as an answer gives it in `avatar_url`.
pub const AVATAR_PATH: &str = "/v1/public/avatars/7b8c9d0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e";

/// The bytes of a picture of the media type `media`, which start as a picture of that kind does,
/// and go on with bytes of no picture.
///
/// # Panics
///
/// Panics where `media` is no media type of the four that the copy documents for the answers of
/// 200 of the pictures.
pub fn picture_of(media: &str) -> Vec<u8> {
    let start: &[u8] = match media {
        "image/gif" => b"GIF89a",
        "image/jpeg" => &[0xFF, 0xD8, 0xFF, 0xE0],
        "image/png" => &[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A],
        "image/webp" => b"RIFF\x24\x00\x00\x00WEBPVP8 ",
        other => panic!("the tests have no picture of `{other}`"),
    };
    [start, b"the rest of the picture".as_slice()].concat()
}

/// Sends the shell the command `picture` with `input`, as the window's code would, and gives the
/// bytes of its answer, or its failure.
///
/// # Panics
///
/// Panics where the shell doesn't answer within the bound, and where an answer is JSON or a
/// failure is no JSON.
pub fn picture(started: &Started, input: Value) -> Result<Vec<u8>, Value> {
    let request = InvokeRequest {
        cmd: "plugin:shell|picture".to_owned(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: WINDOW_ADDRESS.parse().expect("an address"),
        body: InvokeBody::Json(input),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    let window = started.window();
    let answered = thread::spawn(move || get_ipc_response(&window, request));
    match joined("the shell answers `picture`", answered) {
        Ok(InvokeResponseBody::Raw(bytes)) => Ok(bytes),
        Ok(InvokeResponseBody::Json(json)) => {
            panic!("the shell answered a picture as JSON: {json}")
        }
        Err(failure) => Err(failure),
    }
}

/// Sends the shell the command `picture` with `path`, as [`picture`] does.
pub fn picture_at(started: &Started, path: &str) -> Result<Vec<u8>, Value> {
    picture(started, json!({ "path": path }))
}
