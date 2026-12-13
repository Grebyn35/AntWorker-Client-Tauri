//! On Linux, the notices of what the `.AppImage` carries of others' but what `shell.txt` and
//! `window.txt` hold the notices of, as [`super`] says (CODE-11, CODE-12), from the list of its
//! files, [`FILES`]:
//!
//! - `system.txt`, which names the system, the packages of the list with their source packages
//!   and their files, and where their source is had, and the license file of each of those
//!   packages, in `system/`;
//! - `appimage.txt`, the license texts of the AppImage tools' parts: the runtime's, and each
//!   tool's that the list names, from [`LICENSES`], which were read for the tools that the bundler
//!   of Tauri's command line [`TOOLS_READ_FOR`] fetches.

use std::collections::BTreeMap;
use std::fs;
use std::path::Path;
use std::process::Command;

/// The list of the files of the `.AppImage` that are not the app's own, by their owners, from the
/// root.
pub const FILES: &str = "tools/linux/appimage/files.txt";

/// The folder that holds the license text of each of the AppImage tools' parts, from the root, as
/// `<name>.txt`: the runtime's as [`RUNTIME_LICENSE`], and each tool's under the name that the
/// list gives it.
pub const LICENSES: &str = "tools/linux/appimage/licenses";

/// The name of the runtime's license text in [`LICENSES`], which the `.AppImage` starts with
/// whatever the list names.
const RUNTIME_LICENSE: &str = "runtime";

/// The version of Tauri's command line, `@tauri-apps/cli`, whose bundler fetches the AppImage
/// tools whose license texts [`LICENSES`] holds.
const TOOLS_READ_FOR: &str = "2.13.0";

/// The lock file of the window's packages, from the root, which pins Tauri's command line.
const LOCK: &str = "package-lock.json";

/// Where [`LOCK`] gives the entry of Tauri's command line, among its `packages`.
const CLI: &str = "node_modules/@tauri-apps/cli";

/// The file in which a Linux system names itself.
const OS_RELEASE: &str = "/etc/os-release";

/// Where the system keeps the license file of each package, as `<package>/copyright`.
const DOCS: &str = "/usr/share/doc";

/// Where the archive of Ubuntu's packages gives a source package, followed by its name.
const UBUNTU_SOURCES: &str = "https://launchpad.net/ubuntu/+source/";

/// What `dpkg-query` prints of each installed package that it is given: its name, its source
/// package's name and its source package's version, which spaces separate, on a line of its own.
const SOURCE_FORMAT: &str = "${Package} ${source:Package} ${source:Version}\n";

/// Who a file of the `.AppImage` is of.
#[derive(Debug, PartialEq, Eq)]
pub enum Owner {
    /// A package of the system that the `.AppImage` was built on.
    Package(String),
    /// One of the AppImage tools.
    Tool(String),
}

/// An owner of the list, with its files, in the order that the list names them.
#[derive(Debug, PartialEq, Eq)]
pub struct Owned {
    /// The owner.
    pub owner: Owner,
    /// The paths of its files in the `.AppImage`, from its root.
    pub files: Vec<String>,
}

