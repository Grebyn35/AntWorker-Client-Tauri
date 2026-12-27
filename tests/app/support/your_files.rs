//! The page Your files of the account, in the window of an app that a driver drives, over a stand-in
//! for its API.

use serde_json::{Value, json};
use test_support::USER;

use crate::app::App;
use crate::files::rows_shown;
use crate::sign_in::SignIn;
use crate::window_frame::{account_opened, framed, page, three_members, workspace};
use crate::workspace_files::file;

/// The page Your files of `app`, once its table shows a row of each of `files`, such as
/// [`three_own_files`], or what stands there where there is none, for Olivia Owner, who signed in.
///
/// # Panics
///
/// Panics as [`framed`] and [`account_opened`] do.
#[must_use]
pub fn your_files_shown(app: App, files: fn() -> Vec<Value>) -> SignIn {
    let window = framed(app, &[workspace("Acme")], three_members);
    let files = files();
    window.api.reply("GET /v1/users/me/files", page(&files));
    account_opened(&window);
    window.driver.press_button("Your files");
    rows_shown(&window, "Your files", files.len());
    window
}

/// Three files of a person's own: a scan, a public portfolio, and one of a long name.
#[must_use]
pub fn three_own_files() -> Vec<Value> {
    vec![
        own_file(1, "passport-scan.pdf", 820_000, "private"),
        own_file(2, "portfolio.pdf", 5_100_000, "public"),
        own_file(
            3,
            "Notes from the general meeting of the shareholders, with each annex.txt",
            3_000,
            "private",
        ),
    ]
}

/// The file `name` of Olivia Owner's own, as the copy's `UserFile` describes one, of what [`file()`] gives.
fn own_file(number: u8, name: &str, size: u32, visibility: &str) -> Value {
    let mut own = file(number, name, size, visibility);
    let id = own["id"].as_str().unwrap_or_default().to_owned();
    own["content_url"] = if visibility == "public" {
        json!(format!("/v1/public/user-files/{id}"))
    } else {
        json!(format!(
            "/v1/users/me/files/{id}/content?expires=1&signature=s"
        ))
    };
    own["user_id"] = json!(USER);
    if let Some(fields) = own.as_object_mut() {
        fields.remove("workspace_id");
        fields.remove("uploader_id");
    }
    own
}
