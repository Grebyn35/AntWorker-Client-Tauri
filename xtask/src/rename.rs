//! `rename`, which names a product (OPS-04): its name, its identifier and the place of its
//! updates, each in the build's settings. `check-rename` shows that a copy of the repository
//! that the task renamed, and in which `just new-area` started areas (OPS-09), passes the checks
//! and the app tests.

use std::fs;
use std::path::Path;
use std::process::Command;

use crate::builds::read;
use crate::walk;

/// The build's settings, from the root.
const SETTINGS: &str = "src-tauri/tauri.conf.json";

/// The settings that the builds of the tests lay over [`SETTINGS`], from the root.
const TEST_SETTINGS: &str = "tests/app/tauri.conf.json";

/// What follows the product's identifier in the identifier of the tests' builds, so that a test
/// touches no app that a person installed.
const TEST_ENDS: &str = ".test";

/// The identifier that Tauri's own examples use, which its build refuses.
const TAURIS_OWN: &str = "com.tauri.dev";

/// What a product is named by.
#[derive(Debug, PartialEq, Eq)]
pub struct Names {
    /// The product's name.
    pub name: String,
    /// The identifier that the systems know the app by.
    pub identifier: String,
    /// The address that an installed app asks for the newest version.
    pub updates: String,
}

/// Reads the three arguments of the task.
///
/// - The name is 1 to 40 characters, letters and digits of ASCII, with one space or one `-`
///   between two of them, and starts with a letter.
/// - The identifier is two or more parts with a `.` between two. A part is letters and digits
///   of ASCII, with one `-` between two of them, and starts with a letter. The last part is not
///   `app`, and the identifier is not [`TAURIS_OWN`].
/// - The place of the updates is an address that starts with `https://`, holds at least one
///   character after it, and holds no `"`, no `\` and no whitespace, or a repository on GitHub,
///   as `owner/name`, each of the two of letters and digits of ASCII, `-`, `_` and `.`: the
///   address is then that of the file `latest.json` of the repository's latest release.
///
/// # Errors
///
/// Fails, with the form that is asked, on other than three arguments, and on one of another
/// form.
pub fn names(arguments: &[String]) -> Result<Names, String> {
    let [name, identifier, updates] = arguments else {
        return Err(
            "just rename takes a name, an identifier and the place of the updates, as in `just rename \"Acme Notes\" com.acme.notes acme/notes-client`".to_owned(),
        );
    };
    let words = |text: &str, between: &[char]| {
        text.split(between).all(|word| {
            !word.is_empty() && word.chars().all(|letter| letter.is_ascii_alphanumeric())
        })
    };
    let starts_with_a_letter = |text: &str| {
        text.chars()
            .next()
            .is_some_and(|first| first.is_ascii_alphabetic())
    };
    if name.len() > 40 || !words(name, &[' ', '-']) || !starts_with_a_letter(name) {
        return Err(format!(
            "`{name}` is no name that the task takes: 1 to 40 letters and digits of ASCII, with one space or one `-` between two of them, the first a letter."
        ));
    }
    let parts: Vec<&str> = identifier.split('.').collect();
    let is_part = |part: &&str| words(part, &['-']) && starts_with_a_letter(part);
    if parts.len() < 2
        || !parts.iter().all(is_part)
        || parts.last() == Some(&"app")
        || identifier == TAURIS_OWN
    {
        return Err(format!(
            "`{identifier}` is no identifier that the task takes: two or more parts with a `.` between two, such as com.acme.notes, each of letters and digits of ASCII, with one `-` between two of them, the first a letter. The last part is not `app`, and the identifier is not {TAURIS_OWN}."
        ));
    }
    let updates = if updates.starts_with("https://") {
        if updates.len() == "https://".len()
            || updates
                .contains(|letter: char| letter == '"' || letter == '\\' || letter.is_whitespace())
        {
            return Err(format!("`{updates}` is no address of a file over HTTPS."));
        }
        updates.clone()
    } else {
        let of_a_repository = |text: &str| {
            !text.is_empty()
                && text.chars().all(|letter| {
                    letter.is_ascii_alphanumeric()
                        || letter == '-'
                        || letter == '_'
                        || letter == '.'
                })
        };
        match updates.split_once('/') {
            Some((owner, repository)) if of_a_repository(owner) && of_a_repository(repository) => {
                format!("https://github.com/{updates}/releases/latest/download/latest.json")
            }
            _ => {
                return Err(format!(
                    "`{updates}` is no place of the updates that the task takes: a repository on GitHub, as owner/name, or an address that starts with https://."
                ));
            }
        }
    };
    Ok(Names {
        name: name.clone(),
        identifier: identifier.clone(),
        updates,
    })
}

