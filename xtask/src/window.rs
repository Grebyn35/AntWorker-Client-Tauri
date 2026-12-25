//! What the text of the two halves shows of the window's limits: that each command is granted
//! by its name, in each place that names commands (SEC-04), and that the window's code sets no
//! markup from a string (SEC-05), in the files that [`check`] says. The grants are read in the
//! files of `src-tauri/capabilities/`, and [`check`] refuses, in the shell's code, the texts that
//! it names, but for the list of commands that it reads in an area's `mod.rs`: the names of
//! the items that make or take the handler of commands, of Tauri's trait `Plugin` and of its
//! method that extends commands, of the functions that grant a command, and of the setting of
//! the glob pattern by which the capabilities are found, as Tauri's documentation says of each.
//! The check of the settings (`settings.rs`) refuses `app.security.capabilities` in the
//! build's settings, `src-tauri/tauri.conf.json`, alone and with the settings of an installer's
//! build merged into them, as it says.

use std::collections::BTreeSet;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use serde_json::Value;

use crate::failure::Failure;

/// The words that set an element's markup from a string, or run a string as code.
const MARKUP_WORDS: [&str; 10] = [
    "innerHTML",
    "outerHTML",
    "insertAdjacentHTML",
    "setHTMLUnsafe",
    "dangerouslySetInnerHTML",
    "createContextualFragment",
    "srcdoc",
    "document.write",
    "new Function",
    "eval(",
];

/// The endings of the names of the files of script that the check of the markup refuses, whose
/// lines it doesn't read: JavaScript's, and TypeScript's modules of ECMAScript and of CommonJS. A
/// name's ending is compared with them in lowercase.
const SCRIPTS: [&str; 6] = [".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"];

/// The texts of the shell's code that register commands or make their handler, which the check
/// refuses outside an area's `mod.rs`, as [`check`] says: the name of `invoke_handler`, which
/// `tauri::Builder` and `tauri::plugin::Builder` have, and Tauri's macro that makes the handler
/// that it takes.
const REGISTERS: [&str; 2] = ["invoke_handler", "generate_handler!"];

/// The words that the check refuses in the shell's code, an area's `mod.rs` among its files, as
/// [`check`] says: the name of Tauri's trait `Plugin`, and that of its method `extend_api`, which
/// its documentation says extends commands to `tauri::Builder::invoke_handler`.
const PLUGIN: [&str; 2] = ["Plugin", "extend_api"];

/// What opens the list of commands that the check reads in an area's `mod.rs`, which follows
/// each `invoke_handler` there as [`handlers_read`] says.
const HANDLER: &str = "tauri::generate_handler![";

/// The text that the check refuses in `src-tauri/build.rs`, as [`check`] says: the name of the
/// setting of `tauri_build::Attributes` that tauri-build's documentation says sets the glob
/// pattern by which the capabilities are found.
const CAPABILITIES_PATTERN: &str = "capabilities_path_pattern";

/// The texts that the check refuses in the shell's code, as [`check`] says, each with what it is:
/// two functions of Tauri's by which code grants the window a command.
const GRANTS: [(&str, &str); 2] = [
    (
        "add_capability",
        "the function of Tauri's `Manager` that its documentation says adds a capability to the app",
    ),
    (
        "runtime_authority_mut",
        "the function of Tauri's `Context` that gives what holds the grants, to change",
    ),
];

/// The failure of a file whose name ends with one of [`SCRIPTS`].
const NO_TYPESCRIPT: &str = "a file of script whose lines the check doesn't read: write the window's code in `.ts` or `.tsx` files (SEC-05)";

/// Why the check fails on a file of `src-tauri/capabilities/` whose JSON is no object, or is an
/// object that holds `capabilities`.
const CAPABILITY_FORMS: &str = "the check reads a file of one capability alone, a JSON object that holds no `capabilities`, where Tauri also reads a list of capabilities from a file that holds a list, or an object that holds `capabilities` (SEC-04)";

