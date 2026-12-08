//! Builds this system's installer for `just build` (OPS-01), and what the check of an installed
//! app's update needs (ADR-0004): an older and a newer version of the app as this system's
//! installer, signed with a key that is made here, which signs no release (ADR-0009). On Linux,
//! each build of an installer ends as [`appimage`] says.

pub mod appimage;

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde_json::{Value, json};

use crate::key::KEY_SECRET;
use crate::release::secret;
use crate::release::version;

/// The settings of the installer's build, from the root.
pub const BUNDLE: &str = "src-tauri/tauri.bundle.conf.json";

/// The settings that leave the updater's signature out of a build, and on macOS the archive of the
/// app that the updater installs there.
const NO_UPDATER_FILES: &str = r#"{"bundle":{"createUpdaterArtifacts":false}}"#;

/// Builds this system's installer, with the installer's settings, and ends it as [`finish`]
/// says. Where the environment holds no private key of the updates, which nobody but the key's
/// holder has (ADR-0009), it says so, and builds the installer as OPS-01 says.
///
/// # Errors
///
/// Fails, with how Tauri's command line ended, where the build fails, where what the environment
/// holds as the private key is no Unicode ([`secret`]), where the manifest names no version or
/// the settings no `productName`, where the build made no installer ([`bundle_files`]), and
/// where [`finish`] fails.
pub fn build(root: &Path, _arguments: &[String]) -> Result<(), String> {
    let key = secret(KEY_SECRET)?.is_some();
    if !key {
        crate::output::print(&[format!(
            "the environment holds no {KEY_SECRET}: the installer is built with no signature of the updater's, and on macOS with no archive of the app for the updater"
        )]);
    }
    tauri(root, &build_arguments(key), &[], &[])?;
    let version = version(root)?;
    let settings = json_of(&root.join("src-tauri").join("tauri.conf.json"))?;
    let product = settings["productName"]
        .as_str()
        .ok_or("src-tauri/tauri.conf.json names no productName")?;
    let bundles = root.join("target").join("release").join("bundle");
    let (installer, _) = bundle_files(&bundles, product, &version)?;
    finish(root, &installer, &version, &[])
}

/// Ends a build of this system's `installer` of `version`: on Linux, where it is the
/// `.AppImage`, as [`appimage::trim`] says, with `env`, and on another system with nothing.
///
/// # Errors
///
/// Fails where [`appimage::trim`] fails.
pub fn finish(
    root: &Path,
    installer: &Path,
    version: &str,
    env: &[(&str, Option<&std::ffi::OsStr>)],
) -> Result<(), String> {
    if cfg!(target_os = "linux") {
        appimage::trim(root, installer, version, env)
    } else {
        Ok(())
    }
}

/// What `build` gives Tauri's command line, where the environment holds a private key of the
/// updates and where it holds none.
fn build_arguments(key: bool) -> Vec<&'static str> {
    let mut arguments = vec!["build", "--config", BUNDLE];
    if !key {
        arguments.extend(["--config", NO_UPDATER_FILES]);
    }
    arguments.extend(LOCKED);
    arguments
}

/// What follows the options of Tauri's command line for its build, which hands it to Cargo: the
/// build fails where the lock file would change (CODE-01).
pub const LOCKED: [&str; 2] = ["--", "--locked"];

/// The versions of the two builds. No release has either.
const OLDER: &str = "0.0.1-rc.1";
const NEWER: &str = "0.0.1-rc.2";

/// What follows the product's name in the name of the check's builds, so that the systems keep
/// them apart from an app that a person installed.
const NAME_ENDS: &str = " Update Check";

