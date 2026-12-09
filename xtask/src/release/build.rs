//! The build of one system's installer for a release (OPS-03), signed for the updater with the
//! key of the environment, and with a certificate where the environment holds one (ADR-0008).

use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde_json::{Value, json};

use super::job::{FILES, secret, version};
use crate::builds::{BUNDLE, LOCKED, bundle_files, finish, json_of, read, tauri};

/// The secrets of the release's build for the signature of the app on macOS and its
/// notarization, which `docs/operations/releases.md` names. CI gives the build each secret of
/// `.github/workflows/ci.yml` as a variable, and a secret that isn't set as an empty one. Tauri's
/// build takes an empty `APPLE_CERTIFICATE` as a certificate to import, and fails; no run has
/// shown what it does with each of the others where it is empty. So Tauri's command line runs
/// without each of them that holds no value ([`unset`]).
const APPLE_SECRETS: [&str; 6] = [
    "APPLE_CERTIFICATE",
    "APPLE_CERTIFICATE_PASSWORD",
    "APPLE_SIGNING_IDENTITY",
    "APPLE_API_ISSUER",
    "APPLE_API_KEY",
    "APPLE_API_KEY_PATH",
];

/// Of [`APPLE_SECRETS`], the names that `read` gives no value, as [`secret`] reads the
/// environment: where a name holds nothing but white space, or is not there.
///
/// # Errors
///
/// Fails, with why, where `read` fails for a name, as [`secret`] does where it holds a value that
/// is no Unicode.
fn unset(
    read: impl Fn(&str) -> Result<Option<String>, String>,
) -> Result<Vec<&'static str>, String> {
    let mut found = Vec::new();
    for name in APPLE_SECRETS {
        if read(name)?.is_none() {
            found.push(name);
        }
    }
    Ok(found)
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

/// The settings that sign this system's installer with a certificate, where the system is Windows
/// or macOS and the environment holds a certificate for it, and otherwise none: on Windows and
/// macOS after saying that the secrets hold no certificate for it, and on another system without
/// a word (ADR-0008). It fails where what the environment holds as a secret that it reads is no
/// Unicode ([`secret`]), where it holds a certificate without what signing with it needs as well:
/// on Windows the time server, `WINDOWS_TIMESTAMP_URL`, and on macOS the identity,
/// `APPLE_SIGNING_IDENTITY`, and where a step of the import of the certificate for Windows fails,
/// from the writing of its file to its removal.
fn certificate(root: &Path) -> Result<Option<Value>, String> {
    if cfg!(windows) {
        let Some(certificate) = secret("WINDOWS_CERTIFICATE")? else {
            crate::output::print(&["the secrets hold no certificate for Windows: the setup program carries no signature".into()]);
            return Ok(None);
        };
        let password = secret("WINDOWS_CERTIFICATE_PASSWORD")?.unwrap_or_default();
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
        let timestamps = secret("WINDOWS_TIMESTAMP_URL")?
            .ok_or("WINDOWS_TIMESTAMP_URL names no time server for the signature")?;
        return Ok(Some(json!({ "bundle": { "windows": {
            "certificateThumbprint": thumbprint,
            "digestAlgorithm": "sha256",
            "timestampUrl": timestamps,
        } } })));
    }
    if cfg!(target_os = "macos") {
        // The certificate is read only to tell that the secrets hold one: the settings name the
        // identity alone, since Tauri's build imports the certificate of `APPLE_CERTIFICATE`
        // itself, as it tries to where the variable is empty ([`APPLE_SECRETS`]). No run has shown
        // it import a certificate (docs/operations/releases.md).
        if secret("APPLE_CERTIFICATE")?.is_none() {
            crate::output::print(&["the secrets hold no certificate for macOS: the app is signed ad hoc, with a signature that names nobody".into()]);
            return Ok(None);
        }
        let identity = secret("APPLE_SIGNING_IDENTITY")?
            .ok_or("APPLE_SIGNING_IDENTITY names no identity for the certificate for macOS")?;
        return Ok(Some(
            json!({ "bundle": { "macOS": { "signingIdentity": identity } } }),
        ));
    }
    Ok(None)
}

/// Writes the license notices, then builds this system's installer, signs its updater's package
/// with the key of the environment, and its installer with a certificate where the environment
/// holds one ([`certificate`]), and ends the build as [`finish`] says. Tauri's command line runs
/// without each name of [`APPLE_SECRETS`] that the environment gives no value ([`unset`]). It puts into `target/release-files/` the installer, the package
/// where it is another file, each named for the product, the version and the platform, and the
/// file `<platform>.json`, which names the platform, the package's file, and the package's
/// signature as the build's `.sig` file holds it, for [`super::publish`] to read.
///
/// # Errors
///
/// Fails, with what failed, where the notices can't be written, where the manifest names no
/// version or the settings no `productName`, where [`certificate`] reads a secret that is no
/// Unicode, where a secret of [`APPLE_SECRETS`] is no Unicode ([`unset`]), where the certificate for Windows that the environment holds can't be imported or
/// the environment names no time server for its signature, where the build fails, and where a
/// file that the build is expected to make is not there ([`bundle_files`]), where [`finish`]
/// fails, and where a file can't be read, copied or written.
pub fn build(root: &Path, _arguments: &[String]) -> Result<(), String> {
    crate::notices::write(root, &[])?;
    let version = version(root)?;
    let settings = json_of(&root.join("src-tauri").join("tauri.conf.json"))?;
    let product = settings["productName"]
        .as_str()
        .ok_or("src-tauri/tauri.conf.json names no productName")?;
    let bundle = root.join(BUNDLE);
    let mut paths: Vec<PathBuf> = vec![bundle];
    if let Some(signing) = certificate(root)? {
        let overlay = root.join("target").join("certificate.conf.json");
        fs::write(&overlay, signing.to_string()).map_err(|error| error.to_string())?;
        paths.extend([PathBuf::from("--config"), overlay]);
    }
    paths.extend(LOCKED.map(PathBuf::from));
    let paths: Vec<&Path> = paths.iter().map(PathBuf::as_path).collect();
    let taken_out: Vec<(&str, Option<&std::ffi::OsStr>)> = unset(secret)?
        .into_iter()
        .map(|name| (name, None))
        .collect();
    tauri(root, &["build", "--config"], &paths, &taken_out)?;

    let (installer, package) = bundle_files(
        &root.join("target").join("release").join("bundle"),
        product,
        &version,
    )?;
    finish(root, &installer, &version, &[])?;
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

#[cfg(test)]
mod tests;
