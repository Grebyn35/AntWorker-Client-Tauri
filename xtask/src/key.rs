//! The key pair that signs a product's updates (ADR-0009, OPS-05): `update-key` makes it, on a
//! machine of whoever holds it, and `update-secrets` sets the repository's two secrets from it.
//! `docs/operations/updates.md` says when, and what follows.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use serde_json::Value;

use crate::builds::{read, tauri};

/// The build's settings, from the root.
const SETTINGS: &str = "src-tauri/tauri.conf.json";

/// The text of the settings that says that the build holds no public half yet.
const NO_PUBLIC_HALF: &str = r#""pubkey": """#;

/// The secret of the repository that holds the private half.
pub const KEY_SECRET: &str = "TAURI_SIGNING_PRIVATE_KEY";

/// The secret of the repository that holds the password of the private half.
const PASSWORD_SECRET: &str = "TAURI_SIGNING_PRIVATE_KEY_PASSWORD";

/// What follows the settings' identifier in the name of the file that a task takes for the
/// private half where none is named.
const FILE_ENDS: &str = "-updates.key";

/// GitHub's command line, as far as the tasks use it. A test stands in for it.
pub trait Hub {
    /// Whether the command line is on this machine, and signed in.
    fn signed_in(&self) -> bool;

    /// Sets the repository's secret `name`: to what `file` holds, or, where `file` is none, to
    /// what the person types when the command line asks.
    ///
    /// # Errors
    ///
    /// Fails, with how the command line ended, where it sets no secret.
    fn set_secret(&self, name: &str, file: Option<&Path>) -> Result<(), String>;
}

/// The command line `gh`, run in the repository, whose remote names the repository on GitHub.
struct Gh<'a> {
    root: &'a Path,
}

impl Hub for Gh<'_> {
    fn signed_in(&self) -> bool {
        Command::new("gh")
            .args(["auth", "status"])
            .current_dir(self.root)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .is_ok_and(|status| status.success())
    }

    fn set_secret(&self, name: &str, file: Option<&Path>) -> Result<(), String> {
        let mut command = Command::new("gh");
        command.args(["secret", "set", name]).current_dir(self.root);
        if let Some(file) = file {
            let value =
                fs::File::open(file).map_err(|error| format!("{}: {error}", file.display()))?;
            command.stdin(Stdio::from(value));
        }
        let status = command.status().map_err(|error| format!("gh: {error}"))?;
        if status.success() {
            Ok(())
        } else {
            Err(format!("gh secret set ended with {status}"))
        }
    }
}

/// The file for the private half: the one argument, or, with no argument, the file in `home`
/// whose name is the `identifier` of `settings` and [`FILE_ENDS`].
///
/// # Errors
///
/// Fails on more than one argument, and, with none, where `settings` is no JSON, naming why, and
/// where `home` is none or the settings name no identifier: the task then asks for a file.
fn file_named(
    task: &str,
    arguments: &[String],
    settings: &str,
    home: Option<&Path>,
) -> Result<PathBuf, String> {
    match arguments {
        [file] => Ok(PathBuf::from(file)),
        [] => {
            let settings = settings_of(settings)?;
            match (home, settings["identifier"].as_str()) {
                (Some(home), Some(identifier)) => Ok(home.join(format!("{identifier}{FILE_ENDS}"))),
                _ => Err(format!(
                    "just {task} finds no place of its own for the private half on this machine: name a file, outside the repository"
                )),
            }
        }
        _ => Err(format!(
            "just {task} takes one file for the private half, or none"
        )),
    }
}

/// What git writes, in English, where it ends otherwise and finds no work tree of a checkout
/// around the folder that it runs in: no repository holds the folder, or the folder is a bare
/// repository, a repository's own directory, such as a checkout's `.git`, or inside one.
const NO_CHECKOUT: [&str; 2] = [
    "not a git repository (or any of the parent directories)",
    "this operation must be run in a work tree",
];

/// The root of the work tree of the git checkout that holds `folder`, as git, run in `folder`,
/// names it (`git rev-parse --show-toplevel`), where git ends well, and none where git ends
/// otherwise and writes a text of [`NO_CHECKOUT`]. Git runs as [`checkout_found`] says.
///
/// # Errors
///
/// Fails, naming `folder` and why, where git can't be run in `folder`, as where git is not on
/// this machine or `folder` is not there, and where git ends otherwise and writes no text of
/// [`NO_CHECKOUT`], as in a checkout that another account owns, with the first line that git
/// wrote.
fn checkout_around(folder: &Path) -> Result<Option<String>, String> {
    checkout_found(Command::new("git"), folder)
}

