//! The pictures that the API serves, as the window asks the shell for one (SHELL-086): the
//! command, whose answer is the picture's bytes, a picture of each kind that the copy documents for
//! their answers of 200, and an app whose requests of an avatar the stand-in answers with one.

use std::thread::{self, JoinHandle};

use serde_json::{Value, json};
use tauri::ipc::InvokeResponseBody;
use test_support::Reply;

use super::command::answer_of_command_in;
use super::{Started, started};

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

/// An app that has started, and the bytes of the picture with which the stand-in answers each
/// request of [`AVATAR`].
pub fn started_with_an_avatar() -> (Started, Vec<u8>) {
    let started = started();
    let png = picture_of("image/png");
    started
        .api
        .reply(AVATAR, Reply::bytes(200, "image/png", png.clone()));
    (started, png)
}

/// Sends the shell the command `picture` with `input`, as the window's code would, and gives the
/// bytes of its answer, or its failure.
///
/// # Panics
///
/// Panics where the shell doesn't answer within the bound, and where an answer is JSON.
pub fn picture(started: &Started, input: Value) -> Result<Vec<u8>, Value> {
    bytes_of(answer_of_command_in(
        &started.window(),
        "plugin:shell|picture",
        input,
    ))
}

/// Sends the shell the command `picture` with `path` on a thread of its own, as [`picture_at`]
/// does, and gives the thread, which ends with the bytes of the answer, or its failure.
pub fn picture_aside(started: &Started, path: &str) -> JoinHandle<Result<Vec<u8>, Value>> {
    let window = started.window();
    let input = json!({ "path": path });
    thread::spawn(move || bytes_of(answer_of_command_in(&window, "plugin:shell|picture", input)))
}

/// The bytes of `answered`, an answer of the command `picture`, or its failure.
///
/// # Panics
///
/// Panics where the answer is JSON.
fn bytes_of(answered: Result<InvokeResponseBody, Value>) -> Result<Vec<u8>, Value> {
    match answered {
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
