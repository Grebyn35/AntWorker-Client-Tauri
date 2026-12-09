//! The key pair that signs a product's updates (ADR-0009, OPS-05): `update-key` makes it, on a
//! machine of whoever holds it, and `update-secrets` sets the repository's two secrets from it.
//! `docs/operations/updates.md` says when, and what follows.

use std::fs;
use std::path::{Path, PathBuf};

use serde_json::Value;

use crate::builds::{read, tauri};

mod checkout;
mod fit;
mod through;

use checkout::checkout_said;
pub use fit::fits;
use through::{Gh, Terminal};
pub use through::{Hub, Secret, Through, Typing};

/// The build's settings, from the root.
const SETTINGS: &str = "src-tauri/tauri.conf.json";

/// The text of the settings that says that the build holds no public half yet.
const NO_PUBLIC_HALF: &str = r#""pubkey": """#;

/// The secret of the repository that holds the private half.
pub const KEY_SECRET: &str = "TAURI_SIGNING_PRIVATE_KEY";

/// The secret of the repository that holds the password of the private half.
pub const PASSWORD_SECRET: &str = "TAURI_SIGNING_PRIVATE_KEY_PASSWORD";

/// What follows the settings' identifier in the name of the file that a task takes for the
/// private half where none is named.
const FILE_ENDS: &str = "-updates.key";

/// The times that the tasks ask for the key's password, and `just update-secrets` for its pasted
/// private half, before they set nothing.
const TRIES: usize = 3;

/// What the tasks say of `just update-secrets` where they set the two secrets not both.
const AGAIN: &str = "`just update-secrets` sets the two again, from the key's file or its pasted line, once a password that fits is typed.";

/// Where the private half that the secrets are set from comes from.
#[derive(Debug, Clone, Copy)]
pub enum Private<'a> {
    /// A file, which holds its text.
    File(&'a Path),
    /// The person, who pasted its text.
    Pasted,
}

impl Private<'_> {
    /// How the private half is named to the person.
    fn named(self) -> String {
        match self {
            Self::File(file) => file.display().to_string(),
            Self::Pasted => "the key that you pasted".to_owned(),
        }
    }

    /// What the person does where this private half has no private half's form ([`fit::reads`]).
    fn mended(self) -> String {
        match self {
            Self::File(file) => format!(
                "Name the file that holds the key, as in `just update-secrets <file>`, or move {} away: `just update-secrets` then asks for the key's line.",
                file.display()
            ),
            Self::Pasted => AGAIN.to_owned(),
        }
    }

    /// How the two secrets are set by hand, from this private half.
    fn by_hand(self) -> String {
        let text = match self {
            Self::File(file) => format!("the text of {}", file.display()),
            Self::Pasted => "the key's line, as you keep it,".to_owned(),
        };
        format!(
            "By hand, on GitHub, in the repository's settings, under Secrets and variables, Actions: {text} as the secret {KEY_SECRET}, and the key's password as {PASSWORD_SECRET}."
        )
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
        [] => file_of_home(&settings_of(settings)?, home).ok_or_else(|| {
            format!(
                "just {task} finds no place of its own for the private half on this machine: name a file, outside the repository"
            )
        }),
        _ => Err(format!(
            "just {task} takes one file for the private half, or none"
        )),
    }
}

/// The file in `home` whose name is the `identifier` of `settings`, the JSON of the build's
/// settings, and [`FILE_ENDS`], where `home` is one and the settings name an identifier.
fn file_of_home(settings: &Value, home: Option<&Path>) -> Option<PathBuf> {
    let identifier = settings["identifier"].as_str()?;
    Some(home?.join(format!("{identifier}{FILE_ENDS}")))
}