/// What [`checkout_around`] gives, with `git` as the command of git. Git writes in English
/// (`LC_ALL=C`), reads none of the settings of the machine or of the person, and none that the
/// environment gives it, takes no repository or work tree that the environment names, so that
/// the answer is the same whatever they say, and looks for a checkout past the end of a file
/// system too.
fn checkout_found(mut git: Command, folder: &Path) -> Result<Option<String>, String> {
    let output = git
        .args(["rev-parse", "--show-toplevel"])
        .env("LC_ALL", "C")
        .env("GIT_CONFIG_NOSYSTEM", "1")
        .env("GIT_CONFIG_GLOBAL", "/dev/null")
        .env_remove("GIT_CONFIG_COUNT")
        .env_remove("GIT_CONFIG_PARAMETERS")
        .env_remove("GIT_DIR")
        .env_remove("GIT_WORK_TREE")
        .env("GIT_DISCOVERY_ACROSS_FILESYSTEM", "1")
        .current_dir(folder)
        .output()
        .map_err(|error| format!("git can't be run in {}: {error}", folder.display()))?;
    if output.status.success() {
        return Ok(Some(
            String::from_utf8_lossy(&output.stdout).trim().to_owned(),
        ));
    }
    let written = String::from_utf8_lossy(&output.stderr);
    if NO_CHECKOUT.iter().any(|text| written.contains(text)) {
        return Ok(None);
    }
    Err(format!(
        "git, run in {}, says: {}",
        folder.display(),
        written.lines().next().unwrap_or_default().trim()
    ))
}

/// What `update-key` says of the git checkout around `folder`, the folder of the private half:
/// that the file is inside it, where [`checkout_around`] names one; that whether the file is
/// inside one is not known, where [`checkout_around`] fails; and nothing where it names none.
fn checkout_said(folder: &Path) -> Option<String> {
    match checkout_around(folder) {
        Ok(Some(checkout)) => Some(format!(
            "Mind: the file is inside a git checkout, {checkout}. Take it out of there before anything adds it to that repository."
        )),
        Ok(None) => None,
        Err(failed) => Some(format!(
            "Mind: whether the file is inside a git checkout is not known, since {failed}. Where it is, take it out of there before anything adds it to that repository."
        )),
    }
}

/// Sets the repository's two secrets through `hub`: [`KEY_SECRET`] to what `file` holds, and then
/// [`PASSWORD_SECRET`] to what the person types. It gives `say` a line before each thing that
/// the person does or needs to know, and answers whether both secrets are set.
///
/// Where `hub` is not signed in, it sets nothing, and says both ways to set the two. Where the
/// first secret is not set, it doesn't ask for the second.
pub fn set_secrets(hub: &dyn Hub, file: &Path, say: &mut dyn FnMut(String)) -> bool {
    let by_hand = format!(
        "By hand, on GitHub, in the repository's settings: the text of {} as the secret {KEY_SECRET}, and the key's password as {PASSWORD_SECRET}.",
        file.display()
    );
    if !hub.signed_in() {
        say(
            "GitHub's command line, `gh`, is not on this machine, or not signed in, so the repository's two secrets are not set.".to_owned(),
        );
        say("Install it, sign in with `gh auth login`, and run `just update-secrets`.".to_owned());
        say(by_hand);
        return false;
    }
    if let Err(failed) = hub.set_secret(KEY_SECRET, Some(file)) {
        say(format!(
            "The secret {KEY_SECRET} is not set: {failed}. `just update-secrets` tries again."
        ));
        say(by_hand);
        return false;
    }
    say(format!(
        "The repository's secret {KEY_SECRET} is the private half now."
    ));
    say(format!(
        "GitHub's command line now asks for the key's password, to keep it as {PASSWORD_SECRET}: type the password that the key was given."
    ));
    if let Err(failed) = hub.set_secret(PASSWORD_SECRET, None) {
        say(format!(
            "The secret {PASSWORD_SECRET} is not set: {failed}. `just update-secrets` tries again."
        ));
        say(by_hand);
        return false;
    }
    say(format!(
        "The repository's secret {PASSWORD_SECRET} is the password now."
    ));
    true
}

/// Makes a key pair with Tauri's command line, which asks for the password of the private half.
/// It writes the private half to the file of [`file_named`], and the public half to the file of
/// that name with `.pub` after it and into the build's settings. It then sets the repository's
/// two secrets ([`set_secrets`]), and says where the private half is and what is left to do.
///
/// # Errors
///
/// Fails, and makes no key, where the settings can't be read, where they don't hold the text
/// `"pubkey": ""` once, as where they hold a public half already, where [`file_named`] fails,
/// where [`outside`] fails, as where the folder of the file is inside the repository or isn't
/// there, and where the file is there already. Fails, too, where Tauri's command line fails, and after it has
/// made the key, where the file with `.pub` after its name can't be read or the settings can't
/// be written.
pub fn make(root: &Path, arguments: &[String]) -> Result<(), String> {
    let mut say = |line: String| crate::output::print(&[line]);
    make_through(
        &|file| tauri(root, &["signer", "generate", "--write-keys"], &[file], &[]),
        &Gh { root },
        root,
        arguments,
        std::env::home_dir().as_deref(),
        &mut say,
    )
}

