//! What a run of CI on `main` does about a release (OPS-03) before and after the builds of the
//! systems' installers, which [`super::build::build`] makes: it decides whether the run releases
//! the app's version, and publishes the release's files under a tag that it makes.
//!
//! `docs/operations/releases.md` says how a release is asked for, and which secrets the run reads.

use std::env;
use std::ffi::OsString;
use std::fs;
use std::io::Write;
use std::path::Path;
use std::process::Command;

use serde_json::{Value, json};

use super::{MAIN, MANIFEST, SETTINGS, Version, asks_for, notes, signature};
use crate::builds::{json_of, read};

mod key;

use key::{misfit, unread_key};

/// The directory, from the root, that holds a release's files before they are published.
pub const FILES: &str = "target/release-files";

/// The systems and chips that a release holds a package for (ADR-0008), each by the name that an
/// installed app asks for its package by.
const PLATFORMS: [&str; 4] = [
    "darwin-aarch64",
    "darwin-x86_64",
    "linux-x86_64",
    "windows-x86_64",
];

/// The secret that holds the private half of the key of the updates.
const PRIVATE_KEY: &str = crate::key::KEY_SECRET;

/// The secret that holds the password of the private half.
const PASSWORD: &str = crate::key::PASSWORD_SECRET;

/// The version of the app, as the text of [`MANIFEST`] holds it ([`super::manifest_version`]).
///
/// # Errors
///
/// Fails where [`MANIFEST`] can't be read as text, and where [`super::manifest_version`] reads no
/// version in it.
pub fn version(root: &Path) -> Result<String, String> {
    let manifest = read(&root.join(MANIFEST))?;
    super::manifest_version(&manifest)
        .map(str::to_owned)
        .ok_or(format!("{MANIFEST} names no version"))
}

/// What `name` holds in the environment, where it holds anything but white space ([`held`]).
///
/// # Errors
///
/// Fails, naming `name`, where what it holds is no Unicode.
pub fn secret(name: &str) -> Result<Option<String>, String> {
    held(name, env::var_os(name))
}

/// `value`, what `name` holds in the environment, where it holds anything but white space.
///
/// # Errors
///
/// Fails, naming `name`, where `value` is no Unicode.
fn held(name: &str, value: Option<OsString>) -> Result<Option<String>, String> {
    let Some(value) = value else {
        return Ok(None);
    };
    let value = value.into_string().map_err(|_| {
        format!("{name} holds a value that is no Unicode, which the task can't read")
    })?;
    Ok(Some(value).filter(|value| !value.trim().is_empty()))
}

/// What a run does about a release.
#[derive(Debug, PartialEq, Eq)]
pub enum Decision {
    /// It releases nothing, for the reason given.
    Nothing(String),
    /// It releases this version.
    Release(Version),
}

/// What a run of CI knows when it decides about a release.
#[derive(Debug)]
pub struct Run<'a> {
    /// The ref that the run is of, such as `refs/heads/main`.
    pub git_ref: &'a str,
    /// The version that the manifest holds, where it holds one.
    pub version: Option<&'a str>,
    /// The versions of the release tags.
    pub releases: &'a [Version],
    /// The subjects of the commits since the latest release, or of every commit before the first.
    pub subjects: &'a [String],
    /// The text of `CHANGELOG.md`.
    pub changelog: &'a str,
    /// Whether the settings hold a public half of the key of the updates.
    pub key: bool,
    /// Where the settings' public half is no key that an installed app reads, why
    /// ([`signature::public_half`]).
    pub unread_key: Option<&'a str>,
    /// Whether the run's environment holds the private half.
    pub private_key: bool,
    /// Where the private half of the run's environment, opened with its password, doesn't fit the
    /// settings' public half, why ([`crate::key::fits`]).
    pub misfit: Option<&'a str>,
}