/// `settings` with `value` as the text of `key`: in the one place where `settings` holds
/// `"<key>": "`, what stands up to the next `"` is replaced.
///
/// # Errors
///
/// Fails, naming `file`, where `settings` holds `"<key>": "` other than once, and where no `"`
/// follows it.
pub fn with_text(file: &str, settings: &str, key: &str, value: &str) -> Result<String, String> {
    let start = format!("\"{key}\": \"");
    let places: Vec<usize> = settings.match_indices(&start).map(|(at, _)| at).collect();
    let [at] = places.as_slice() else {
        return Err(format!(
            "{file} holds `{start}` {} times, and the task sets it where it stands once: nothing is changed.",
            places.len()
        ));
    };
    let from = at + start.len();
    let length = settings[from..]
        .find('"')
        .ok_or(format!("{file}: the text of `{key}` has no end"))?;
    Ok(format!(
        "{}{value}{}",
        &settings[..from],
        &settings[from + length..]
    ))
}

/// `settings`, the text of [`SETTINGS`], named as `names` say: its `productName`, its
/// `identifier`, the one address of its `endpoints`, and an empty `pubkey`, since the key of
/// the updates is the product's to make.
///
/// # Errors
///
/// Fails where one of the four doesn't stand in `settings` once in the form that
/// [`with_text`] reads, the `endpoints` as `"endpoints": ["` and one address.
pub fn renamed(settings: &str, names: &Names) -> Result<String, String> {
    let settings = with_text(SETTINGS, settings, "productName", &names.name)?;
    let settings = with_text(SETTINGS, &settings, "identifier", &names.identifier)?;
    let settings = with_text(SETTINGS, &settings, "pubkey", "")?;
    let start = "\"endpoints\": [\"";
    let places: Vec<usize> = settings.match_indices(start).map(|(at, _)| at).collect();
    let [at] = places.as_slice() else {
        return Err(format!(
            "{SETTINGS} holds `{start}` {} times, and the task sets it where it stands once: nothing is changed.",
            places.len()
        ));
    };
    let from = at + start.len();
    let length = settings[from..]
        .find("\"]")
        .filter(|length| !settings[from..from + length].contains('"'))
        .ok_or(format!(
            "{SETTINGS}: `endpoints` holds other than one address: nothing is changed."
        ))?;
    Ok(format!(
        "{}{}{}",
        &settings[..from],
        names.updates,
        &settings[from + length..]
    ))
}

