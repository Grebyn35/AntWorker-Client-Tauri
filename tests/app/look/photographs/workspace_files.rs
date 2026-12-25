//! The screens of `workspace_files`.

use app_support::{App, SignIn, files_shown, four_files};

use super::Screen;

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
];