/// Sets the repository's two secrets through `through.hub`, once the key's password fits: it
/// asks `through.typing` for the password, up to [`TRIES`] times, until `through.fits` takes it
/// with `private`, the text of the private half that `from` names, and `public`, the settings'
/// public half. It then sets [`KEY_SECRET`] to that private half, what the file holds or the text
/// that was pasted, and [`PASSWORD_SECRET`] to that password, as typed. It gives `say` a line
/// before each thing that the person does or needs to know, and answers whether it set what the
/// key needs: the two secrets, or [`KEY_SECRET`] alone for a key whose password is empty.
///
/// It sets nothing, and asks for no password, where `through.reads` doesn't take `private`, and
/// says what mends that. It
/// sets nothing where no password is read, where none of [`TRIES`] fits, and where `hub` is not
/// signed in. Where the first secret is not set, it doesn't set the second. Where the password
/// that fits is empty, it sets [`KEY_SECRET`] alone, and says that the repository needs no
/// [`PASSWORD_SECRET`]. Where it sets the two not both but for that, it says why, and both ways to
/// set them: `just update-secrets`, and by hand.
pub fn set_secrets(
    through: &Through<'_>,
    from: Private<'_>,
    private: &str,
    public: &str,
    say: &mut dyn FnMut(String),
) -> bool {
    let hub = through.hub;
    let by_hand = from.by_hand();
    if let Err(why) = (through.reads)(private) {
        say(format!("Nothing is set: {why} ({}).", from.named()));
        say(from.mended());
        say(by_hand);
        return false;
    }
    say(format!(
        "Type the key's password: it is checked against {} and the public half in {SETTINGS} before anything is set. What you type is hidden.",
        from.named()
    ));
    let mut fitting = None;
    for _ in 0..TRIES {
        let typed = match through.typing.hidden("The key's password: ") {
            Ok(typed) => typed,
            Err(failed) => {
                say(format!("Nothing is set: {failed}."));
                say(AGAIN.to_owned());
                say(by_hand);
                return false;
            }
        };
        match (through.fits)(private, &typed, public) {
            Ok(()) => {
                fitting = Some(typed);
                break;
            }
            Err(why) => say(format!("That doesn't fit: {why}.")),
        }
    }
    let Some(password) = fitting else {
        say(format!(
            "Nothing is set: the key didn't fit with any of the {TRIES} passwords, for the reasons said above."
        ));
        say(AGAIN.to_owned());
        say(by_hand);
        return false;
    };
    say("The password fits the key.".to_owned());
    if !hub.signed_in() {
        say(
            "GitHub's command line, `gh`, is not on this machine, or not signed in, so the repository's two secrets are not set.".to_owned(),
        );
        say("Install it, sign in with `gh auth login`, and run `just update-secrets`.".to_owned());
        say(by_hand);
        return false;
    }
    let key = match from {
        Private::File(file) => Secret::File(file),
        Private::Pasted => Secret::Text(private),
    };
    if let Err(failed) = hub.set_secret(KEY_SECRET, key) {
        say(format!(
            "The secret {KEY_SECRET} is not set: {failed}. `just update-secrets` tries again."
        ));
        say(by_hand);
        return false;
    }
    say(format!(
        "The repository's secret {KEY_SECRET} is the private half now."
    ));
    if password.is_empty() {
        say(format!(
            "The key has no password, so the repository needs no {PASSWORD_SECRET}: where it holds one, delete it in its settings, since the build then reads an empty password."
        ));
        return true;
    }
    if let Err(failed) = hub.set_secret(PASSWORD_SECRET, Secret::Text(&password)) {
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
/// made the key, where the file or the file with `.pub` after its name can't be read, or the
/// settings can't be written.
pub fn make(root: &Path, arguments: &[String]) -> Result<(), String> {
    let mut say = |line: String| crate::output::print(&[line]);
    make_through(
        &|file| tauri(root, &["signer", "generate", "--write-keys"], &[file], &[]),
        &Through {
            hub: &Gh { root },
            typing: &Terminal,
            reads: &fit::reads,
            fits: &fit::fits,
        },
        root,
        arguments,
        std::env::home_dir().as_deref(),
        &mut say,
    )
}

/// [`make`], with `generate` in the place of Tauri's command line, which writes the private half
/// to the file that it is given and the public half to the file of that name with `.pub` after
/// it, through `through`, and with `home` as the person's home directory.
fn make_through(
    generate: &dyn Fn(&Path) -> Result<(), String>,
    through: &Through<'_>,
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
    let private = read(&file)?;
    set_secrets(through, Private::File(&file), &private, public.trim(), say);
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

/// Sets the repository's two secrets again ([`set_secrets`]), from the file that the one argument
/// names, or, with none, from the file of [`file_of_home`] where it is there, and otherwise from
/// the private half that the person pastes ([`pasted`]).
///
/// # Errors
///
/// Fails, and sets nothing, where the settings can't be read, where they are no JSON or hold no
/// public half, where there is more than one argument, where the file that the argument names is
/// not there, where the file with `.pub` after its name is there and can't be read or holds
/// another public half than the settings, where the file can't be read, and where nothing that
/// [`pasted`] asks for is taken. Fails, too, where [`set_secrets`] sets the two
/// not both, but for a key whose password is empty, as where no password fits.
pub fn secrets(root: &Path, arguments: &[String]) -> Result<(), String> {
    let mut say = |line: String| crate::output::print(&[line]);
    secrets_through(
        &Through {
            hub: &Gh { root },
            typing: &Terminal,
            reads: &fit::reads,
            fits: &fit::fits,
        },
        root,
        arguments,
        std::env::home_dir().as_deref(),
        &mut say,
    )
}

/// [`secrets`], through `through`, with `home` as the person's home directory.
fn secrets_through(
    through: &Through<'_>,
    root: &Path,
    arguments: &[String],
    home: Option<&Path>,
    say: &mut dyn FnMut(String),
) -> Result<(), String> {
    let settings = read(&root.join(SETTINGS))?;
    let parsed = settings_of(&settings)?;
    let held = parsed["plugins"]["updater"]["pubkey"]
        .as_str()
        .unwrap_or_default()
        .trim()
        .to_owned();
    if held.is_empty() {
        return Err(format!(
            "{SETTINGS} holds no public half of a key yet: `just update-key` makes the key, and sets the secrets too"
        ));
    }
    let file = match arguments {
        [] => file_of_home(&parsed, home).filter(|file| file.is_file()),
        _ => {
            let file = file_named("update-secrets", arguments, &settings, home)?;
            if !file.is_file() {
                return Err(format!(
                    "{} is not there: name the file that holds the private half",
                    file.display()
                ));
            }
            Some(file)
        }
    };
    let set = if let Some(file) = file {
        let beside = PathBuf::from(format!("{}.pub", file.display()));
        if beside.is_file() && read(&beside)?.trim() != held {
            return Err(format!(
                "{} is the public half of another key than the one in {SETTINGS}, so {} is not the private half that the installed apps ask for: nothing is set",
                beside.display(),
                file.display()
            ));
        }
        let private = read(&file)?;
        set_secrets(through, Private::File(&file), &private, &held, say)
    } else {
        let looked = file_of_home(&parsed, home).map_or_else(
            || "No file of the private half is named".to_owned(),
            |file| format!("No file of the private half is at {}", file.display()),
        );
        say(format!(
            "{looked}, so paste the key instead: the one line of letters and digits that its file holds, from where you keep it. What you paste is hidden."
        ));
        match pasted(through, say) {
            Some(private) => set_secrets(through, Private::Pasted, &private, &held, say),
            None => false,
        }
    };
    if set {
        Ok(())
    } else {
        Err("the repository's two secrets are not both set".to_owned())
    }
}

/// The private half's text, which `through.typing` asks the person to paste, up to [`TRIES`]
/// times, until `through.reads` takes it, with the white space around it taken off. None, said to
/// `say` with both ways to set the secrets, where no line can be read, and where none of
/// [`TRIES`] is taken.
fn pasted(through: &Through<'_>, say: &mut dyn FnMut(String)) -> Option<String> {
    for _ in 0..TRIES {
        let typed = match through.typing.hidden("The key: ") {
            Ok(typed) => typed,
            Err(failed) => {
                say(format!("Nothing is set: {failed}."));
                say(AGAIN.to_owned());
                say(Private::Pasted.by_hand());
                return None;
            }
        };
        let typed = typed.trim();
        match (through.reads)(typed) {
            Ok(()) => return Some(typed.to_owned()),
            Err(why) => say(format!("That is no key: {why}.")),
        }
    }
    say(format!(
        "Nothing is set: none of the {TRIES} lines that were pasted is a key that Tauri's signer reads."
    ));
    say(AGAIN.to_owned());
    say(Private::Pasted.by_hand());
    None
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