/// Writes, into `directory`, `system.txt` as [`of_the_system`] gives it for the packages of
/// [`FILES`] under `root`, the system's [`OS_RELEASE`], and the source packages that `dpkg-query`
/// names for them, the license file of each package of the list, from [`DOCS`], as
/// `system/<package>/copyright`, in place of what `system/` held, and `appimage.txt`, as
/// [`of_the_tools`] gives it for the tools of the list, once [`read_for_the_cli`] holds for
/// [`LOCK`] under `root`.
///
/// # Errors
///
/// Fails, with what failed, where the list, [`OS_RELEASE`] or [`LOCK`] can't be read, where
/// [`read_for_the_cli`] or [`listed`] refuses what it reads, where `dpkg-query` can't run or
/// fails, where what it prints is refused, as [`sources_of`] says, where [`of_the_system`] or
/// [`of_the_tools`] fails, where a package's license file can't be read, and where a file can't
/// be written.
pub fn write(root: &Path, directory: &Path) -> Result<(), String> {
    let lock_path = root.join(LOCK);
    let lock = fs::read_to_string(&lock_path)
        .map_err(|error| format!("{}: {error}", lock_path.display()))?;
    read_for_the_cli(&lock)?;
    let list_path = root.join(FILES);
    let list = fs::read_to_string(&list_path)
        .map_err(|error| format!("{}: {error}", list_path.display()))?;
    let named = fs::read_to_string(OS_RELEASE).map_err(|error| format!("{OS_RELEASE}: {error}"))?;
    let owned = listed(&list)?;
    let packages: Vec<(&str, &[String])> = owned
        .iter()
        .filter_map(|each| match &each.owner {
            Owner::Package(package) => Some((package.as_str(), each.files.as_slice())),
            Owner::Tool(_) => None,
        })
        .collect();
    let tools: Vec<(&str, &[String])> = owned
        .iter()
        .filter_map(|each| match &each.owner {
            Owner::Tool(tool) => Some((tool.as_str(), each.files.as_slice())),
            Owner::Package(_) => None,
        })
        .collect();
    let queried = Command::new("dpkg-query")
        .args(["--show", "--showformat", SOURCE_FORMAT])
        .args(packages.iter().map(|(package, _)| package))
        .output()
        .map_err(|error| format!("dpkg-query: {error}"))?;
    if !queried.status.success() {
        return Err(format!(
            "dpkg-query: {}: {}",
            queried.status,
            String::from_utf8_lossy(&queried.stderr).trim()
        ));
    }
    let sources = sources_of(&String::from_utf8_lossy(&queried.stdout))?;
    let system = directory.join("system.txt");
    fs::write(&system, of_the_system(&named, &packages, &sources)?)
        .map_err(|error| format!("{}: {error}", system.display()))?;
    let texts = directory.join("system");
    if texts.exists() {
        fs::remove_dir_all(&texts).map_err(|error| format!("{}: {error}", texts.display()))?;
    }
    for (package, _) in &packages {
        let from = Path::new(DOCS).join(package).join("copyright");
        let to = texts.join(package);
        fs::create_dir_all(&to).map_err(|error| format!("{}: {error}", to.display()))?;
        fs::copy(&from, to.join("copyright")).map_err(|error| {
            format!(
                "{}: {error}: {FILES} names {package}, whose license file this system doesn't hold",
                from.display()
            )
        })?;
    }
    let appimage = directory.join("appimage.txt");
    fs::write(&appimage, of_the_tools(root, &tools)?)
        .map_err(|error| format!("{}: {error}", appimage.display()))
}

/// The owners of `list`, each with its files: of each line that holds more than white space and
/// doesn't start with `#`, what stands before its first `:`, without the spaces around it, as the owner, and the
/// words that follow it, which white space separates, as its files. An owner between `[` and `]`
/// is a tool, named by what stands between them, and any other a package. The files of the lines
/// that name the same owner are its files, in the order of the lines, and the owner stands where
/// its first line does.
///
/// # Errors
///
/// Fails, naming the line, on such a line that holds no `:`, whose owner, or a tool's name between
/// `[` and `]`, is empty or holds a space, a `/`, a `[` or a `]` but the tool's two, that names no
/// file, or that names a file whose path starts with `/`, or holds a part between two `/` that is
/// empty, `.` or `..`.
pub fn listed(list: &str) -> Result<Vec<Owned>, String> {
    let mut owned: Vec<Owned> = Vec::new();
    for line in list.lines() {
        if line.trim().is_empty() || line.starts_with('#') {
            continue;
        }
        let refused = |what: &str| format!("{FILES}: `{line}` {what}");
        let (named, files) = line
            .split_once(':')
            .ok_or_else(|| refused("names no owner before a `:`"))?;
        let named = named.trim();
        let name_holds_no_other =
            |name: &str| !name.is_empty() && !name.contains([' ', '/', '[', ']']);
        let owner = match named
            .strip_prefix('[')
            .and_then(|rest| rest.strip_suffix(']'))
        {
            Some(tool) if name_holds_no_other(tool) => Owner::Tool(tool.to_owned()),
            None if name_holds_no_other(named) => Owner::Package(named.to_owned()),
            _ => return Err(refused("names no owner before a `:`")),
        };
        let files: Vec<String> = files.split_whitespace().map(str::to_owned).collect();
        if files.is_empty() {
            return Err(refused("names no file after its `:`"));
        }
        if let Some(file) = files.iter().find(|file| {
            file.starts_with('/')
                || file
                    .split('/')
                    .any(|part| part.is_empty() || part == "." || part == "..")
        }) {
            return Err(refused(&format!(
                "names {file}, which is no path in the .AppImage from its root"
            )));
        }
        match owned.iter_mut().find(|each| each.owner == owner) {
            Some(each) => each.files.extend(files),
            None => owned.push(Owned { owner, files }),
        }
    }
    Ok(owned)
}