/// Decides whether `run` releases the manifest's version. It releases nothing where the run is
/// of another ref than `main`'s, where the manifest holds no version that a release can have,
/// where no commit of `run.subjects` asks for that version ([`asks_for`]), and where one does
/// and the latest release has that version.
///
/// # Errors
///
/// Fails, with what to do, where a commit of `run.subjects` asks for the version and it can't be
/// released: it comes before the latest release, whether a release has it or not, it is a final
/// release whose section the changelog lacks, or whose section lacks its upgrade notes
/// ([`notes::lacks`]), a half of the key of the updates is missing, the settings' public half is
/// no key that an installed app reads (`run.unread_key`), or the private half, with its password,
/// doesn't fit the public half (`run.misfit`).
pub fn decision(run: &Run) -> Result<Decision, String> {
    let nothing = |why: String| Ok(Decision::Nothing(why));
    if run.git_ref != format!("refs/heads/{MAIN}") {
        return nothing(format!(
            "A release comes from {MAIN}, and this run is of {}.",
            run.git_ref
        ));
    }
    let Some(version) = run.version.and_then(|text| text.parse::<Version>().ok()) else {
        return nothing(format!(
            "{MANIFEST} holds no version that a release can have, so no commit asks for one."
        ));
    };
    if !run
        .subjects
        .iter()
        .any(|subject| asks_for(subject, version))
    {
        return nothing(format!(
            "No commit since the latest release asks for the release of {version}. To release this commit, run `just release`."
        ));
    }
    if let Some(latest) = run
        .releases
        .iter()
        .max()
        .filter(|latest| version < **latest)
    {
        return Err(format!(
            "{MANIFEST} holds {version}, so this commit isn't released: {version} comes before the latest release, {latest}. {}",
            super::choices(*latest)
        ));
    }
    if run.releases.contains(&version) {
        return nothing(format!(
            "{version} is released already, as v{version}, the latest release. To release this commit, run `just release` with a new version."
        ));
    }
    if let Some(lack) = notes::lacks(run.changelog, version) {
        return Err(format!(
            "{lack} So this commit isn't released. Write it as docs/operations/releases.md says, and push it: its run releases {version}."
        ));
    }
    if !run.key {
        return Err(format!(
            "{SETTINGS} holds no public half of the key that signs the updates, so {version} isn't released. Make the key with `just update-key`, as docs/operations/updates.md says, and push the settings: their run releases {version}."
        ));
    }
    if let Some(why) = run.unread_key {
        return Err(format!(
            "The public half of the key in {SETTINGS} is not one that an installed app reads: {why}. So {version} isn't released. Take back with git the change of plugins.updater.pubkey since the commit that put the public half there, as docs/operations/releases.md says, and push the settings: their run releases {version}."
        ));
    }
    if !run.private_key {
        return Err(format!(
            "The repository's secrets hold no {PRIVATE_KEY}, so {version} isn't released. Put the private half of the key there, as docs/operations/updates.md says, and run this run's failed jobs again."
        ));
    }
    if let Some(why) = run.misfit {
        return Err(format!(
            "The repository's secrets {PRIVATE_KEY} and {PASSWORD} don't fit the public half in {SETTINGS}: {why}. So {version} isn't released. Set the two again from the key's file and its password, as docs/operations/updates.md says, and run this run's failed jobs again."
        ));
    }
    Ok(Decision::Release(version))
}

/// Decides whether this run of CI releases the manifest's version ([`decision`]), says what it
/// decided, and, where the environment names a file as `GITHUB_OUTPUT`, adds the line
/// `version=` and the version to it, or `version=` alone where the run releases nothing, for
/// the jobs after this one to read ([`add_output`]).
///
/// # Errors
///
/// Fails where [`decision`] does, where the environment holds no `GITHUB_REF`, where what it
/// holds as `GITHUB_REF`, [`PRIVATE_KEY`] or `GITHUB_OUTPUT` is no Unicode ([`secret`]), or as
/// [`PASSWORD`] ([`password`]), where
/// the settings are no JSON ([`super::holds_key`]), and where git or a file fails, as where
/// [`add_output`] does.
pub fn ready(root: &Path, _arguments: &[String]) -> Result<(), String> {
    let git_ref = secret("GITHUB_REF")?.ok_or("GITHUB_REF names no ref: a run of CI sets it")?;
    let (releases, subjects) = super::released(root)?;
    let manifest = read(&root.join(MANIFEST))?;
    let settings = read(&root.join(SETTINGS))?;
    let private_key = secret(PRIVATE_KEY)?;
    let unread_key = unread_key(&settings)?;
    let misfit = misfit(private_key.as_deref(), &password()?, &settings)?;
    let decided = decision(&Run {
        git_ref: &git_ref,
        version: super::manifest_version(&manifest),
        releases: &releases,
        subjects: &subjects,
        changelog: &read(&root.join(notes::CHANGELOG))?,
        key: super::holds_key(&settings)?,
        unread_key: unread_key.as_deref(),
        private_key: private_key.is_some(),
        misfit: misfit.as_deref(),
    })?;
    let (said, version) = match decided {
        Decision::Nothing(why) => (format!("{why} This run releases nothing."), String::new()),
        Decision::Release(version) => {
            (format!("This run releases {version}."), version.to_string())
        }
    };
    crate::output::print(&[said]);
    if let Some(output) = secret("GITHUB_OUTPUT")? {
        add_output(Path::new(&output), &version)?;
    }
    Ok(())
}

