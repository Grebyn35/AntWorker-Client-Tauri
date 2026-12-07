//! Makes the key pair that signs a product's updates (ADR-0009), for whoever holds the key to
//! run on a machine of their own. `docs/operations/updates.md` says when, and what follows.

use std::fs;
use std::path::{Path, PathBuf};

use crate::builds::{read, tauri};

/// The build's settings, from the root.
const SETTINGS: &str = "src-tauri/tauri.conf.json";

/// The text of the settings that says that the build holds no public half yet.
const NO_PUBLIC_HALF: &str = r#""pubkey": """#;

/// Makes a key pair with Tauri's command line, which asks for the password of the private half.
/// It writes the private half to the file that the one argument names, and the public half to
/// the file of that name with `.pub` after it and into the build's settings.
///
/// # Errors
///
/// Fails, and makes no key, on other than one argument, where the settings already hold a public
/// half, where the file is inside the repository, or where a file is there already. Fails, too,
/// where Tauri's command line fails.
pub fn make(root: &Path, arguments: &[String]) -> Result<(), String> {
    let [file] = arguments else {
        return Err(
            "just update-key takes one file, outside the repository, for the private half"
                .to_owned(),
        );
    };
    let file = Path::new(file);
    let settings_file = root.join(SETTINGS);
    let settings = read(&settings_file)?;
    with_public_half(&settings, "a key")?;
    let file = outside(root, file)?;
    if file.exists() {
        return Err(format!(
            "{} is there already: a key pair is made once, and kept",
            file.display()
        ));
    }
    tauri(root, &["signer", "generate", "--write-keys"], &[&file], &[])?;
    let public = read(&PathBuf::from(format!("{}.pub", file.display())))?;
    let settings = with_public_half(&settings, public.trim())?;
    fs::write(&settings_file, settings).map_err(|error| format!("{SETTINGS}: {error}"))?;
    crate::output::print(&[
        String::new(),
        format!("The public half is in {SETTINGS} now: commit that file."),
        format!(
            "The private half is {}: no copy of it belongs in the repository.",
            file.display()
        ),
        "Put its text into the repository's secrets on GitHub as TAURI_SIGNING_PRIVATE_KEY,"
            .to_owned(),
        "and its password as TAURI_SIGNING_PRIVATE_KEY_PASSWORD. Keep the file and the password"
            .to_owned(),
        "where you keep your passwords: an installed app takes no update that another key signed."
            .to_owned(),
    ]);
    Ok(())
}

/// `settings` with `public` as the public half of the key, in the place of the empty text that
/// stands for none.
///
/// # Errors
///
/// Fails where `settings` doesn't hold the text `"pubkey": ""` exactly once, which is so where
/// the settings hold a public half already.
fn with_public_half(settings: &str, public: &str) -> Result<String, String> {
    if settings.matches(NO_PUBLIC_HALF).count() != 1 {
        return Err(format!(
            "{SETTINGS} holds a public half already, or no place for one: an app that was installed with one key takes no update that another key signed (docs/operations/updates.md)"
        ));
    }
    Ok(settings.replace(NO_PUBLIC_HALF, &format!(r#""pubkey": "{public}""#)))
}

/// The path of `file` from the system's root, where the folder that holds it is outside the
/// repository at `root`, once the links and the `..` of both paths are followed.
///
/// # Errors
///
/// Fails where that folder is inside the repository, which holds no key that must stay private
/// (SEC-14), and where the folder isn't there.
fn outside(root: &Path, file: &Path) -> Result<PathBuf, String> {
    let file = std::path::absolute(file).map_err(|error| format!("{}: {error}", file.display()))?;
    let folder = file
        .parent()
        .ok_or_else(|| format!("{} names no file in a folder", file.display()))?;
    let folder = folder
        .canonicalize()
        .map_err(|error| format!("{}: {error}", folder.display()))?;
    let root = root
        .canonicalize()
        .map_err(|error| format!("{}: {error}", root.display()))?;
    if folder.starts_with(&root) {
        return Err(format!(
            "{} is inside the repository, which holds no private half of a key (SEC-14): name a file outside it",
            file.display()
        ));
    }
    Ok(file)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sec_14_a_file_for_the_private_half_inside_the_repository_is_refused() {
        let root = tempfile::tempdir().expect("a temporary directory");

        fs::create_dir(root.path().join("keys")).expect("a directory");

        assert!(outside(root.path(), &root.path().join("keys").join("updates.key")).is_err());
        assert!(outside(root.path(), &root.path().join("updates.key")).is_err());
    }

    #[test]
    fn sec_14_a_path_that_leads_back_into_the_repository_is_refused() {
        let root = tempfile::tempdir().expect("a temporary directory");
        let elsewhere = tempfile::tempdir().expect("a temporary directory");
        let name = root.path().file_name().expect("the directory has a name");
        let back = elsewhere.path().join("..").join(name).join("updates.key");

        assert!(outside(root.path(), &back).is_err());
    }

    #[test]
    fn sec_14_a_file_for_the_private_half_outside_the_repository_is_taken() {
        let root = tempfile::tempdir().expect("a temporary directory");
        let elsewhere = tempfile::tempdir().expect("a temporary directory");
        let file = elsewhere.path().join("updates.key");

        assert_eq!(outside(root.path(), &file), Ok(file));
    }
}