/// The source package and its version of each package that `printed`, what `dpkg-query` printed
/// in [`SOURCE_FORMAT`], names: of each line that isn't empty, its three words.
///
/// # Errors
///
/// Fails, naming the line, on a line that holds another number of words, and on a package that two
/// lines give two sources, such as where the system holds it for two architectures.
fn sources_of(printed: &str) -> Result<BTreeMap<String, (String, String)>, String> {
    let mut sources = BTreeMap::new();
    for line in printed.lines().filter(|line| !line.trim().is_empty()) {
        let words: Vec<&str> = line.split_whitespace().collect();
        let &[package, source, version] = words.as_slice() else {
            return Err(format!(
                "dpkg-query: `{line}` is no package, source package and version"
            ));
        };
        let given = (source.to_owned(), version.to_owned());
        if let Some(earlier) = sources.insert(package.to_owned(), given.clone())
            && earlier != given
        {
            return Err(format!(
                "dpkg-query: {package} has two source packages: {} {} and {source} {version}",
                earlier.0, earlier.1
            ));
        }
    }
    Ok(sources)
}

/// The text of `system.txt` for a build on the system that `os_release`, the text of
/// [`OS_RELEASE`], names, with `packages`, each with its files and its source package of
/// `sources`: the system by its `PRETTY_NAME`, and, where its `ID` is `ubuntu`, the address of
/// [`UBUNTU_SOURCES`]. It reads each line that is a name, `=` and a value, with the value's
/// quotes, double or single, taken off, and takes the first such line of a name.
///
/// # Errors
///
/// Fails where `os_release` holds no `PRETTY_NAME`, and, naming the package, where `sources` lacks
/// a package of `packages`.
fn of_the_system(
    os_release: &str,
    packages: &[(&str, &[String])],
    sources: &BTreeMap<String, (String, String)>,
) -> Result<String, String> {
    let value = |name: &str| {
        os_release.lines().find_map(|line| {
            let value = line.strip_prefix(name)?.strip_prefix('=')?;
            Some(value.trim_matches(['"', '\'']).to_owned())
        })
    };
    let system = value("PRETTY_NAME").ok_or(format!("{OS_RELEASE} names no PRETTY_NAME"))?;
    let archive = if value("ID").as_deref() == Some("ubuntu") {
        format!(",\nat {UBUNTU_SOURCES} followed by the name of the source package")
    } else {
        String::new()
    };
    let mut text = format!(
        "The files of the system that the .AppImage carries.\n\nThe .AppImage carries files of the system that it was built on, {system}, so that the app\nruns on other Linux systems too. Each line below names a package of that system, the source\npackage that it is built from, with its version, and the paths in the .AppImage of the\npackage's files, or of a file that the .AppImage's build made of them. The license file of each\npackage is in the folder system/ beside this file, in the folder named for the package. The\nsource of each file is had from that system's archive of packages{archive}, at the version that\nthe line gives.\n\n"
    );
    for (package, files) in packages {
        let (source, version) = sources
            .get(*package)
            .ok_or(format!("dpkg-query names no source package of {package}"))?;
        text.push_str(&format!(
            "{package}, of {source} {version}: {}\n",
            files.join(" ")
        ));
    }
    Ok(text)
}