/// What the environment holds as [`PASSWORD`] ([`password_of`]).
///
/// # Errors
///
/// Fails where it is no Unicode.
fn password() -> Result<String, String> {
    password_of(env::var_os(PASSWORD))
}

/// `value`, what [`PASSWORD`] holds in the environment, as it holds it, or an empty password
/// where it holds none, as OPS-03 opens the private half with.
///
/// # Errors
///
/// Fails, naming [`PASSWORD`], where `value` is no Unicode.
fn password_of(value: Option<OsString>) -> Result<String, String> {
    value
        .map(OsString::into_string)
        .transpose()
        .map_err(|_| {
            format!("{PASSWORD} holds a value that is no Unicode, which the task can't read")
        })
        .map(Option::unwrap_or_default)
}

/// Adds the line `version=` and `version` at the end of the file `output`, which it makes where
/// it is not there.
///
/// # Errors
///
/// Fails, naming `output` and why, where the file can't be opened to add to, or written.
fn add_output(output: &Path, version: &str) -> Result<(), String> {
    let failed = |error: std::io::Error| format!("{}: {error}", output.display());
    fs::OpenOptions::new()
        .append(true)
        .create(true)
        .open(output)
        .map_err(failed)?
        .write_all(format!("version={version}\n").as_bytes())
        .map_err(failed)
}

/// A package that one system's build made, as the build's file `<platform>.json` names it.
#[derive(Debug)]
struct Package {
    /// The system and its chip, such as `linux-x86_64`.
    platform: String,
    /// The name of the package's file in the release.
    file: String,
    /// The package's signature, as a release's file names it.
    signature: String,
}

/// The packages that the files `<platform>.json` of `files` name, sorted by their platform.
///
/// # Errors
///
/// Fails, naming the directory or the file, where `files` or an entry of it can't be read, where
/// a file whose name ends with `.json` can't be read or is no JSON, and where it holds no text as
/// its `platform`, `package` or `signature`.
fn packages(files: &Path) -> Result<Vec<Package>, String> {
    let mut found = Vec::new();
    for entry in fs::read_dir(files).map_err(|error| format!("{}: {error}", files.display()))? {
        let path = entry.map_err(|error| error.to_string())?.path();
        if path.extension().is_none_or(|extension| extension != "json") {
            continue;
        }
        let named = json_of(&path)?;
        let text = |name: &str| {
            named[name]
                .as_str()
                .map(str::to_owned)
                .ok_or_else(|| format!("{}: no `{name}`", path.display()))
        };
        found.push(Package {
            platform: text("platform")?,
            file: text("package")?,
            signature: text("signature")?,
        });
    }
    found.sort_by(|one, other| one.platform.cmp(&other.platform));
    Ok(found)
}

/// Fails unless `packages` are one for each of [`PLATFORMS`] and no other, and each one's file
/// in `files` carries the signature, for `version`, of the key whose public half is `public`
/// ([`signature::verify`]).
fn check(packages: &[Package], files: &Path, public: &str, version: &str) -> Result<(), String> {
    let platforms: Vec<&str> = packages
        .iter()
        .map(|package| package.platform.as_str())
        .collect();
    if platforms != PLATFORMS {
        return Err(format!(
            "the builds made a package for {}, and a release holds one for each of {}",
            if platforms.is_empty() {
                "no system".to_owned()
            } else {
                platforms.join(", ")
            },
            PLATFORMS.join(", ")
        ));
    }
    for package in packages {
        let file = files.join(&package.file);
        let bytes = fs::read(&file).map_err(|error| format!("{}: {error}", file.display()))?;
        signature::verify(&bytes, &package.signature, public, version).map_err(|failed| {
            format!(
                "{}: {failed}. An installed app would refuse this package, so nothing is published: the private half in the repository's secrets and the public half in {SETTINGS} are of one key pair, as docs/operations/updates.md says",
                package.file
            )
        })?;
    }
    Ok(())
}

/// The file that names the newest version: `version`, and for each of `packages` the address of
/// its file in the release `tag` of `repository`, with its signature.
fn newest(packages: &[Package], version: &str, repository: &str, tag: &str) -> Value {
    let mut platforms = serde_json::Map::new();
    for package in packages {
        let address = format!(
            "https://github.com/{repository}/releases/download/{tag}/{}",
            package.file
        );
        platforms.insert(
            package.platform.clone(),
            json!({ "url": address, "signature": package.signature }),
        );
    }
    json!({ "version": version, "platforms": platforms })
}

