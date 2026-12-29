//! What WebView2 keeps on the device of what a person typed, once the app has ended.

use std::path::{Path, PathBuf};
use std::{fs, io};

use app_support::{App, Key, SignIn, challenge, wait_for};
use serde_json::json;
use test_support::Reply;

/// The email address that [`SignIn::fill`] types.
const TYPED: &str = "owner@example.com";

/// Each file in `directory`, and in the directories in it, with what it holds, or an error where one can't be read.
fn files_in(directory: &Path) -> io::Result<Vec<(PathBuf, Vec<u8>)>> {
    let mut files = Vec::new();
    for entry in fs::read_dir(directory)? {
        let path = entry?.path();
        if path.is_dir() {
            files.extend(files_in(&path)?);
        } else {
            let bytes = fs::read(&path)?;
            files.push((path, bytes));
        }
    }
    Ok(files)
}

#[test]
fn shell_149_no_file_of_webview2s_holds_the_address_that_was_typed_once_the_app_has_ended() {
    let kept = tempfile::tempdir().expect("the system gives a temporary directory");
    let app = App::built().with_webview_files_in(kept.path());
    let window = SignIn::shown_by(app, challenge());
    window.api.reply(
        "POST /v1/sessions/second-factor",
        Reply::problem(401, "auth.invalid_second_factor", &json!({})),
    );
    // The form of the address and the password goes as the API takes it, and a second one after it.
    window.type_a_code();
    window.driver.press(Key::Enter);
    window.wait_for_code("");
    drop(window);

    // WebView2's own processes end a moment after the app, and hold and remove files until then.
    let files = wait_for("WebView2 lets its files go", || files_in(kept.path()).ok());

    // WebView2 did keep its files here, among them the one in which it would keep what was typed.
    assert!(
        files
            .iter()
            .any(|(file, _)| file.ends_with("Default/Web Data")),
        "{:?}",
        files.iter().map(|(file, _)| file).collect::<Vec<_>>()
    );
    let wide: Vec<u8> = TYPED.encode_utf16().flat_map(u16::to_le_bytes).collect();
    let forms = [TYPED.as_bytes(), &wide];
    let holds = |bytes: &[u8]| {
        forms
            .iter()
            .any(|typed| bytes.windows(typed.len()).any(|part| part == *typed))
    };
    let held: Vec<&PathBuf> = files
        .iter()
        .filter(|(_, bytes)| holds(bytes))
        .map(|(file, _)| file)
        .collect();
    assert!(held.is_empty(), "{held:?}");
}