/// The text of `appimage.txt` for `tools`, each with its files: a few lines that say what the
/// file holds, then the text of [`RUNTIME_LICENSE`] in [`LICENSES`] under `root`, and then, for
/// each tool, a line that names its files followed by the text of its own file there.
///
/// # Errors
///
/// Fails, naming the file, where [`LICENSES`] or a file of it can't be read, where it holds no
/// text of the runtime or of a tool of `tools`, and where it holds a file that is neither the
/// runtime's nor a tool's of `tools`, or whose name doesn't end with `.txt`.
fn of_the_tools(root: &Path, tools: &[(&str, &[String])]) -> Result<String, String> {
    let folder = root.join(LICENSES);
    let mut held = Vec::new();
    for entry in fs::read_dir(&folder).map_err(|error| format!("{}: {error}", folder.display()))? {
        let entry = entry.map_err(|error| format!("{}: {error}", folder.display()))?;
        let name = entry.file_name().to_string_lossy().into_owned();
        let Some(stem) = name.strip_suffix(".txt") else {
            return Err(format!(
                "{LICENSES} holds {name}, which is no text of a tool's"
            ));
        };
        if stem != RUNTIME_LICENSE && !tools.iter().any(|(tool, _)| *tool == stem) {
            return Err(format!(
                "{LICENSES} holds {name}, and {FILES} names no tool [{stem}]"
            ));
        }
        held.push(stem.to_owned());
    }
    let text_of = |name: &str| {
        if !held.iter().any(|stem| stem == name) {
            return Err(format!("{LICENSES} holds no {name}.txt"));
        }
        let path = folder.join(format!("{name}.txt"));
        fs::read_to_string(&path).map_err(|error| format!("{}: {error}", path.display()))
    };
    let mut text = String::from(
        "The license texts of the AppImage tools' parts that the .AppImage carries.\n\nThe .AppImage starts with the AppImage's runtime, the program that opens it, and carries files\nthat the tools which make it bring. Each part below starts with a line that names its files in\nthe .AppImage, and then gives one block or more. Each block starts with a line that holds a\nlicense between two runs of four equals signs, says what it is the license of, where its text\nwas read and where the source is had, and then gives the text.\n",
    );
    text.push_str(&format!(
        "\nFiles: the runtime, at the head of the .AppImage\n{}",
        text_of(RUNTIME_LICENSE)?
    ));
    for (tool, files) in tools {
        text.push_str(&format!("\nFiles: {}\n{}", files.join(" "), text_of(tool)?));
    }
    Ok(text)
}

/// Whether `lock`, the text of [`LOCK`], pins Tauri's command line, at [`CLI`] of its object
/// `packages`, at [`TOOLS_READ_FOR`].
///
/// # Errors
///
/// Fails where `lock` is no JSON, where it gives no `version` that is a text at [`CLI`], and,
/// naming both versions, where that version is another.
fn read_for_the_cli(lock: &str) -> Result<(), String> {
    let lock: serde_json::Value =
        serde_json::from_str(lock).map_err(|error| format!("{LOCK}: {error}"))?;
    let version = lock["packages"][CLI]["version"]
        .as_str()
        .ok_or(format!("{LOCK} gives no version of {CLI}"))?;
    if version == TOOLS_READ_FOR {
        Ok(())
    } else {
        Err(format!(
            "the license texts of {LICENSES} were read for the AppImage tools that the bundler of Tauri's command line {TOOLS_READ_FOR} fetches, and {LOCK} holds @tauri-apps/cli {version}: read the texts of the tools that its bundler fetches, and change them and `TOOLS_READ_FOR` in xtask/src/notices/appimage.rs to it"
        ))
    }
}

#[cfg(test)]
mod tests;