/// Publishes the release of the app's version, with the files of `target/release-files/` that
/// the builds of the systems made. It first checks that the builds made a package for each
/// system, and that each carries the signature that an installed app asks for ([`check`]). It
/// then writes `latest.json` and the two lists of what the release is built from, and makes the
/// release on GitHub, as the repository's latest, under the tag `v` and the version, which it
/// makes for the commit that `GITHUB_SHA` names.
///
/// # Errors
///
/// Fails, with what failed, where the manifest names no version ([`version`]), where the
/// environment holds no `GITHUB_REPOSITORY` or no `GITHUB_SHA`, or what it holds as either is no
/// Unicode ([`secret`]), where a file `<platform>.json` is no JSON or holds no text as its
/// `platform`, `package` or `signature`, where the settings are no JSON, where [`check`] does,
/// where a file or a directory can't be read, moved, removed or written, and where a program
/// that it runs can't run or fails.
pub fn publish(root: &Path, _arguments: &[String]) -> Result<(), String> {
    let version = version(root)?;
    let tag = format!("v{version}");
    let repository = secret("GITHUB_REPOSITORY")?.ok_or("GITHUB_REPOSITORY names no repository")?;
    let commit = secret("GITHUB_SHA")?.ok_or("GITHUB_SHA names no commit")?;
    let files = root.join(FILES);
    let packages = packages(&files)?;
    let settings = json_of(&root.join(SETTINGS))?;
    let public = settings["plugins"]["updater"]["pubkey"]
        .as_str()
        .unwrap_or_default();
    check(&packages, &files, public, &version)?;
    for entry in fs::read_dir(&files).map_err(|error| error.to_string())? {
        let path = entry.map_err(|error| error.to_string())?.path();
        if path
            .extension()
            .is_some_and(|extension| extension == "json")
        {
            fs::remove_file(&path).map_err(|error| error.to_string())?;
        }
    }
    let newest = newest(&packages, &version, &repository, &tag);
    fs::write(files.join("latest.json"), newest.to_string()).map_err(|error| error.to_string())?;
    built_from(root, &files)?;

    let mut release = Command::new("gh");
    let notes = format!("What this release changes is in CHANGELOG.md, at the tag {tag}.");
    release.args([
        "release", "create", &tag, "--target", &commit, "--latest", "--title", &tag, "--notes",
        &notes,
    ]);
    for entry in fs::read_dir(&files).map_err(|error| error.to_string())? {
        release.arg(entry.map_err(|error| error.to_string())?.path());
    }
    let status = release
        .current_dir(root)
        .status()
        .map_err(|error| format!("gh: {error}"))?;
    if status.success() {
        crate::output::print(&[format!("Released {version}, as {tag}.")]);
        Ok(())
    } else {
        Err(format!("gh release create failed: {status}"))
    }
}

/// Writes the lists of what the release is built from into `files`, in the CycloneDX format:
/// `shell.cdx.json` for the crates, and `window.cdx.json` for the packages.
fn built_from(root: &Path, files: &Path) -> Result<(), String> {
    let run = |command: &mut Command| -> Result<Vec<u8>, String> {
        let output = command
            .current_dir(root)
            .output()
            .map_err(|error| format!("{command:?}: {error}"))?;
        if output.status.success() {
            Ok(output.stdout)
        } else {
            Err(format!("{command:?} failed: {}", output.status))
        }
    };
    run(Command::new("cargo").args([
        "cyclonedx",
        "--format",
        "json",
        "--manifest-path",
        "src-tauri/Cargo.toml",
    ]))?;
    let shell = root.join("src-tauri").join("client.cdx.json");
    fs::rename(&shell, files.join("shell.cdx.json"))
        .map_err(|error| format!("{}: {error}", shell.display()))?;
    // The tool writes a list for each crate of the workspace, and the app is built from one.
    for file in crate::walk::files(root).map_err(|failure| failure.to_string())? {
        if file.ends_with(".cdx.json") {
            fs::remove_file(root.join(&file)).map_err(|error| format!("{file}: {error}"))?;
        }
    }
    let window =
        run(Command::new("npm").args(["sbom", "--omit", "dev", "--sbom-format", "cyclonedx"]))?;
    fs::write(files.join("window.cdx.json"), window).map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests;