/// Makes a key, builds the two versions with the tests' settings and the key's public half, each
/// ended as [`finish`] says, with the key, and writes `target/update-check/builds.json`, which
/// names the older version's installer and the newer version's package and signature.
///
/// # Errors
///
/// Fails, with what failed, where a build fails or doesn't make a file that is expected of it,
/// and where [`finish`] fails.
pub fn build_for_update_check(root: &Path, _arguments: &[String]) -> Result<(), String> {
    let directory = root.join("target").join("update-check");
    fs::create_dir_all(&directory).map_err(|error| format!("{}: {error}", directory.display()))?;
    let key = directory.join("key");
    tauri(
        root,
        &["signer", "generate", "--ci", "--force", "--write-keys"],
        &[&key],
        &[],
    )?;
    let public = read(&directory.join("key.pub"))?;
    let private = read(&key)?;
    // The build takes the key's path or its text in this variable, and the signer that signs the
    // `.AppImage` again (`finish`) takes its text alone: given a path, it fails to decode it.
    let signing = [
        ("TAURI_SIGNING_PRIVATE_KEY", Some(private.trim().as_ref())),
        ("TAURI_SIGNING_PRIVATE_KEY_PASSWORD", Some("".as_ref())),
    ];

    let settings = json_of(&root.join("src-tauri").join("tauri.conf.json"))?;
    let mut tests = json_of(&root.join("tests").join("app").join("tauri.conf.json"))?;
    let product = settings["productName"]
        .as_str()
        .ok_or("src-tauri/tauri.conf.json names no productName")?;
    let name = format!("{product}{NAME_ENDS}");
    tests["productName"] = json!(name);
    tests["plugins"]["updater"]["pubkey"] = json!(public.trim());

    let mut built = json!({ "name": name, "older_version": OLDER, "newer_version": NEWER });
    for (which, version) in [("older", OLDER), ("newer", NEWER)] {
        tests["version"] = json!(version);
        let overlay = directory.join(format!("{which}.json"));
        fs::write(&overlay, tests.to_string())
            .map_err(|error| format!("{}: {error}", overlay.display()))?;
        let bundle = root.join(BUNDLE);
        tauri(
            root,
            &["build", "--config"],
            &[
                &overlay,
                Path::new("--config"),
                &bundle,
                Path::new(LOCKED[0]),
                Path::new(LOCKED[1]),
            ],
            &signing,
        )?;
        let bundles = root.join("target").join("release").join("bundle");
        let (installer, package) = bundle_files(&bundles, &name, version)?;
        finish(root, &installer, version, &signing)?;
        let kept = directory.join(which);
        fs::create_dir_all(&kept).map_err(|error| format!("{}: {error}", kept.display()))?;
        if which == "older" {
            built["older_installer"] = json!(keep(&installer, &kept, &directory)?);
        } else {
            let signature = PathBuf::from(format!("{}.sig", package.display()));
            built["newer_package"] = json!(keep(&package, &kept, &directory)?);
            built["newer_signature"] = json!(keep(&signature, &kept, &directory)?);
        }
    }
    let list = directory.join("builds.json");
    fs::write(&list, built.to_string()).map_err(|error| format!("{}: {error}", list.display()))
}

/// The installer and the updater's package of the build of `version` of the app named `name`,
/// among the bundles that a build of this system made in `bundles`: on Windows the setup
/// program, which is the package too; on macOS the disk image, and the archive
/// `macos/<name>.app.tar.gz` as the package; on Linux the `.AppImage`, which is the package too.
/// The installer's file name starts with `name`, `_`, `version` and `_`. The archive of macOS is
/// named whether or not it is there.
///
/// # Errors
///
/// Fails, naming the directory, where the directory of the installer can't be read, or holds no
/// file of the installer's name, or more than one.
pub fn bundle_files(
    bundles: &Path,
    name: &str,
    version: &str,
) -> Result<(PathBuf, PathBuf), String> {
    if cfg!(windows) {
        let setup = only_file(
            &bundles.join("nsis"),
            &format!("{name}_{version}_"),
            "-setup.exe",
        )?;
        Ok((setup.clone(), setup))
    } else if cfg!(target_os = "macos") {
        let image = only_file(&bundles.join("dmg"), &format!("{name}_{version}_"), ".dmg")?;
        Ok((
            image,
            bundles.join("macos").join(format!("{name}.app.tar.gz")),
        ))
    } else {
        let image = only_file(
            &bundles.join("appimage"),
            &format!("{name}_{version}_"),
            ".AppImage",
        )?;
        Ok((image.clone(), image))
    }
}

