//! The installed app holds the license notices of what it ships (CODE-12).

#[cfg(target_os = "linux")]
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use app_support::{Builds, Installed};

/// The parts of others that the window holds as its own files, from the one list of them.
#[expect(
    dead_code,
    reason = "the test reads of each part the name that its block gives it and the file of its license's text"
)]
#[path = "../../../../xtask/src/notices/own/parts.rs"]
mod parts;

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
fn code_12_the_installed_app_holds_the_notices_of_the_crates_the_packages_and_each_part_of_others_in_the_window()
 {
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
    let repository = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let own = parts::OWN
        .iter()
        .map(|each| (each.part.to_owned(), each.text.to_owned()));
    for (part, text) in own.chain(bundled_parts(&repository)) {
        let text = std::fs::read_to_string(repository.join(text))
            .expect("the repository holds the text of the part's license");
        let block = window
            .split("\n==== ")
            .find(|block| block.contains(&format!("\n{part}\n")))
            .unwrap_or_else(|| panic!("the notices name {part:?}, which the window holds"));
        assert!(
            block.contains(&text),
            "the notices hold the license of {part:?}"
        );
    }
}

/// Each part of others that a package of the window's build puts into the window's bundle, from
/// the one list of them in `repository`, `xtask/src/notices/bundled/parts.json`: its `part` and
/// its `text`.
fn bundled_parts(repository: &Path) -> Vec<(String, String)> {
    let list = std::fs::read_to_string(repository.join("xtask/src/notices/bundled/parts.json"))
        .expect("the list of the parts that the build puts in");
    let list: serde_json::Value = serde_json::from_str(&list).expect("the list is JSON");
    let field = |part: &serde_json::Value, name: &str| {
        part[name]
            .as_str()
            .unwrap_or_else(|| panic!("each part of the list has a text `{name}`"))
            .to_owned()
    };
    list.as_array()
        .expect("the list is an array")
        .iter()
        .map(|part| (field(part, "part"), field(part, "text")))
        .collect()
}

