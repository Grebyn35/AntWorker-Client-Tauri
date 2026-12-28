//! The files that the person chooses and their uploads, as the window asks the shell for them
//! (SHELL-111, SHELL-112): a file of a test's own, its choice, the commands, and an app in which one
//! was chosen.

use std::path::{Path, PathBuf};
use std::sync::mpsc::Receiver;
use std::thread::{self, JoinHandle};
use std::time::Duration;

use serde_json::{Value, json};
use test_support::Reply;

use super::command::command_in;
use super::requests::{USER, WORKSPACE};
use super::{Started, next_message, started};

/// The upload to a workspace's files.
pub const UPLOAD: &str = "POST /v1/workspaces/{workspace_id}/files";

/// How long nothing of a file may go before its upload ends (SHELL-114).
pub const FILE_WAIT: Duration = Duration::from_secs(60);

/// How long a try of an upload holds the file back after one that broke (SHELL-112).
pub const HELD_BACK: Duration = Duration::from_secs(2);

/// The bytes of a file, 12 of them.
pub const BYTES: &[u8] = b"twelve bytes";

/// Writes `bytes` into a file named `name` in the test's own directory, and gives its path.
pub fn file(started: &Started, name: &str, bytes: &[u8]) -> PathBuf {
    let path = started._own.path().join(name);
    write_at(&path, bytes);
    path
}

/// Writes `bytes` into the file at `path`, in the place of what stands there.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
pub fn write_at(path: &Path, bytes: &[u8]) {
    std::fs::write(path, bytes).expect("the file is written");
}

/// Has the person choose the file at `path`, as the window asks the shell to open the file picker,
/// and gives the number by which the shell names it.
///
/// # Panics
///
/// Panics where the shell gives none.
pub fn chosen_file(started: &Started, path: PathBuf) -> u64 {
    started.device.will_choose(path);
    let chosen = started
        .command("choose_file", json!({ "wanted": "file", "words": "Files" }))
        .expect("the file is chosen");
    chosen["file"].as_u64().expect("the file has a number")
}

/// An app that has started, in which the person chose a file named `name` that holds `bytes`, and
/// the number of the file.
pub fn started_with_a_file(name: &str, bytes: &[u8]) -> (Started, u64) {
    let started = started();
    let path = file(&started, name, bytes);
    let number = chosen_file(&started, path);
    (started, number)
}

/// An app that has started, whose uploads the API answers with a file, and in which the person chose
/// a file named `name`, of [`BYTES`], with the file's number.
pub fn started_taking(name: &str) -> (Started, u64) {
    let (started, number) = started_with_a_file(name, BYTES);
    started.api.reply(UPLOAD, Reply::json(201, &uploaded(name)));
    (started, number)
}

/// The failure of an upload whose file the shell can't read.
pub fn unreadable() -> Result<Value, Value> {
    Err(json!({ "kind": "unreadable" }))
}

/// Waits until the upload that is under way waits for its next try, and has that wait pass.
pub fn next_try(started: &Started) {
    let (device, but) = (&started.device, &[FILE_WAIT]);
    device.wait_until_shell_is_in_waits_but(1, but);
    device.pass_the_last_wait_but(but);
}

/// The next `count` percents that the messages `told`, of the name `transfer`, hold.
pub fn percents(told: &Receiver<Value>, count: usize) -> Vec<Value> {
    (0..count)
        .map(|_| next_message(told, "transfer")["percent"].clone())
        .collect()
}

/// The window's request of [`UPLOAD`] of a public file to [`WORKSPACE`].
pub fn upload_request() -> Value {
    json!({
        "operation": UPLOAD,
        "path": { "workspace_id": WORKSPACE },
        "query": { "visibility": "public" },
    })
}

/// The input of the command `upload` of the file numbered `file` with `request`, as the transfer 7.
fn input(request: &Value, file: u64) -> Value {
    json!({ "request": request, "file": file, "transfer": 7 })
}

/// Sends the shell the upload of the file numbered `file`, as the transfer 7, and gives its answer,
/// or its failure.
pub fn upload(started: &Started, file: u64) -> Result<Value, Value> {
    started.command("upload", input(&upload_request(), file))
}

/// Sends the shell the upload of the file numbered `file`, as [`upload`] does, on a thread of its
/// own, which ends with the answer, or the failure.
pub fn upload_aside(started: &Started, file: u64) -> JoinHandle<Result<Value, Value>> {
    upload_with_aside(started, &upload_request(), file)
}

/// Sends the shell the upload of the file numbered `file` with `request`, as [`upload_aside`] does.
pub fn upload_with_aside(
    started: &Started,
    request: &Value,
    file: u64,
) -> JoinHandle<Result<Value, Value>> {
    let (window, input) = (started.window(), input(request, file));
    thread::spawn(move || command_in(&window, "plugin:shell|upload", input))
}

/// Has the shell stop the transfer `transfer`, an upload or a download, as the window asks it.
pub fn stop(started: &Started, transfer: u32) {
    started
        .command("stop_transfer", json!({ "transfer": transfer }))
        .expect("the shell takes the stop");
}

/// The file that the API answers an upload with, as the copy describes one.
pub fn uploaded(name: &str) -> Value {
    json!({
        "id": "3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b6a",
        "workspace_id": WORKSPACE,
        "name": name,
        "media_type": "application/pdf",
        "size_bytes": 12,
        "visibility": "public",
        "content_url": "/v1/public/workspace-files/3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b6a",
        "content_url_expires_at": null,
        "created_at": "2026-12-26T10:00:00Z",
        "uploader_id": USER,
    })
}
