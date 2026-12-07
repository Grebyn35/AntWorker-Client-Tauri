//! What the release job runs (ADR-0009): the check that a release can be made, the build of one
//! system's installer with its signatures, and the publishing of the release's files.
//!
//! `docs/operations/releases.md` says how a release is asked for, and which secrets the job reads.

use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde_json::{Value, json};

use crate::builds::{bundle_files, json_of, read, tauri};

/// The directory, from the root, that holds a release's files before they are published.
const FILES: &str = "target/release-files";

/// The version of the app: the `version` of `src-tauri/Cargo.toml`'s `[package]`.
fn version(root: &Path) -> Result<String, String> {
    let manifest = read(&root.join("src-tauri").join("Cargo.toml"))?;
    let package = manifest
        .split("[package]")
        .nth(1)
        .ok_or("src-tauri/Cargo.toml has no [package]")?;
    let line = package
        .lines()
        .take_while(|line| !line.starts_with('['))
        .find_map(|line| line.strip_prefix("version = \""))
        .ok_or("src-tauri/Cargo.toml names no version")?;
    Ok(line.trim_end_matches('"').to_owned())
}

/// The tag that the release job runs for: what `GITHUB_REF_NAME` holds.
fn tag() -> Result<String, String> {
    env::var("GITHUB_REF_NAME")
        .map_err(|_| "GITHUB_REF_NAME names no tag: the release job sets it".to_owned())
}

/// What `name` holds in the environment, where it holds anything.
fn secret(name: &str) -> Option<String> {
    env::var(name).ok().filter(|value| !value.trim().is_empty())
}

/// Fails where a release can't be made: the tag is not `v` and the app's version, the settings
/// hold no public key for the updates, or the environment holds no private key to sign them.
///
/// # Errors
///
/// Fails with the first of those that holds.
pub fn ready(root: &Path) -> Result<(), String> {
    let (tag, version) = (tag()?, version(root)?);
    if tag != format!("v{version}") {
        return Err(format!(
            "the tag {tag} is not v{version}, the version of src-tauri/Cargo.toml"
        ));
    }
    let settings = json_of(&root.join("src-tauri").join("tauri.conf.json"))?;
    if settings["plugins"]["updater"]["pubkey"]
        .as_str()
        .is_none_or(|key| key.trim().is_empty())
    {
        return Err(
            "src-tauri/tauri.conf.json holds no public key for the updates (ADR-0009)".into(),
        );
    }
    if secret("TAURI_SIGNING_PRIVATE_KEY").is_none() {
        return Err(
            "the secrets hold no TAURI_SIGNING_PRIVATE_KEY to sign the updates with (ADR-0009)"
                .into(),
        );
    }
    Ok(())
}

/// The name by which a release's file names this system and its chip.
fn platform() -> String {
    let system = if cfg!(windows) {
        "windows"
    } else if cfg!(target_os = "macos") {
        "darwin"
    } else {
        "linux"
    };
    format!("{system}-{}", env::consts::ARCH)
}

/// The settings that sign this system's installer with a certificate, where the environment
/// holds one, and otherwise none, after saying so (ADR-0008).
fn certificate(root: &Path) -> Result<Option<Value>, String> {
    if cfg!(windows) {
        let Some(certificate) = secret("WINDOWS_CERTIFICATE") else {
            crate::output::print(&["the secrets hold no certificate for Windows: the setup program carries no signature".into()]);
            return Ok(None);
        };
        let password = secret("WINDOWS_CERTIFICATE_PASSWORD").unwrap_or_default();
        let directory = root.join("target").join("certificate");
        fs::create_dir_all(&directory).map_err(|error| error.to_string())?;
        let encoded = directory.join("certificate.txt");
        let file = directory.join("certificate.pfx");
        fs::write(&encoded, certificate).map_err(|error| error.to_string())?;
        let script = format!(
            "certutil -decode '{}' '{}' | Out-Null; (Import-PfxCertificate -FilePath '{}' -CertStoreLocation Cert:\\CurrentUser\\My -Password (ConvertTo-SecureString -String $env:CERTIFICATE_PASSWORD -Force -AsPlainText)).Thumbprint",
            encoded.display(),
            file.display(),
            file.display()
        );
        let imported = Command::new("powershell")
            .args(["-NoProfile", "-Command", &script])
            .env("CERTIFICATE_PASSWORD", password)
            .output()
            .map_err(|error| format!("powershell: {error}"))?;
        fs::remove_dir_all(&directory).map_err(|error| error.to_string())?;
        let thumbprint = String::from_utf8_lossy(&imported.stdout).trim().to_owned();
        if !imported.status.success() || thumbprint.is_empty() {
            return Err("the certificate for Windows could not be imported".into());
        }
        let timestamps = secret("WINDOWS_TIMESTAMP_URL")
            .ok_or("WINDOWS_TIMESTAMP_URL names no time server for the signature")?;
        return Ok(Some(json!({ "bundle": { "windows": {
            "certificateThumbprint": thumbprint,
            "digestAlgorithm": "sha256",
            "timestampUrl": timestamps,
        } } })));
    }
    if cfg!(target_os = "macos") {
        // Tauri imports the certificate that `APPLE_CERTIFICATE` holds by itself.
        let (Some(_certificate), Some(identity)) = (
            secret("APPLE_CERTIFICATE"),
            secret("APPLE_SIGNING_IDENTITY"),
        ) else {
            crate::output::print(&["the secrets hold no certificate for macOS: the app is signed ad hoc, with a signature that names nobody".into()]);
            return Ok(None);
        };
        return Ok(Some(
            json!({ "bundle": { "macOS": { "signingIdentity": identity } } }),
        ));
    }
    Ok(None)
}

