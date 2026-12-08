//! The installed app holds the license notices of what it ships (CODE-12).

#[cfg(target_os = "linux")]
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use app_support::{Builds, Installed};

/// The directory named `licenses` under `directory`, at any depth.
fn licenses_under(directory: &Path) -> Option<PathBuf> {
    for entry in std::fs::read_dir(directory).expect("the directory can be read") {
        let entry = entry.expect("each entry of the directory can be read");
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

/// The package of each library file that `tools/linux/appimage-libraries.txt` lists: of each line
/// that is neither empty nor starts with `#`, the names after its first `:`, which spaces
/// separate, each with what stands before that `:`.
///
/// # Panics
///
/// Panics on such a line that holds no `:`, or whose package is empty or holds a space or a `/`,
/// as `just notices` refuses them.
#[cfg(target_os = "linux")]
fn listed_libraries() -> BTreeMap<String, String> {
    let mut listed = BTreeMap::new();
    for line in include_str!("../../../../tools/linux/appimage-libraries.txt")
        .lines()
        .filter(|line| !line.trim().is_empty() && !line.starts_with('#'))
    {
        let (package, files) = line
            .split_once(':')
            .unwrap_or_else(|| panic!("`{line}` names no package before a `:`"));
        let package = package.trim();
        assert!(
            !package.is_empty() && !package.contains([' ', '/']),
            "`{line}` names no package before a `:`"
        );
        for file in files.split_whitespace() {
            listed.insert(file.to_owned(), package.to_owned());
        }
    }
    listed
}

/// The names of the files and links under `directory`, at any depth, whose name holds `.so`.
#[cfg(target_os = "linux")]
fn libraries_under(directory: &Path, found: &mut Vec<String>) {
    for entry in std::fs::read_dir(directory).expect("the directory can be read") {
        let entry = entry.expect("each entry of the directory can be read");
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        if path.is_dir() && !path.is_symlink() {
            libraries_under(&path, found);
        } else if name.contains(".so") {
            found.push(name);
        }
    }
}

#[cfg(target_os = "linux")]
#[test]
fn code_11_the_appimage_carries_no_library_file_that_the_list_of_the_systems_libraries_lacks() {
    let builds = Builds::read();
    let installed = Installed::install(&builds);
    let mut carried = Vec::new();
    libraries_under(&installed.resources(), &mut carried);
    let listed = listed_libraries();

    let unlisted: Vec<&String> = carried
        .iter()
        .filter(|name| !listed.contains_key(*name))
        .collect();

    assert!(
        carried.iter().any(|name| name == "libgtk-3.so.0"),
        "the AppImage carries the toolkit: {carried:?}"
    );
    assert!(
        unlisted.is_empty(),
        "the AppImage carries library files that tools/linux/appimage-libraries.txt doesn't list: {unlisted:?}"
    );
}

#[cfg(target_os = "linux")]
#[test]
fn code_12_the_appimage_holds_the_license_file_of_each_package_whose_library_it_carries() {
    let builds = Builds::read();
    let installed = Installed::install(&builds);
    let mut carried = Vec::new();
    libraries_under(&installed.resources(), &mut carried);
    let listed = listed_libraries();
    let licenses = licenses_under(&installed.resources())
        .expect("the installed app holds a directory of licenses");
    let word = std::fs::read_to_string(licenses.join("system.txt"))
        .expect("the word on the system's libraries");

    for package in carried.iter().filter_map(|name| listed.get(name)) {
        let text = licenses.join("system").join(package).join("copyright");
        let read = std::fs::read_to_string(&text).unwrap_or_default();
        assert!(!read.trim().is_empty(), "{}", text.display());
        assert!(
            word.contains(&format!("\n{package}, of ")),
            "system.txt names {package}"
        );
    }
    assert!(word.contains("system's archive of packages"), "{word}");
}