/// Checks the commands' names and the window's code, and gives each failure.
///
/// For the commands it reads four places, and fails where the sets of `area|command` that they
/// give differ: each string of a `const <AREA>_COMMANDS: &[&str] = &[...]` of
/// `src-tauri/build.rs`; each path's last name in a `tauri::generate_handler![...]` of
/// `src-tauri/src/<area>/mod.rs`, an area's `mod.rs`, for each entry `<area>` of `src-tauri/src`
/// under which a `mod.rs` is there; each permission `<area>:allow-<command>` of the list
/// `permissions` of a file of `src-tauri/capabilities/`, with `-` read as `_`; and each
/// `'plugin:<area>|<command>'` of `src/shell/bridge.ts`. A permission that starts with `core:` is
/// Tauri's own, and is no part of the sets.
///
/// It fails, too, on each place whose set it can't read, which it then leaves out of the
/// comparison: where `src-tauri/build.rs` or `src/shell/bridge.ts` can't be read as text; where
/// `src-tauri/src` or an entry of it can't be read, or an area's `mod.rs` can't be read as text,
/// or holds an `invoke_handler` that isn't followed right after it by `(` and then, after
/// whitespace or none, by [`HANDLER`] ([`handlers_read`]), whose commands the check doesn't read;
/// and where `src-tauri/capabilities/` or an entry of it can't be read, or an entry of it can't
/// be read as text, is no JSON, or holds JSON that is no object, or an object that holds
/// `capabilities`: the check reads a file of one capability, where Tauri also reads a list of
/// capabilities from a file that holds a list, or an object that holds `capabilities`. Of the
/// files of `src-tauri/capabilities/` that it reads, it fails on each that holds `remote`, on each
/// permission that is no text, and on each one that holds no `:allow-`.
///
/// It fails, too, where `src-tauri/build.rs` holds [`CAPABILITIES_PATTERN`]. Where it read the
/// set of `src-tauri/src`, it fails on each directory under it that can't be read, and, of the
/// files under it, at any depth: on each one that can't be read as text; on each one but an
/// area's `mod.rs` whose text holds a text of [`REGISTERS`], such as an `invoke_handler` in
/// `src-tauri/src/lib.rs`, whose commands the check doesn't read; on each one, an area's `mod.rs`
/// among them, whose text holds a word of [`PLUGIN`], as [`holds_word`] reads one, such as
/// `Plugin` in `impl<R: Runtime> Plugin<R> for Area`; and on each one whose text holds
/// a name of [`GRANTS`].
///
/// For the markup it reads each file under `src/` whose name ends with `.ts` or `.tsx`, in any
/// case, such as `a.TS`, and fails on each line of it that holds one of [`MARKUP_WORDS`], and on
/// each such file that can't be read or isn't UTF-8. It fails, too, on each directory under
/// `src/`, and `src/` itself, that can't be read, and on each file under `src/` whose name ends
/// with one of [`SCRIPTS`], in any case, such as `b.Js`.
pub fn check(root: &Path) -> Vec<Failure> {
    let mut failures = Vec::new();
    let sets = [
        ("src-tauri/build.rs", built(root, &mut failures)),
        ("src-tauri/src", handled(root, &mut failures)),
        ("src-tauri/capabilities", granted(root, &mut failures)),
        ("src/shell/bridge.ts", sent(root)),
    ];
    let mut read = Vec::new();
    for (place, set) in sets {
        match set {
            Ok(set) => read.push((place, set)),
            Err(error) => failures.push(Failure::file(place, error)),
        }
    }
    if let Some((first_place, first)) = read.first() {
        for (place, set) in &read[1..] {
            for command in first.symmetric_difference(set) {
                failures.push(Failure::file(
                    place,
                    format!("the command {command} is not both here and in {first_place} (SEC-04)"),
                ));
            }
        }
    }
    markup(root, &mut failures);
    failures
}

fn read(root: &Path, file: &str) -> Result<String, String> {
    fs::read_to_string(root.join(file)).map_err(|error| error.to_string())
}

/// The strings between the `[` after `opens` and the next `]`, for each `opens` in `text`.
fn strings_after<'a>(text: &'a str, opens: &str) -> Vec<&'a str> {
    let mut strings = Vec::new();
    for (at, _) in text.match_indices(opens) {
        let rest = &text[at + opens.len()..];
        let Some(list) = rest
            .find('[')
            .and_then(|from| rest[from..].find(']').map(|to| &rest[from + 1..from + to]))
        else {
            continue;
        };
        strings.extend(list.split('"').skip(1).step_by(2));
    }
    strings
}

fn built(root: &Path, failures: &mut Vec<Failure>) -> Result<BTreeSet<String>, String> {
    let text = read(root, "src-tauri/build.rs")?;
    if text.contains(CAPABILITIES_PATTERN) {
        failures.push(Failure::file(
            "src-tauri/build.rs",
            format!("`{CAPABILITIES_PATTERN}`, the setting of `tauri_build::Attributes` that its documentation says sets the glob pattern by which the capabilities are found: the check reads the grants in the files of `src-tauri/capabilities/` (SEC-04)"),
        ));
    }
    let mut commands = BTreeSet::new();
    for line in text.lines() {
        let Some(area) = line
            .trim()
            .strip_prefix("const ")
            .and_then(|rest| rest.split_once("_COMMANDS: &[&str]"))
            .map(|(area, _)| area)
        else {
            continue;
        };
        for command in strings_after(&text, &format!("const {area}_COMMANDS: &[&str] =")) {
            commands.insert(format!("{}|{command}", area.to_lowercase()));
        }
    }
    Ok(commands)
}

