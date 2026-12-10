//! What the text of the two halves shows of the window's limits: that each command is granted
//! by its name, in each place that names commands (SEC-04), and that the window's code sets no
//! markup from a string (SEC-05), in the files that [`check`] says. The grants are read in the
//! files of `src-tauri/capabilities/`; the check of the settings (`settings.rs`) refuses
//! `app.security.capabilities` in the build's settings, `src-tauri/tauri.conf.json`, alone and
//! with the settings of an installer's build merged into them, as it says.

use std::collections::BTreeSet;
use std::fs;
use std::io::ErrorKind;
use std::path::Path;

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
/// lines it doesn't read: JavaScript's, and TypeScript's modules of ECMAScript and of CommonJS.
const SCRIPTS: [&str; 6] = [".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"];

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
/// `src-tauri/src/<area>/mod.rs`, for each entry `<area>` of `src-tauri/src` under which a
/// `mod.rs` is there; each permission `<area>:allow-<command>` of the list `permissions` of a file
/// of `src-tauri/capabilities/`, with `-` read as `_`; and each `'plugin:<area>|<command>'` of
/// `src/shell/bridge.ts`. A permission that starts with `core:` is Tauri's own, and is no part
/// of the sets.
///
/// It fails, too, on each place whose set it can't read, which it then leaves out of the
/// comparison: where `src-tauri/build.rs` or `src/shell/bridge.ts` can't be read as text; where
/// `src-tauri/src` or an entry of it can't be read, or a `mod.rs` that is there under an entry
/// can't be read as text; and where `src-tauri/capabilities/` or an entry of it can't be read, or
/// an entry of it can't be read as text, is no JSON, or holds JSON that is no object, or an object
/// that holds `capabilities`: the check reads a file of one capability, where Tauri also reads a
/// list of capabilities from a file that holds a list, or an object that holds `capabilities`. Of
/// the files of `src-tauri/capabilities/` that it reads, it fails on each permission that is no
/// text, and on each one that holds no `:allow-`.
///
/// For the markup it fails on each line of a `.ts` or `.tsx` file under `src/` that holds one of
/// [`MARKUP_WORDS`], on each directory under `src/`, and `src/` itself, that can't be read, on
/// each `.ts` or `.tsx` file under `src/` that can't be read or isn't UTF-8, and on each file
/// under `src/` whose name ends with one of [`SCRIPTS`].
pub fn check(root: &Path) -> Vec<Failure> {
    let mut failures = Vec::new();
    let sets = [
        ("src-tauri/build.rs", built(root)),
        ("src-tauri/src", handled(root)),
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
    markup(&root.join("src"), root, &mut failures);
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

fn built(root: &Path) -> Result<BTreeSet<String>, String> {
    let text = read(root, "src-tauri/build.rs")?;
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

fn handled(root: &Path) -> Result<BTreeSet<String>, String> {
    let directory = root.join("src-tauri").join("src");
    let entries = fs::read_dir(&directory).map_err(|error| error.to_string())?;
    let mut commands = BTreeSet::new();
    for entry in entries {
        let entry = entry.map_err(|error| error.to_string())?;
        let area = entry.file_name().to_string_lossy().into_owned();
        let text = match fs::read_to_string(entry.path().join("mod.rs")) {
            Ok(text) => text,
            // The entry is no directory, or holds no `mod.rs`.
            Err(error)
                if matches!(error.kind(), ErrorKind::NotFound | ErrorKind::NotADirectory) =>
            {
                continue;
            }
            Err(error) => return Err(format!("{area}/mod.rs: {error}")),
        };
        let opens = "tauri::generate_handler![";
        for (at, _) in text.match_indices(opens) {
            let rest = &text[at + opens.len()..];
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
    }
    Ok(commands)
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

/// Adds a failure for each line of a `.ts` or `.tsx` file under `directory` that holds a word of
/// [`MARKUP_WORDS`], for each directory there, `directory` among them, that can't be read, for
/// each `.ts` or `.tsx` file there that can't be read or isn't UTF-8, and for each file there
/// whose name ends with one of [`SCRIPTS`].
fn markup(directory: &Path, root: &Path, failures: &mut Vec<Failure>) {
    let entries = match fs::read_dir(directory) {
        Ok(entries) => entries,
        Err(error) => {
            failures.push(Failure::file(
                &relative(directory, root),
                format!("the directory can't be read: {error}"),
            ));
            return;
        }
    };
    for entry in entries {
        let path = match entry {
            Ok(entry) => entry.path(),
            Err(error) => {
                failures.push(Failure::file(
                    &relative(directory, root),
                    format!("the directory can't be read: {error}"),
                ));
                continue;
            }
        };
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        if path.is_dir() {
            markup(&path, root, failures);
        } else if SCRIPTS.iter().any(|ending| name.ends_with(ending)) {
            failures.push(Failure::file(&relative(&path, root), NO_TYPESCRIPT));
        } else if path
            .extension()
            .is_some_and(|extension| extension == "ts" || extension == "tsx")
        {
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
