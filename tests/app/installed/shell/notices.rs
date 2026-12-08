//! The installed app holds the license notices of what it ships (CODE-12).

use std::path::{Path, PathBuf};

use app_support::{Builds, Installed};

/// The directory named `licenses` under `directory`, at any depth.
fn licenses_under(directory: &Path) -> Option<PathBuf> {
    for entry in std::fs::read_dir(directory).ok()?.flatten() {
        let path = entry.path();
        if path.is_dir() {
            if entry.file_name() == "licenses" {
                return Some(path);
            }
            if let Some(found) = licenses_under(&path) {
                return Some(found);
            }
        }
    }
    None
}

#[test]
fn code_12_the_installed_app_holds_the_notices_of_the_crates_and_of_the_packages() {
    let builds = Builds::read();
    let installed = Installed::install(&builds);

    let licenses = licenses_under(&installed.resources())
        .expect("the installed app holds a directory of licenses");
    let shell =
        std::fs::read_to_string(licenses.join("shell.txt")).expect("the notices of the crates");
    let window =
        std::fs::read_to_string(licenses.join("window.txt")).expect("the notices of the packages");

    assert!(
        shell.contains("\n  tauri "),
        "the notices name the crate tauri"
    );
    assert!(
        shell.contains("==== MPL-2.0 ===="),
        "the notices hold the text of each license"
    );
    assert!(
        shell.contains("https://crates.io/crates/"),
        "the notices say where a crate's source is had"
    );
    assert!(
        shell.contains("Crates:\n  webview2-com-sys ")
            && shell.contains("Copyright (C) Microsoft Corporation."),
        "the notices hold the license of the WebView2 loader that a crate carries"
    );
    assert!(
        window.contains("==== @tauri-apps/api "),
        "the notices name the package of the bridge"
    );
    assert!(
        window.contains("Apache License"),
        "the notices hold the package's license text"
    );
}

#[cfg(target_os = "linux")]
#[test]
fn code_12_the_appimage_holds_the_license_texts_of_the_webview_and_of_the_toolkit_that_it_carries()
{
    let builds = Builds::read();
    let installed = Installed::install(&builds);

    let unpacked = installed.resources();
    let texts = unpacked
        .parent()
        .expect("the unpacked AppImage's `usr`")
        .join("share/doc");

    for package in [
        "libwebkit2gtk-4.1-0",
        "libjavascriptcoregtk-4.1-0",
        "libgtk-3-0",
        "libglib2.0-0",
    ] {
        assert!(
            texts.join(package).join("copyright").is_file(),
            "the license text of {package} is there"
        );
    }
}
