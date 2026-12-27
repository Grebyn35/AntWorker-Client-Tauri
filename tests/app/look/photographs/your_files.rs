//! The screens of `your_files`. What a list of files draws of an upload and of a download is among those
//! of `workspace_files`, which draws the same list (ADR-0073).

use app_support::{App, SignIn, file_chosen, three_own_files, uploading, your_files_shown};
use serde_json::json;
use test_support::Reply;

use super::Screen;

/// The bytes of a file that is uploaded.
static BYTES: [u8; 3_000] = [0; 3_000];

/// The page Your files, with the menu of the file `name` open.
fn menu_open(app: App, name: &str) -> SignIn {
    let window = your_files_shown(app, three_own_files);
    window
        .driver
        .click(&format!("[aria-label='Actions for {name}']"));
    window
        .driver
        .wait_until("document.querySelector('[role=menuitem]') !== null");
    window
}

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("your_files-list", |app| {
        your_files_shown(app, three_own_files)
    }),
    ("your_files-none", |app| your_files_shown(app, Vec::new)),
    ("your_files-menu", |app| menu_open(app, "portfolio.pdf")),
    ("your_files-delete", |app| {
        let window = menu_open(app, "passport-scan.pdf");
        window.driver.click("[role=menuitem]");
        window
            .driver
            .wait_until("document.querySelector('[role=alertdialog]') !== null");
        window
    }),
    ("your_files-upload-chosen", |app| {
        file_chosen(your_files_shown(app, three_own_files), &BYTES).0
    }),
    ("your_files-refused", |app| {
        let answer = Reply::problem(413, "request.payload_too_large", &json!({}));
        let window = uploading(
            your_files_shown(app, three_own_files),
            "POST /v1/users/me/files",
            &BYTES,
            answer,
        );
        window
            .driver
            .wait_until("document.querySelector('main [role=alert]') !== null");
        window
    }),
];
