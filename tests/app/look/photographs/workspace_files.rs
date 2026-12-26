//! The screens of `workspace_files`.

use app_support::{
    App, SignIn, file_chosen, files_shown, four_files, upload_dialog_shown, uploading,
};
use serde_json::json;
use test_support::Reply;

use super::Screen;

/// The bytes of a file that is uploaded.
static BYTES: [u8; 640_000] = [0; 640_000];

/// What opens the menu of the first row of the table.
const MENU: &str = "[aria-label^='Actions for']";

/// The page Files, with the menu of its first row open.
fn menu_open(app: App) -> SignIn {
    let window = files_shown(app, four_files);
    window.driver.click(MENU);
    window
        .driver
        .wait_until("document.querySelector('[role=menuitem]') !== null");
    window
}

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("workspace_files-list", |app| files_shown(app, four_files)),
    ("workspace_files-none", |app| files_shown(app, Vec::new)),
    ("workspace_files-menu", menu_open),
    ("workspace_files-delete", |app| {
        let window = menu_open(app);
        window.driver.click("[role=menuitem]");
        window
            .driver
            .wait_until("document.querySelector('[role=alertdialog]') !== null");
        window
    }),
    ("workspace_files-upload", |app| {
        upload_dialog_shown(app, four_files)
    }),
    ("workspace_files-upload-chosen", |app| {
        file_chosen(app, four_files, &BYTES).0
    }),
    ("workspace_files-uploading", |app| {
        let answer = Reply::problem(500, "request.internal_error", &json!({})).held();
        let window = uploading(app, four_files, &BYTES, answer);
        window.driver.wait_until(
            "document.body.textContent.includes('Checking') && document.querySelector('.motion-row-in') === null",
        );
        window
    }),
    ("workspace_files-refused", |app| {
        let answer = Reply::problem(422, "files.unsupported_type", &json!({}));
        let window = uploading(app, four_files, &BYTES, answer);
        window
            .driver
            .wait_until("document.querySelector('main [role=alert]') !== null");
        window
    }),
];