fn handled(root: &Path, failures: &mut Vec<Failure>) -> Result<BTreeSet<String>, String> {
    let directory = root.join("src-tauri").join("src");
    let entries = fs::read_dir(&directory).map_err(|error| error.to_string())?;
    let mut commands = BTreeSet::new();
    let mut indexes = Vec::new();
    for entry in entries {
        let entry = entry.map_err(|error| error.to_string())?;
        let area = entry.file_name().to_string_lossy().into_owned();
        let index = entry.path().join("mod.rs");
        let text = match fs::read_to_string(&index) {
            Ok(text) => text,
            // The entry is no directory, or holds no `mod.rs`.
            Err(error)
                if matches!(error.kind(), ErrorKind::NotFound | ErrorKind::NotADirectory) =>
            {
                continue;
            }
            Err(error) => return Err(format!("{area}/mod.rs: {error}")),
        };
        if !handlers_read(&text) {
            return Err(format!(
                "{area}/mod.rs: an `invoke_handler` that isn't followed right after it by `(` and then, after whitespace or none, by `{HANDLER}`, whose commands the check doesn't read (SEC-04)"
            ));
        }
        for (at, _) in text.match_indices(HANDLER) {
            let rest = &text[at + HANDLER.len()..];
            let list = rest.find(']').map_or(rest, |to| &rest[..to]);
            for path in list
                .split(',')
                .map(str::trim)
                .filter(|path| !path.is_empty())
            {
                let command = path.rsplit("::").next().unwrap_or(path);
                commands.insert(format!("{area}|{command}"));
            }
        }
        indexes.push(index);
    }
    elsewhere(&directory, root, &indexes, failures);
    Ok(commands)
}

/// Whether each `invoke_handler` of `text`, an area's `mod.rs`, is followed right after it by `(`
/// and then, after whitespace or none, by [`HANDLER`], whose list the check reads.
fn handlers_read(text: &str) -> bool {
    let word = REGISTERS[0];
    text.match_indices(word).all(|(at, _)| {
        text[at + word.len()..]
            .strip_prefix('(')
            .is_some_and(|rest| rest.trim_start().starts_with(HANDLER))
    })
}

/// Adds a failure for each directory under `directory`, the shell's code, that can't be read, for
/// each file there that can't be read as text, for each file there but one of `indexes`, the
/// areas' `mod.rs`, whose text holds a text of [`REGISTERS`], for each file there whose text holds
/// a word of [`PLUGIN`], as [`holds_word`] reads one, and for each name of [`GRANTS`] that the
/// text of a file there holds.
fn elsewhere(directory: &Path, root: &Path, indexes: &[PathBuf], failures: &mut Vec<Failure>) {
    for path in files_under(directory, root, failures) {
        let file = relative(&path, root);
        let text = match fs::read_to_string(&path) {
            Ok(text) => text,
            Err(error) => {
                failures.push(Failure::file(
                    &file,
                    format!("can't be read as text: {error}"),
                ));
                continue;
            }
        };
        if !indexes.contains(&path)
            && let Some(word) = REGISTERS.iter().find(|word| text.contains(**word))
        {
            failures.push(Failure::file(
                &file,
                format!("`{word}`, which registers commands or makes their handler, outside an area's `mod.rs`, where the check doesn't read the commands: it reads the list of `{HANDLER}` in `src-tauri/src/<area>/mod.rs` (SEC-04)"),
            ));
        }
        if let Some(word) = PLUGIN.iter().find(|word| holds_word(&text, word)) {
            failures.push(Failure::file(
                &file,
                format!("`{word}`, the name of Tauri's trait `Plugin` or of its method `extend_api`, which its documentation says extends commands to `tauri::Builder::invoke_handler`: the check doesn't read such commands, and reads the list of `{HANDLER}` in `src-tauri/src/<area>/mod.rs` (SEC-04)"),
            ));
        }
        for (name, what) in GRANTS {
            if text.contains(name) {
                failures.push(Failure::file(
                    &file,
                    format!("`{name}`, {what}: the check reads the grants in the files of `src-tauri/capabilities/` (SEC-04)"),
                ));
            }
        }
    }
}

