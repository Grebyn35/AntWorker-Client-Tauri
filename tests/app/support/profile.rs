//! The page Profile of the account, in the window of an app that a driver drives, over a stand-in for its
//! API.

use serde_json::{Value, json};
#[cfg(target_os = "linux")]
use tempfile::TempDir;
use test_support::{Reply, USER};

use crate::app::{App, repository};
use crate::sign_in::SignIn;
use crate::window_frame::{account_opened, framed, three_members, workspace};

/// The path of the photo of the person who signed in, as an answer gives it.
const AVATAR_PATH: &str = "/v1/public/avatars/7b8c9d0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e";

/// The answer of 200 that gives the account of Olivia Owner, with a photo where `photo` holds.
#[must_use]
pub fn account(photo: bool) -> Reply {
    let mut account = json!({
        "id": USER,
        "name": "Olivia Owner",
        "email": "owner@example.com",
        "email_verified": true,
    });
    if photo {
        account["avatar_url"] = Value::from(AVATAR_PATH);
    }
    Reply::json(200, &account).header("etag", "\"1\"")
}

/// The page Profile of `app`, for Olivia Owner, who signed in, and who has a photo where `photo` holds,
/// once it shows.
///
/// # Panics
///
/// Panics as [`framed`] and [`account_opened`] do, and where the page doesn't show within the bound.
#[must_use]
pub fn profile_shown(app: App, photo: bool) -> SignIn {
    let answers = if photo { with_a_photo } else { three_members };
    let window = framed(app, &[workspace("Acme")], answers);
    account_opened(&window);
    window.driver.wait_until(if photo {
        "document.querySelector('main h1').textContent === 'Profile' && document.querySelector('main img') !== null"
    } else {
        "document.querySelector('main h1').textContent === 'Profile'"
    });
    window
}

/// Has the API of `window` give the account with a photo, whose picture is the app's icon.
fn with_a_photo(window: &SignIn) {
    three_members(window);
    let icon = std::fs::read(repository().join("src-tauri/icons/128x128.png"));
    window.api.reply("GET /v1/users/me", account(true));
    window.api.reply(
        "GET /v1/public/avatars/{avatar_id}",
        Reply::bytes(200, "image/png", icon.expect("the app has an icon")),
    );
}

/// Has the person whom `window` shows Profile choose the file `face.png`, of the bytes `bytes`, for their
/// photo, in the system's file picker, whose upload the API answers with `reply`, and gives the directory
/// that holds the file until it is dropped.
///
/// # Panics
///
/// Panics where no picker opens, or it stays.
#[cfg(target_os = "linux")]
#[must_use]
pub fn photo_chosen(window: &SignIn, bytes: &[u8], reply: Reply) -> TempDir {
    window.api.reply("PUT /v1/users/me/avatar", reply);
    let directory = tempfile::tempdir().expect("the system gives a temporary directory");
    let path = directory.path().join("face.png");
    std::fs::write(&path, bytes).expect("the file is written");
    window.driver.press_button("Upload photo");
    window.driver.display().picks(&path);
    directory
}

/// Has the person whom `window` shows Profile open the dialog that changes their address, and type the new
/// one, `olivia@newmail.example`.
///
/// # Panics
///
/// Panics where the dialog doesn't show within the bound.
pub fn new_address_typed(window: &SignIn) {
    window.driver.press_button("Change");
    window
        .driver
        .wait_until("document.activeElement.name === 'email'");
    window.driver.type_keys("olivia@newmail.example");
}