/// The one file of `directory` whose name starts with `starts` and ends with `ends`.
fn only_file(directory: &Path, starts: &str, ends: &str) -> Result<PathBuf, String> {
    let entries =
        fs::read_dir(directory).map_err(|error| format!("{}: {error}", directory.display()))?;
    let mut found = Vec::new();
    for entry in entries {
        let entry = entry.map_err(|error| format!("{}: {error}", directory.display()))?;
        let file = entry.file_name().to_string_lossy().into_owned();
        if file.starts_with(starts) && file.ends_with(ends) {
            found.push(entry.path());
        }
    }
    match found.as_slice() {
        [one] => Ok(one.clone()),
        _ => Err(format!(
            "{} holds {} files named {starts}*{ends}, and one is expected",
            directory.display(),
            found.len()
        )),
    }
}

/// Copies `file` into `kept`, and gives the copy's path from `directory`.
fn keep(file: &Path, kept: &Path, directory: &Path) -> Result<String, String> {
    let name = file
        .file_name()
        .ok_or_else(|| format!("{} has no name", file.display()))?;
    let copy = kept.join(name);
    fs::copy(file, &copy)
        .map_err(|error| format!("{} to {}: {error}", file.display(), copy.display()))?;
    let from_directory = copy
        .strip_prefix(directory)
        .map_err(|error| error.to_string())?;
    Ok(from_directory.to_string_lossy().replace('\\', "/"))
}

/// The libraries that the build of an `.AppImage` leaves out, as the value of
/// `LINUXDEPLOY_EXCLUDED_LIBRARIES`: patterns of their files' names, which `;` separates.
/// linuxdeploy, which Tauri's bundler runs to gather the system's libraries into the `.AppImage`,
/// copies no library whose file's name a pattern matches (CODE-11). The patterns name `libtiff`
/// and `libjbig`, which only the system's loader of TIFF pictures needs, the second of them under
/// the GPL alone, and `libdbus`, whose library is under `GPL-2+ or AFL-2.1`, and which the app
/// takes from the person's system.
pub const LEFT_OUT_OF_THE_APPIMAGE: &str = "libtiff.so*;libjbig.so*;libdbus-1.so*";

/// Runs the Tauri command line of the window's packages, `node_modules/@tauri-apps/cli` under
/// `root`, with node, in `root`, to its end: with `arguments`, then `paths`, with
/// `LINUXDEPLOY_EXCLUDED_LIBRARIES` set to [`LEFT_OUT_OF_THE_APPIMAGE`], and with each name of
/// `env` set to its value, or taken out where it has none, in the environment that it takes from
/// this process.
///
/// # Errors
///
/// Fails where node can't be started, and, with `arguments` and how the command line ended,
/// where it ends with a failure.
pub fn tauri(
    root: &Path,
    arguments: &[&str],
    paths: &[&Path],
    env: &[(&str, Option<&std::ffi::OsStr>)],
) -> Result<(), String> {
    let cli = root
        .join("node_modules")
        .join("@tauri-apps")
        .join("cli")
        .join("tauri.js");
    let mut command = Command::new("node");
    command
        .arg(cli)
        .args(arguments)
        .args(paths)
        .current_dir(root)
        .env("LINUXDEPLOY_EXCLUDED_LIBRARIES", LEFT_OUT_OF_THE_APPIMAGE);
    for (name, value) in env {
        match value {
            Some(value) => command.env(name, value),
            None => command.env_remove(name),
        };
    }
    let status = command.status().map_err(|error| format!("node: {error}"))?;
    if status.success() {
        Ok(())
    } else {
        Err(format!("tauri {} failed: {status}", arguments.join(" ")))
    }
}

/// The text of the file at `path`.
///
/// # Errors
///
/// Fails, naming the file, where it can't be read.
pub fn read(path: &Path) -> Result<String, String> {
    fs::read_to_string(path).map_err(|error| format!("{}: {error}", path.display()))
}

/// The JSON that the file at `path` holds.
///
/// # Errors
///
/// Fails, naming the file, where it can't be read or is no JSON.
pub fn json_of(path: &Path) -> Result<Value, String> {
    serde_json::from_str(&read(path)?).map_err(|error| format!("{}: {error}", path.display()))
}

#[cfg(test)]
mod tests;