/// Builds this system's installer, signs its updater's package with the key of the environment,
/// and its installer with a certificate where the environment holds one, and puts the release's
/// files of this system into `target/release-files/`: the installer, the package where it is
/// another file, the package's signature, and a file that names the package for the release's
/// list of the newest version.
///
/// # Errors
///
/// Fails, with what failed, where the notices can't be written, the build fails, or a file that
/// the build is expected to make is not there.
pub fn build(root: &Path) -> Result<(), String> {
    crate::notices::write(root)?;
    let version = version(root)?;
    let settings = json_of(&root.join("src-tauri").join("tauri.conf.json"))?;
    let product = settings["productName"]
        .as_str()
        .ok_or("src-tauri/tauri.conf.json names no productName")?;
    let bundle = root.join("src-tauri").join("tauri.bundle.conf.json");
    let mut paths: Vec<PathBuf> = vec![bundle];
    if let Some(signing) = certificate(root)? {
        let overlay = root.join("target").join("certificate.conf.json");
        fs::write(&overlay, signing.to_string()).map_err(|error| error.to_string())?;
        paths.extend([PathBuf::from("--config"), overlay]);
    }
    let paths: Vec<&Path> = paths.iter().map(PathBuf::as_path).collect();
    tauri(root, &["build", "--config"], &paths, &[])?;

    let (installer, package) = bundle_files(
        &root.join("target").join("release").join("bundle"),
        product,
        &version,
    )?;
    let files = root.join(FILES);
    fs::create_dir_all(&files).map_err(|error| error.to_string())?;
    let platform = platform();
    let stem = format!("{}_{version}_{platform}", product.replace(' ', "-"));
    let ending = |file: &Path| -> String {
        let name = file.file_name().unwrap_or_default().to_string_lossy();
        ["-setup.exe", ".dmg", ".AppImage", ".app.tar.gz"]
            .into_iter()
            .find(|ending| name.ends_with(ending))
            .unwrap_or_default()
            .to_owned()
    };
    let copy = |from: &Path, name: &str| {
        fs::copy(from, files.join(name)).map_err(|error| format!("{}: {error}", from.display()))
    };
    copy(&installer, &format!("{stem}{}", ending(&installer)))?;
    let package_name = format!("{stem}{}", ending(&package));
    if package != installer {
        copy(&package, &package_name)?;
    }
    let signature = read(&PathBuf::from(format!("{}.sig", package.display())))?;
    let named = json!({ "platform": platform, "package": package_name, "signature": signature });
    fs::write(files.join(format!("{platform}.json")), named.to_string())
        .map_err(|error| error.to_string())
}

/// The file that names the newest version, from the files `<platform>.json` of `files`: its
/// version, and for each platform the address of its package in the release `tag` of
/// `repository`, with the package's signature.
fn newest(files: &Path, version: &str, repository: &str, tag: &str) -> Result<Value, String> {
    let mut platforms = serde_json::Map::new();
    for entry in fs::read_dir(files).map_err(|error| format!("{}: {error}", files.display()))? {
        let path = entry.map_err(|error| error.to_string())?.path();
        if path.extension().is_none_or(|extension| extension != "json") {
            continue;
        }
        let named = json_of(&path)?;
        let text = |name: &str| {
            named[name]
                .as_str()
                .ok_or_else(|| format!("{}: no `{name}`", path.display()))
        };
        let address = format!(
            "https://github.com/{repository}/releases/download/{tag}/{}",
            text("package")?
        );
        platforms.insert(
            text("platform")?.to_owned(),
            json!({ "url": address, "signature": text("signature")? }),
        );
    }
    if platforms.is_empty() {
        return Err(format!("{} names no platform's package", files.display()));
    }
    Ok(json!({ "version": version, "platforms": platforms }))
}

/// Publishes the release of the job's tag, with the files of `target/release-files/` that the
/// builds of the systems made: it writes `latest.json` and the two lists of what the release is
/// built from, and makes the release on GitHub, as the repository's latest.
///
/// # Errors
///
/// Fails, with what failed, where a file is missing or a program that it runs fails.
pub fn publish(root: &Path) -> Result<(), String> {
    let (tag, version) = (tag()?, version(root)?);
    let repository =
        env::var("GITHUB_REPOSITORY").map_err(|_| "GITHUB_REPOSITORY names no repository")?;
    let files = root.join(FILES);
    let newest = newest(&files, &version, &repository, &tag)?;
    for entry in fs::read_dir(&files).map_err(|error| error.to_string())? {
        let path = entry.map_err(|error| error.to_string())?.path();
        if path
            .extension()
            .is_some_and(|extension| extension == "json")
        {
            fs::remove_file(&path).map_err(|error| error.to_string())?;
        }
    }
    fs::write(files.join("latest.json"), newest.to_string()).map_err(|error| error.to_string())?;
    built_from(root, &files)?;

    let mut release = Command::new("gh");
    let notes = format!("What this release changes is in CHANGELOG.md, at the tag {tag}.");
    release.args([
        "release",
        "create",
        &tag,
        "--verify-tag",
        "--latest",
        "--title",
        &tag,
        "--notes",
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