/// [`make`], with `generate` in the place of Tauri's command line, which writes the private half
/// to the file that it is given and the public half to the file of that name with `.pub` after
/// it, through `hub`, and with `home` as the person's home directory.
fn make_through(
    generate: &dyn Fn(&Path) -> Result<(), String>,
    hub: &dyn Hub,
    root: &Path,
    arguments: &[String],
    home: Option<&Path>,
    say: &mut dyn FnMut(String),
) -> Result<(), String> {
    let settings_file = root.join(SETTINGS);
    let settings = read(&settings_file)?;
    with_public_half(&settings, "a key")?;
    let file = file_named("update-key", arguments, &settings, home)?;
    let file = outside(root, &file)?;
    if file.exists() {
        return Err(format!(
            "{} is there already: a key pair is made once, and kept",
            file.display()
        ));
    }
    generate(&file)?;
    let public = read(&PathBuf::from(format!("{}.pub", file.display())))?;
    let settings = with_public_half(&settings, public.trim())?;
    fs::write(&settings_file, settings).map_err(|error| format!("{SETTINGS}: {error}"))?;

    say(String::new());
    say(format!(
        "The key is made. Its public half is in {SETTINGS} now: commit that file, and push it."
    ));
    set_secrets(hub, &file, say);
    say(String::new());
    say(format!("The private half is {}.", file.display()));
    say(
        "Put that file and the key's password where you keep your passwords, and then delete the file: GitHub shows a secret to nobody again, so this is the one copy that can be read."
            .to_owned(),
    );
    say(
        "A key that is lost ends the updates of every installed app: none takes an update that another key signed."
            .to_owned(),
    );
    if let Some(line) = file.parent().and_then(checkout_said) {
        say(line);
    }
    Ok(())
}

/// Sets the repository's two secrets again, from the file of [`file_named`] ([`set_secrets`]).
///
/// # Errors
///
/// Fails, and sets nothing, where the settings can't be read, where [`file_named`] fails, where
/// the settings are no JSON or hold no public half, where the file is not there, and where the
/// file with `.pub` after its name is there and can't be read or holds another public half than
/// the settings. Fails, too, where a secret is not set.
pub fn secrets(root: &Path, arguments: &[String]) -> Result<(), String> {
    let mut say = |line: String| crate::output::print(&[line]);
    secrets_through(
        &Gh { root },
        root,
        arguments,
        std::env::home_dir().as_deref(),
        &mut say,
    )
}

/// [`secrets`], through `hub`, with `home` as the person's home directory.
fn secrets_through(
    hub: &dyn Hub,
    root: &Path,
    arguments: &[String],
    home: Option<&Path>,
    say: &mut dyn FnMut(String),
) -> Result<(), String> {
    let settings = read(&root.join(SETTINGS))?;
    let file = file_named("update-secrets", arguments, &settings, home)?;
    let held = settings_of(&settings)?;
    let held = held["plugins"]["updater"]["pubkey"]
        .as_str()
        .unwrap_or_default()
        .trim()
        .to_owned();
    if held.is_empty() {
        return Err(format!(
            "{SETTINGS} holds no public half of a key yet: `just update-key` makes the key, and sets the secrets too"
        ));
    }
    if !file.is_file() {
        return Err(format!(
            "{} is not there: name the file that holds the private half",
            file.display()
        ));
    }
    let beside = PathBuf::from(format!("{}.pub", file.display()));
    if beside.is_file() && read(&beside)?.trim() != held {
        return Err(format!(
            "{} is the public half of another key than the one in {SETTINGS}, so {} is not the private half that the installed apps ask for: nothing is set",
            beside.display(),
            file.display()
        ));
    }
    if set_secrets(hub, &file, say) {
        Ok(())
    } else {
        Err("the repository's two secrets are not both set".to_owned())
    }
}

/// The JSON of `settings`, the text of the build's settings.
///
/// # Errors
///
/// Fails, naming the settings and why, where `settings` is no JSON.
fn settings_of(settings: &str) -> Result<Value, String> {
    serde_json::from_str(settings).map_err(|error| format!("{SETTINGS}: {error}"))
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
/// Fails where `file` can't be made a path from the system's root, as an empty one can't, where
/// it names no file in a folder, where that folder is inside the repository, which holds no key
/// that must stay private (SEC-14), and where the folder or the repository isn't there.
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
mod tests;