/// Names the product at `root` as the three arguments say ([`names`]): it writes
/// [`SETTINGS`] as [`renamed`] gives them, and the identifier with [`TEST_ENDS`] after it into
/// [`TEST_SETTINGS`].
///
/// # Errors
///
/// Fails, and changes no file, where [`names`] or [`renamed`] does, where a file can't be read,
/// where [`with_text`] can't set the identifier of [`TEST_SETTINGS`], where `root` holds `.git`
/// and git can't list its tags ([`crate::release::releases`]), and where a tag of it names a
/// release's version: the guide to starting a product says what an installed app does with an
/// update that is named otherwise. Fails, too, where a file can't be written: where
/// [`TEST_SETTINGS`] can't, [`SETTINGS`] is written already.
pub fn run(root: &Path, arguments: &[String]) -> Result<(), String> {
    let names = names(arguments)?;
    if root.join(".git").exists() {
        let releases = crate::release::releases(root)?;
        if let Some(latest) = releases.iter().max() {
            return Err(format!(
                "This repository has released v{latest}, so the task renames nothing: an installed app that updates to a build under another identifier keeps its log in another place, and on Windows an update to a build under another name installs a second app beside the first (docs/guides/starting-a-product.md). A product that has released nothing of its own, and holds the tags of the template that it was made from, removes those tags first."
            ));
        }
    }
    let settings = renamed(&read(&root.join(SETTINGS))?, &names)?;
    let tests = with_text(
        TEST_SETTINGS,
        &read(&root.join(TEST_SETTINGS))?,
        "identifier",
        &format!("{}{TEST_ENDS}", names.identifier),
    )?;
    fs::write(root.join(SETTINGS), settings).map_err(|error| format!("{SETTINGS}: {error}"))?;
    fs::write(root.join(TEST_SETTINGS), tests)
        .map_err(|error| format!("{TEST_SETTINGS}: {error}"))?;
    crate::output::print(&[
        format!(
            "The product is {}, known to the systems as {}, and its installed apps ask {} for updates.",
            names.name, names.identifier, names.updates
        ),
        format!(
            "{SETTINGS} holds no public half of a key now: `just update-key` makes the product's own. docs/guides/starting-a-product.md says what comes next."
        ),
    ]);
    Ok(())
}

/// The name, the identifier and the place of the updates that `check-rename` gives its copy.
const COPY_NAMES: [&str; 3] = [
    "Renamed Product",
    "example.renamed.product",
    "example/renamed-product",
];

/// The name, the title and the place of each area that `check-rename` starts in its copy: one of each
/// place that `just new-area` takes.
const COPY_AREAS: [[&str; 3]; 3] = [
    ["project_notes", "Project notes", "own"],
    ["team_calendar", "Team calendar", "workspace"],
    ["api_tokens", "API tokens", "account"],
];

/// Copies the files of the repository ([`walk::files`]) into `target/check-rename/`, in place
/// of what an earlier run left there, renames the copy with `just rename` and [`COPY_NAMES`], sets it
/// up with `just setup`, starts the areas of [`COPY_AREAS`] in it with `just new-area`, and runs
/// `just checks` and `just app-test` in it. It removes the copy once every task has passed.
///
/// # Errors
///
/// Fails, naming the task, where a task fails in the copy, which then stays, and where a file
/// can't be copied.
pub fn check(root: &Path, _arguments: &[String]) -> Result<(), String> {
    let copy = root.join("target").join("check-rename");
    if copy.exists() {
        fs::remove_dir_all(&copy).map_err(|error| format!("{}: {error}", copy.display()))?;
    }
    for file in walk::files(root).map_err(|failure| failure.to_string())? {
        let to = copy.join(&file);
        if let Some(directory) = to.parent() {
            fs::create_dir_all(directory)
                .map_err(|error| format!("{}: {error}", directory.display()))?;
        }
        fs::copy(root.join(&file), &to).map_err(|error| format!("{file}: {error}"))?;
    }
    let just = |arguments: &[&str]| -> Result<(), String> {
        let status = Command::new("just")
            .args(arguments)
            .current_dir(&copy)
            // A copy is built once, so the caches that speed up a second build only take room.
            .env("CARGO_INCREMENTAL", "0")
            .env_remove("CARGO_TARGET_DIR")
            .status()
            .map_err(|error| format!("just: {error}"))?;
        if status.success() {
            Ok(())
        } else {
            Err(format!(
                "`just {}` failed in the renamed copy, {}: {status}",
                arguments.join(" "),
                copy.display()
            ))
        }
    };
    just(&[&["rename"], &COPY_NAMES[..]].concat())?;
    just(&["setup"])?;
    for area in &COPY_AREAS {
        just(&[&["new-area"], &area[..]].concat())?;
    }
    just(&["checks"])?;
    just(&["app-test"])?;
    fs::remove_dir_all(&copy).map_err(|error| format!("{}: {error}", copy.display()))
}

#[cfg(test)]
mod tests;
