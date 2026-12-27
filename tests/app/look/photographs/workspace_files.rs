//! The screens of `workspace_files`.

use app_support::{
    App, CONTENT, SignIn, UPLOAD, downloading, file_chosen, files_shown, four_files,
    upload_dialog_shown, uploading,
};
use serde_json::json;
use test_support::Reply;

use super::Screen;

/// The bytes of a file that is uploaded.
static BYTES: [u8; 640_000] = [0; 640_000];

/// The page Files, with the menu of its public file open.
fn menu_open(app: App) -> SignIn {
    let window = files_shown(app, four_files);
    window.driver.click("[aria-label='Actions for logo.png']");
    window
        .driver
        .wait_until("document.querySelector('[role=menuitem]') !== null");
    window
}

/// The page Files, of whose first file the person downloads the bytes that the API answers with
/// `reply`, once the page says `words` of it.
fn first_downloaded(app: App, reply: Reply, words: &str) -> SignIn {
    let (window, _folder) = downloading(
        files_shown(app, four_files),
        CONTENT,
        "Q3 report.pdf",
        reply,
    );
    window
        .driver
        .wait_until(&format!("document.body.textContent.includes('{words}')"));
    window
}

/// The API's answer of the bytes of the first of [`four_files`].
fn first_file() -> Reply {
    Reply::bytes(200, "application/pdf", vec![0; 1_200_000])
}

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("workspace_files-list", |app| files_shown(app, four_files)),
    ("workspace_files-none", |app| files_shown(app, Vec::new)),
    ("workspace_files-menu", menu_open),
    ("workspace_files-delete", |app| {
        let window = menu_open(app);
        window.driver.click("[role=menuitem]:last-child");
        window
            .driver
            .wait_until("document.querySelector('[role=alertdialog]') !== null");
        window
    }),
    ("workspace_files-upload", |app| {
        upload_dialog_shown(files_shown(app, four_files))
    }),
    ("workspace_files-upload-chosen", |app| {
        file_chosen(files_shown(app, four_files), &BYTES).0
    }),
    ("workspace_files-uploading", |app| {
        let answer = Reply::problem(500, "request.internal_error", &json!({})).held();
        let window = uploading(files_shown(app, four_files), UPLOAD, &BYTES, answer);
        window.driver.wait_until(
            "document.body.textContent.includes('Checking') && document.querySelector('.motion-row-in') === null",
        );
        window
    }),
    ("workspace_files-refused", |app| {
        let answer = Reply::problem(422, "files.unsupported_type", &json!({}));
        let window = uploading(files_shown(app, four_files), UPLOAD, &BYTES, answer);
        window
            .driver
            .wait_until("document.querySelector('main [role=alert]') !== null");
        window
    }),
    ("workspace_files-downloading", |app| {
        first_downloaded(app, first_file().stalled_in_body(), "50%")
    }),
    ("workspace_files-stopped", |app| {
        first_downloaded(app, first_file().closed_in_body(), "Stopped at 50%")
    }),
    ("workspace_files-saved", |app| {
        first_downloaded(app, first_file(), "In Downloads.")
    }),
];
