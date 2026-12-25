//! The page Files of a workspace, in the window of an app that a driver drives, over a stand-in for
//! its API.

use serde_json::{Value, json};
use test_support::{Reply, USER};

use crate::app::App;
use crate::sign_in::SignIn;
use crate::window_frame::{framed, member, page, workspace};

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
    window
        .driver
        .click("[aria-label='This workspace'] li:last-child button, [aria-label='This workspace'] button:last-child");
    window.driver.wait_until(&if files.is_empty() {
        "document.querySelector('.empty-state') !== null".to_owned()
    } else {
        // The table of the still bars, `Files, loading`, has another name.
        format!(
            "document.querySelectorAll(\"[aria-label='Files'] [role=row]\").length === {}",
            files.len() + 1
        )
    });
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
/// `File` describes one, with `number` in its ID, and on the day that is `number` before the 29th.
fn file(number: u8, name: &str, size: u32, visibility: &str) -> Value {
    json!({
        "id": format!("3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b{number:02x}"),
        "workspace_id": workspace("Acme")["id"],
        "name": name,
        "media_type": "application/pdf",
        "size_bytes": size,
        "visibility": visibility,
        "content_url": "/v1/public/workspace-files/3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b6a",
        "content_url_expires_at": null,
        "created_at": format!("2026-11-{:02}T10:00:00Z", 29 - number),
        "uploader_id": USER,
    })
}
