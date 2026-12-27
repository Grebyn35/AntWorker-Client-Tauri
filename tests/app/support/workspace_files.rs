//! The page Files of a workspace, in the window of an app that a driver drives, over a stand-in for
//! its API.

use serde_json::{Value, json};
use test_support::{Reply, USER};

use crate::app::App;
use crate::files::rows_shown;
use crate::sign_in::SignIn;
use crate::window_frame::{framed, member, page, workspace};

/// The operation that uploads a file to a workspace.
pub const UPLOAD: &str = "POST /v1/workspaces/{workspace_id}/files";

/// The operation that reads the bytes of a file of a workspace.
pub const CONTENT: &str = "GET /v1/workspaces/{workspace_id}/files/{file_id}/content";

/// The page Files of `app`, once its table shows a row of each of `files`, such as [`four_files`],
/// or what stands there where there is none, for Olivia Owner, who signed in, who may do with the
/// files what the owner of a workspace may.
///
/// # Panics
///
/// Panics as [`framed`] does.
#[must_use]
pub fn files_shown(app: App, files: fn() -> Vec<Value>) -> SignIn {
    let mut acme = workspace("Acme");
    acme["permissions"] = json!([
        "files.delete",
        "files.read",
        "files.upload",
        "members.read",
        "workspace.read"
    ]);
    let window = framed(app, &[acme], |window| {
        window
            .api
            .reply("GET /v1/workspaces/{workspace_id}/members", page(&[]));
        window.api.reply(
            "GET /v1/workspaces/{workspace_id}/members/{user_id}",
            Reply::json(200, &member(USER, "Olivia Owner", "owner")),
        );
    });
    let files = files();
    window
        .api
        .reply("GET /v1/workspaces/{workspace_id}/files", page(&files));
    window.driver.press_button("Files");
    rows_shown(&window, "Files", files.len());
    window
}

/// Four files of a workspace: a report, a public logo, one of a long name, and one whose uploader's
/// account was deleted.
#[must_use]
pub fn four_files() -> Vec<Value> {
    vec![
        file(1, "Q3 report.pdf", 1_200_000, "private"),
        file(2, "logo.png", 48_000, "public"),
        file(
            3,
            "Minutes of the general meeting of the shareholders, with each annex.docx",
            640_000,
            "private",
        ),
        {
            let mut handbook = file(4, "handbook.pdf", 3_400_000, "private");
            handbook["uploader_id"] = Value::Null;
            handbook
        },
    ]
}

/// The file `name`, of `size` bytes and of `visibility`, which Olivia Owner uploaded, as the copy's
/// `File` describes one, by its public path or by a signed one, with `number` in its ID, and on the day that is `number` before the 29th.
#[must_use]
pub fn file(number: u8, name: &str, size: u32, visibility: &str) -> Value {
    let id = format!("3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b{number:02x}");
    let of_acme = workspace("Acme")["id"].clone();
    let (content_url, expires_at) = if visibility == "public" {
        let path = format!("/v1/public/workspace-files/{id}");
        (path, Value::Null)
    } else {
        let of_acme = of_acme.as_str().unwrap_or_default();
        let path = format!("/v1/workspaces/{of_acme}/files/{id}/content?expires=1&signature=s");
        (path, json!("2026-11-30T10:00:00Z"))
    };
    json!({
        "id": id,
        "workspace_id": of_acme,
        "name": name,
        "media_type": "application/pdf",
        "size_bytes": size,
        "visibility": visibility,
        "content_url": content_url,
        "content_url_expires_at": expires_at,
        "created_at": format!("2026-11-{:02}T10:00:00Z", 29 - number),
        "uploader_id": USER,
    })
}
