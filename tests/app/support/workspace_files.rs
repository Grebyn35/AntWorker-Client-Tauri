//! The page Files of a workspace, in the window of an app that a driver drives, over a stand-in for
//! its API.

use serde_json::{Value, json};
use test_support::{Reply, USER};

use crate::app::App;
#[cfg(target_os = "linux")]
use crate::app::wait_for;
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
    window.driver.press_button("Files");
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

/// The page Files of `app`, as [`files_shown`] shows it, with the dialog that uploads a file open.
///
/// # Panics
///
/// Panics as [`files_shown`] does, and where the dialog doesn't show within the bound.
#[must_use]
pub fn upload_dialog_shown(app: App, files: fn() -> Vec<Value>) -> SignIn {
    let window = files_shown(app, files);
    window.driver.click("main header button");
    window
        .driver
        .wait_until("document.querySelector('[role=dialog]') !== null");
    window
}

/// The dialog that uploads a file, as [`upload_dialog_shown`] shows it, once the person chose the
/// file `budget.xlsx`, of the bytes `bytes`, in the system's file picker, with the directory that
/// holds the file until it is dropped.
///
/// # Panics
///
/// Panics as [`upload_dialog_shown`] does, where no picker opens, and where the dialog doesn't show
/// the file within the bound.
#[cfg(target_os = "linux")]
#[must_use]
pub fn file_chosen(
    app: App,
    files: fn() -> Vec<Value>,
    bytes: &[u8],
) -> (SignIn, tempfile::TempDir) {
    let window = upload_dialog_shown(app, files);
    let directory = tempfile::tempdir().expect("the system gives a temporary directory");
    let path = directory.path().join("budget.xlsx");
    std::fs::write(&path, bytes).expect("the file is written");
    window.driver.click("[role=dialog] button");
    window.driver.display().picks(&path);
    window
        .driver
        .wait_until("document.querySelector('[role=dialog]').textContent.includes('budget.xlsx')");
    (window, directory)
}

/// The page Files of `app`, once the person uploaded `budget.xlsx`, as [`file_chosen`] has them
/// choose it, for everyone who has its link, whose upload the API answers with `reply`, and the API
/// has its bytes.
///
/// # Panics
///
/// Panics as [`file_chosen`] does, and where the API gets no upload within the bound.
#[cfg(target_os = "linux")]
#[must_use]
pub fn uploading(app: App, files: fn() -> Vec<Value>, bytes: &[u8], reply: Reply) -> SignIn {
    let (window, _directory) = file_chosen(app, files, bytes);
    window
        .api
        .reply("POST /v1/workspaces/{workspace_id}/files", reply);
    window
        .driver
        .click("[role=dialog] label:has(input[value=public])");
    window
        .driver
        .click("[role=dialog] .modal__footer button:last-child");
    wait_for("the API has the file", || {
        window
            .api
            .requests()
            .iter()
            .any(|sent| sent.method == "POST" && sent.path.ends_with("/files"))
            .then_some(())
    });
    window
}

/// The page Files of `app`, once the person asked for the download of its first file, which the API
/// answers with `reply`, into the place `name` of the folder `Downloads`, which they chose in the system's
/// save panel, in a directory of the test's own, and that directory, which goes once this is dropped.
///
/// # Panics
///
/// Panics as [`files_shown`] does, and where no panel opens, or it stays.
#[cfg(target_os = "linux")]
#[must_use]
pub fn downloading(app: App, name: &str, reply: Reply) -> (SignIn, tempfile::TempDir) {
    let window = files_shown(app, four_files);
    window.api.reply(
        "GET /v1/workspaces/{workspace_id}/files/{file_id}/content",
        reply,
    );
    let folder = tempfile::tempdir().expect("the system gives a temporary directory");
    let downloads = folder.path().join("Downloads");
    std::fs::create_dir(&downloads).expect("the folder is made");
    window.driver.click("[aria-label^='Download ']");
    window.driver.display().picks(&downloads.join(name));
    (window, folder)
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
