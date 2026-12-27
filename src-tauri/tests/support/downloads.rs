//! The downloads of files, as the window asks the shell for them (SHELL-124, SHELL-125): the choice
//! of a place, the commands, the API's answers, and an app in which a place was chosen.

use std::path::{Path, PathBuf};
use std::thread::{self, JoinHandle};

use serde_json::{Value, json};
use test_support::Reply;

use super::command::command_in;
use super::requests::{ANSWER_WAIT, WORKSPACE};
use super::{Started, joined, started};

/// The download of a workspace's file.
pub const DOWNLOAD: &str = "GET /v1/workspaces/{workspace_id}/files/{file_id}/content";

/// The bytes of the file that the tests download, 12 of them.
pub const FILE: &[u8] = b"twelve bytes";

/// The entity tag of [`FILE`].
pub const ETAG: &str = "\"7c6b5a49\"";

/// The ID of the file.
pub const FILE_ID: &str = "3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b6a";

/// The API's answer of 200 of the file whose bytes are `bytes`, with [`ETAG`].
pub fn whole(bytes: &[u8]) -> Reply {
    Reply::bytes(200, "application/pdf", bytes.to_vec()).header("ETag", ETAG)
}

/// The API's answer of 206 of the bytes of [`FILE`] from the byte `from` on, with [`ETAG`].
pub fn rest(from: usize) -> Reply {
    let (last, all) = (FILE.len() - 1, FILE.len());
    Reply::bytes(206, "application/pdf", FILE[from..].to_vec())
        .header("ETag", ETAG)
        .header("Content-Range", &format!("bytes {from}-{last}/{all}"))
}

/// The place `name` in the folder `Reports` of the test's own, which this makes where it isn't there.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
pub fn place(started: &Started, name: &str) -> PathBuf {
    let folder = started.device.of_the_test("Reports");
    std::fs::create_dir_all(&folder).expect("the folder is made");
    folder.join(name)
}

/// The name of each file in the folder of [`place`], in their order.
pub fn saved_names(started: &Started) -> Vec<String> {
    names_beside(&place(started, "report.pdf"))
}

/// The name of each file in the folder of `path`, in their order.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
pub fn names_beside(path: &Path) -> Vec<String> {
    let folder = std::fs::read_dir(path.parent().expect("the file is in a folder"));
    let mut names: Vec<String> = folder
        .expect("the folder is there")
        .map(|entry| entry.expect("the folder is read").file_name())
        .map(|name| name.to_string_lossy().into_owned())
        .collect();
    names.sort();
    names
}

/// The bytes of the file at `path`.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
pub fn bytes_at(path: &PathBuf) -> Vec<u8> {
    std::fs::read(path).expect("the file is there")
}

/// Has the person choose the place `path`, as the window asks the shell to open the save panel for a
/// file named `report.pdf`, and gives the number by which the shell names it.
///
/// # Panics
///
/// Panics where the shell gives none.
pub fn chosen_place(started: &Started, path: PathBuf) -> u64 {
    started.device.will_choose(path);
    let chosen = started
        .command("choose_place", json!({ "name": "report.pdf" }))
        .expect("the panel is opened");
    chosen["place"].as_u64().expect("the place has a number")
}

/// An app that has started, whose downloads the API answers with `replies`, in turn, in which the
/// person chose the place `report.pdf` of [`place`], and the number of the place.
pub fn started_with_a_place(replies: Vec<Reply>) -> (Started, u64) {
    let started = started();
    started.api.replies(DOWNLOAD, replies);
    let number = chosen_place(&started, place(&started, "report.pdf"));
    (started, number)
}

/// The input of the command `download` of the file into the place numbered `place`, as the transfer
/// `transfer`, which is of `size` bytes.
fn input(place: u64, size: usize, transfer: u32) -> Value {
    json!({
        "request": {
            "operation": DOWNLOAD,
            "path": { "workspace_id": WORKSPACE, "file_id": FILE_ID },
        },
        "place": place,
        "size": size,
        "transfer": transfer,
    })
}

/// Sends the shell the download of [`FILE`] into the place numbered `place`, as the transfer 7, and
/// gives its answer, or its failure.
pub fn download(started: &Started, place: u64) -> Result<Value, Value> {
    download_of(started, place, FILE.len())
}

/// Sends the shell the download of a file of `size` bytes, as [`download`] does.
pub fn download_of(started: &Started, place: u64, size: usize) -> Result<Value, Value> {
    started.command("download", input(place, size, 7))
}

/// Sends the shell the download of [`FILE`], as [`download`] does, as the transfer `transfer`.
pub fn download_as(started: &Started, place: u64, transfer: u32) -> Result<Value, Value> {
    started.command("download", input(place, FILE.len(), transfer))
}

/// Sends the shell the download as [`download`] does, on a thread of its own, which ends with the
/// answer, or the failure.
pub fn download_aside(started: &Started, place: u64) -> JoinHandle<Result<Value, Value>> {
    download_as_aside(started, place, 7)
}

/// Sends the shell the download as [`download_aside`] does, as the transfer `transfer`.
pub fn download_as_aside(
    started: &Started,
    place: u64,
    transfer: u32,
) -> JoinHandle<Result<Value, Value>> {
    let window = started.window();
    let input = input(place, FILE.len(), transfer);
    thread::spawn(move || command_in(&window, "plugin:shell|download", input))
}

/// The failure of a download of the kind `kind`.
pub fn failure(kind: &str) -> Result<Value, Value> {
    Err(json!({ "kind": kind }))
}

/// Sends the download of the file into the place numbered `place`, which the API, whose next reply is
/// [`Reply::silent`], never answers, and has the time of its answer pass.
pub fn unanswered(started: &Started, place: u64) {
    let sent = started.api.requests().len() + 1;
    let asked = download_aside(started, place);
    assert_eq!(started.api.wait_for_requests(sent).len(), sent);
    started.device.pass_the_wait_of(ANSWER_WAIT);
    assert_eq!(joined("the download ends", asked), failure("no_answer"));
}

/// Has the shell show the file that the transfer `transfer` saved in its folder.
pub fn shown(started: &Started, transfer: u32) -> Result<Value, Value> {
    started.command("show_in_folder", json!({ "transfer": transfer }))
}