/// Whether `text` holds `word` where no character that is alphanumeric, as
/// [`char::is_alphanumeric`] reads one, or `_` stands right before it or right after it.
fn holds_word(text: &str, word: &str) -> bool {
    let joins = |character: char| character.is_alphanumeric() || character == '_';
    text.match_indices(word).any(|(at, _)| {
        !text[..at].chars().next_back().is_some_and(joins)
            && !text[at + word.len()..].chars().next().is_some_and(joins)
    })
}

fn granted(root: &Path, failures: &mut Vec<Failure>) -> Result<BTreeSet<String>, String> {
    let directory = root.join("src-tauri").join("capabilities");
    let entries = fs::read_dir(&directory).map_err(|error| error.to_string())?;
    let mut commands = BTreeSet::new();
    for entry in entries {
        let path = entry.map_err(|error| error.to_string())?.path();
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        let file = format!("src-tauri/capabilities/{name}");
        let text = fs::read_to_string(&path).map_err(|error| format!("{name}: {error}"))?;
        let grants: Value =
            serde_json::from_str(&text).map_err(|error| format!("{name}: {error}"))?;
        if grants
            .as_object()
            .is_none_or(|grants| grants.contains_key("capabilities"))
        {
            return Err(format!("{name}: {CAPABILITY_FORMS}"));
        }
        if grants.get("remote").is_some() {
            failures.push(Failure::file(
                &file,
                "`remote`, by which Tauri grants the capability's commands to pages of other addresses too (SEC-04)",
            ));
        }
        for permission in grants["permissions"].as_array().into_iter().flatten() {
            let Some(permission) = permission.as_str() else {
                failures.push(Failure::file(
                    &file,
                    format!("the permission {permission} is no name of one command (SEC-04)"),
                ));
                continue;
            };
            let Some((plugin, command)) = permission.rsplit_once(":allow-") else {
                failures.push(Failure::file(
                    &file,
                    format!("the permission `{permission}` is no grant of one command by its name (SEC-04)"),
                ));
                continue;
            };
            if !plugin.starts_with("core:") && plugin != "core" {
                commands.insert(format!("{plugin}|{}", command.replace('-', "_")));
            }
        }
    }
    Ok(commands)
}

fn sent(root: &Path) -> Result<BTreeSet<String>, String> {
    let text = read(root, "src/shell/bridge.ts")?;
    let opens = "'plugin:";
    let mut commands = BTreeSet::new();
    for (at, _) in text.match_indices(opens) {
        let rest = &text[at + opens.len()..];
        if let Some(command) = rest.find('\'').map(|to| &rest[..to]) {
            commands.insert(command.to_owned());
        }
    }
    Ok(commands)
}

/// Adds the failures of the markup, as [`check`] says.
fn markup(root: &Path, failures: &mut Vec<Failure>) {
    for path in files_under(&root.join("src"), root, failures) {
        let name = path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_ascii_lowercase();
        if SCRIPTS.iter().any(|ending| name.ends_with(ending)) {
            failures.push(Failure::file(&relative(&path, root), NO_TYPESCRIPT));
        } else if name.ends_with(".ts") || name.ends_with(".tsx") {
            let file = relative(&path, root);
            let text = match fs::read_to_string(&path) {
                Ok(text) => text,
                Err(error) => {
                    failures.push(Failure::file(
                        &file,
                        format!("can't be read as text: {error}"),
                    ));
                    continue;
                }
            };
            for (number, line) in text.lines().enumerate() {
                if let Some(word) = MARKUP_WORDS.iter().find(|word| line.contains(**word)) {
                    failures.push(Failure::at(
                        &file,
                        number + 1,
                        format!("`{word}` sets markup from a string, or runs one as code (SEC-05)"),
                    ));
                }
            }
        }
    }
}

/// The files under `directory`, at any depth, after adding to `failures` a failure for each
/// directory there, `directory` among them, that can't be read.
fn files_under(directory: &Path, root: &Path, failures: &mut Vec<Failure>) -> Vec<PathBuf> {
    let mut files = Vec::new();
    let unread = |error: std::io::Error| {
        Failure::file(
            &relative(directory, root),
            format!("the directory can't be read: {error}"),
        )
    };
    let entries = match fs::read_dir(directory) {
        Ok(entries) => entries,
        Err(error) => {
            failures.push(unread(error));
            return files;
        }
    };
    for entry in entries {
        match entry.map(|entry| entry.path()) {
            Ok(path) if path.is_dir() => files.extend(files_under(&path, root, failures)),
            Ok(path) => files.push(path),
            Err(error) => failures.push(unread(error)),
        }
    }
    files
}

/// The path of `path` from `root`, with `/` between its parts.
fn relative(path: &Path, root: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .display()
        .to_string()
        .replace('\\', "/")
}

#[cfg(test)]
mod tests;