#[cfg(target_os = "linux")]
#[test]
fn code_12_the_appimage_holds_the_license_texts_of_the_webview_and_of_the_toolkit_that_it_carries()
{
    let builds = Builds::read();
    let installed = Installed::install(&builds);

    let licenses = licenses_under(&installed.resources())
        .expect("the installed app holds a directory of licenses");
    let texts = licenses.join("system");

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

/// The owners of each file that `tools/linux/appimage/files.txt` lists: of each line that holds
/// more than white space and doesn't start with `#`, the words after its first `:`, which white space separates,
/// each with what stands before that `:`, without the spaces around it: a package's name, or a
/// tool's between `[` and `]`.
///
/// # Panics
///
/// Panics, as `just notices` refuses them, on such a line that holds no `:`, whose owner, or a
/// tool's name between `[` and `]`, is empty or holds a space, a `/`, a `[` or a `]` but the
/// tool's two, that names no file, or that names a file whose path starts with `/`, or holds a part
/// between two `/` that is empty, `.` or `..`.
#[cfg(target_os = "linux")]
fn listed_files() -> BTreeMap<String, Vec<String>> {
    let mut listed: BTreeMap<String, Vec<String>> = BTreeMap::new();
    for line in include_str!("../../../../tools/linux/appimage/files.txt")
        .lines()
        .filter(|line| !line.trim().is_empty() && !line.starts_with('#'))
    {
        let (owner, files) = line
            .split_once(':')
            .unwrap_or_else(|| panic!("`{line}` names no owner before a `:`"));
        let owner = owner.trim();
        let name = owner
            .strip_prefix('[')
            .and_then(|tool| tool.strip_suffix(']'))
            .unwrap_or(owner);
        assert!(
            !name.is_empty() && !name.contains([' ', '/', '[', ']']),
            "`{line}` names no owner before a `:`"
        );
        let files: Vec<&str> = files.split_whitespace().collect();
        assert!(!files.is_empty(), "`{line}` names no file after its `:`");
        for file in files {
            assert!(
                !file.starts_with('/')
                    && !file
                        .split('/')
                        .any(|part| part.is_empty() || part == "." || part == ".."),
                "`{line}` names {file}, which is no path in the .AppImage from its root"
            );
            listed
                .entry(file.to_owned())
                .or_default()
                .push(owner.to_owned());
        }
    }
    listed
}

/// The paths, from `root`, of the files and links under `directory`, at any depth, with `/`
/// between their parts. A link to a directory is a link, whose directory it doesn't read.
#[cfg(target_os = "linux")]
fn entries_under(root: &Path, directory: &Path, found: &mut Vec<String>) {
    for entry in std::fs::read_dir(directory).expect("the directory can be read") {
        let entry = entry.expect("each entry of the directory can be read");
        let path = entry.path();
        let kind = entry.file_type().expect("each entry has a kind");
        if kind.is_dir() {
            entries_under(root, &path, found);
        } else {
            let from_root = path
                .strip_prefix(root)
                .expect("the entry is under the root");
            found.push(from_root.to_string_lossy().into_owned());
        }
    }
}

/// Whether the file or link at `path`, from the root of an unpacked `.AppImage` of the app named
/// `name`, is the app's own: its program, `usr/bin/client`, what it holds under `usr/lib/<name>/`,
/// among them its notices, and the entry for the desktop and the icons that Tauri's bundler and
/// linuxdeploy write for it: `usr/share/applications/<name>.desktop`, each
/// `usr/share/icons/hicolor/<size>/apps/client.png`, and, at the root, `<name>.desktop`,
/// `<name>.png`, `client.png` and `.DirIcon`.
#[cfg(target_os = "linux")]
fn own(path: &str, name: &str) -> bool {
    path == "usr/bin/client"
        || path.starts_with(&format!("usr/lib/{name}/"))
        || path == format!("usr/share/applications/{name}.desktop")
        || path
            .strip_prefix("usr/share/icons/hicolor/")
            .and_then(|size| size.strip_suffix("/apps/client.png"))
            .is_some_and(|size| !size.contains('/'))
        || [
            format!("{name}.desktop"),
            format!("{name}.png"),
            "client.png".to_owned(),
            ".DirIcon".to_owned(),
        ]
        .contains(&path.to_owned())
}

/// The root of the `.AppImage` that `installed` unpacks.
#[cfg(target_os = "linux")]
fn unpacked_root(installed: &Installed) -> PathBuf {
    installed
        .resources()
        .parent()
        .and_then(Path::parent)
        .expect("the unpacked AppImage's root")
        .to_path_buf()
}

/// The `.AppImage` of the older build, installed and unpacked.
#[cfg(target_os = "linux")]
struct Unpacked {
    /// The name of the check's builds.
    name: String,
    installed: Installed,
    /// Where it is unpacked to.
    root: PathBuf,
    /// The path of each file that it carries, from `root`.
    carried: Vec<String>,
}

#[cfg(target_os = "linux")]
impl Unpacked {
    fn install() -> Self {
        let builds = Builds::read();
        let installed = Installed::install(&builds);
        let root = unpacked_root(&installed);
        let mut carried = Vec::new();
        entries_under(&root, &root, &mut carried);
        Self {
            name: builds.name,
            installed,
            root,
            carried,
        }
    }
}

#[cfg(target_os = "linux")]
#[test]
fn code_11_the_appimage_carries_no_file_that_the_list_of_its_files_lacks() {
    let unpacked = Unpacked::install();
    let Unpacked {
        name,
        root,
        carried,
        ..
    } = &unpacked;
    let listed = listed_files();

    let unlisted: Vec<&String> = carried
        .iter()
        .filter(|path| !own(path, name) && !listed.contains_key(*path))
        .collect();

    assert!(
        carried.iter().any(|path| path == "usr/lib/libgtk-3.so.0"),
        "the AppImage carries the toolkit: {carried:?}"
    );
    assert!(
        !root.join("usr/lib/girepository-1.0").exists(),
        "the AppImage carries no typelibs"
    );
    assert!(
        !root.join("usr/share/doc").exists(),
        "the AppImage carries no copies of license files beside its notices"
    );
    assert!(
        unlisted.is_empty(),
        "the AppImage carries files that tools/linux/appimage/files.txt doesn't list: {unlisted:?}"
    );
}

#[cfg(target_os = "linux")]
#[test]
fn code_11_the_appimage_holds_the_schemas_that_its_libraries_read_compiled() {
    let builds = Builds::read();
    let installed = Installed::install(&builds);
    let root = unpacked_root(&installed);

    let compiled = std::fs::read(root.join("usr/share/glib-2.0/schemas/gschemas.compiled"))
        .expect("the compiled schemas");

    for schema in ["org.gtk.Settings.FileChooser", "org.gnome.system.proxy"] {
        assert!(
            compiled
                .windows(schema.len())
                .any(|bytes| bytes == schema.as_bytes()),
            "the compiled schemas hold {schema}"
        );
    }
}

#[cfg(target_os = "linux")]
#[test]
fn code_12_the_appimage_holds_the_license_file_of_each_package_whose_file_it_carries() {
    let Unpacked {
        installed, carried, ..
    } = Unpacked::install();
    let listed = listed_files();
    let licenses = licenses_under(&installed.resources())
        .expect("the installed app holds a directory of licenses");
    let word = std::fs::read_to_string(licenses.join("system.txt"))
        .expect("the word on the system's files");

    let packages: Vec<&String> = carried
        .iter()
        .filter_map(|path| listed.get(path))
        .flatten()
        .filter(|owner| !owner.starts_with('['))
        .collect();

    assert!(
        packages.iter().any(|package| *package == "libgtk-3-0"),
        "{packages:?}"
    );
    for package in packages {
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

#[cfg(target_os = "linux")]
#[test]
fn code_12_the_appimage_holds_the_license_texts_of_the_appimage_tools_parts() {
    let builds = Builds::read();
    let installed = Installed::install(&builds);
    let licenses = licenses_under(&installed.resources())
        .expect("the installed app holds a directory of licenses");
    let tools = std::fs::read_to_string(licenses.join("appimage.txt"))
        .expect("the license texts of the AppImage tools' parts");

    let mut named: Vec<(String, Vec<String>)> = Vec::new();
    for (file, owners) in listed_files() {
        for tool in owners.into_iter().filter(|owner| owner.starts_with('[')) {
            match named.iter_mut().find(|(each, _)| *each == tool) {
                Some((_, files)) => files.push(file.clone()),
                None => named.push((tool, vec![file.clone()])),
            }
        }
    }

    assert!(
        tools.contains("\nFiles: the runtime, at the head of the .AppImage\n==== MIT ====\n")
            && tools.contains("\n==== LGPL-2.1 ====\nlibfuse 3.15.0"),
        "the notices hold the runtime's texts"
    );
    assert!(!named.is_empty(), "the list names the AppImage tools");
    for (tool, files) in named {
        let line = tools
            .lines()
            .filter_map(|line| line.strip_prefix("Files: "))
            .find(|line| {
                files
                    .iter()
                    .all(|file| line.split(' ').any(|word| word == file))
            });
        assert!(
            line.is_some(),
            "the notices name the files of {tool}: {files:?}"
        );
    }
}

#[cfg(target_os = "linux")]
#[test]
fn code_11_the_appimage_starts_with_the_repositorys_runtime() {
    let builds = Builds::read();
    let runtime = std::fs::read(
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../../tools/linux/appimage/runtime-x86_64"),
    )
    .expect("the repository's runtime");
    let mut start = vec![0; runtime.len()];

    std::io::Read::read_exact(
        &mut std::fs::File::open(&builds.older_installer).expect("the AppImage"),
        &mut start,
    )
    .expect("the AppImage's start");

    assert!(
        start == runtime,
        "the AppImage starts with the repository's runtime"
    );
}
