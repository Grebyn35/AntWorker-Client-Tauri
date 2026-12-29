//! What WebView2 keeps on the device of what a person typed, once the app has ended.

use std::fs;
use std::path::{Path, PathBuf};

use app_support::{App, Key, SignIn, challenge};
use serde_json::json;
use test_support::Reply;

/// The email address that [`SignIn::fill`] types.
const TYPED: &str = "owner@example.com";

/// Each file in `directory`, and in the directories in it.
fn files_in(directory: &Path) -> Vec<PathBuf> {
    fs::read_dir(directory)
        .expect("the directory is read")
        .map(|entry| entry.expect("the directory is read").path())
        .flat_map(|path| {
            if path.is_dir() {
                files_in(&path)
            } else {
                vec![path]
            }
        })
        .collect()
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

    let files = files_in(kept.path());

    // WebView2 did keep its files here, among them the one in which it would keep what was typed.
    assert!(
        files.iter().any(|file| file.ends_with("Default/Web Data")),
        "{files:?}"
    );
    let wide: Vec<u8> = TYPED.encode_utf16().flat_map(u16::to_le_bytes).collect();
    let forms = [TYPED.as_bytes(), &wide];
    let holds = |file: &PathBuf| {
        let bytes = fs::read(file).expect("a file of an app that has ended is read");
        forms
            .iter()
            .any(|typed| bytes.windows(typed.len()).any(|part| part == *typed))
    };
    let held: Vec<&PathBuf> = files.iter().filter(|file| holds(file)).collect();
    assert!(held.is_empty(), "{held:?}");
}
