//! What the text of the two halves shows of the window's limits: that each command is granted
//! by its name, in each place that names commands (SEC-04), and that the window's code sets no
//! markup from a string (SEC-05). The grants are read in the files of `src-tauri/capabilities/`;
//! the check of the settings (`settings.rs`) refuses the capabilities that Tauri's settings could
//! hold beside them.

use std::collections::BTreeSet;
use std::fs;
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

/// Checks the commands' names and the window's code, and gives each failure.
///
/// For the commands it reads four texts, and fails where the four sets of `area|command` that
/// they give differ: each string of a `const <AREA>_COMMANDS: &[&str] = &[...]` of
/// `src-tauri/build.rs`; each path's last name in a `tauri::generate_handler![...]` of
/// `src-tauri/src/<area>/mod.rs`; each permission `<area>:allow-<command>` of a file of
/// `src-tauri/capabilities/`, with `-` read as `_`; and each `'plugin:<area>|<command>'` of
/// `src/shell/bridge.ts`. A permission that starts with `core:` is Tauri's own, and is no part
/// of the sets. It also fails on a permission that holds no `:allow-`.
///
/// For the markup it fails on each line of a `.ts` or `.tsx` file under `src/` that holds one of
/// [`MARKUP_WORDS`], on each directory under `src/`, and `src/` itself, that can't be read, and
/// on each `.ts` or `.tsx` file under `src/` that can't be read or isn't UTF-8.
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
        let index = entry.path().join("mod.rs");
        let Ok(text) = fs::read_to_string(&index) else {
            continue;
        };
        let area = entry.file_name().to_string_lossy().into_owned();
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
/// [`MARKUP_WORDS`], for each directory there, `directory` among them, that can't be read, and
/// for each `.ts` or `.tsx` file there that can't be read or isn't UTF-8.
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
        if path.is_dir() {
            markup(&path, root, failures);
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
mod tests {
    use super::*;
    use crate::fixture::Tree;

    /// A repository in which the four places name the commands that are given.
    fn repository(built: &str, handled: &str, granted: &str, sent: &str) -> Tree {
        let tree = Tree::empty();
        tree.write(
            "src-tauri/build.rs",
            &format!("const SHELL_COMMANDS: &[&str] = &[{built}];\n"),
        )
        .write(
            "src-tauri/src/shell/mod.rs",
            &format!("fn plugin() {{ tauri::generate_handler![{handled}]; }}\n"),
        )
        .write(
            "src-tauri/capabilities/main.json",
            &format!("{{\"permissions\": [{granted}]}}"),
        )
        .write("src/shell/bridge.ts", sent);
        tree
    }

    #[test]
    fn sec_04_commands_that_each_place_names_pass() {
        let tree = repository(
            "\"log\", \"update_status\"",
            "log::log, update::update_status,",
            "\"core:event:allow-listen\", \"shell:allow-log\", \"shell:allow-update-status\"",
            "invoke('plugin:shell|log'); invoke('plugin:shell|update_status');",
        );

        assert_eq!(check(tree.root()), Vec::new());
    }

    #[test]
    fn sec_04_a_command_that_the_window_never_sends_fails() {
        let tree = repository(
            "\"log\", \"update_status\"",
            "log::log, update::update_status",
            "\"shell:allow-log\", \"shell:allow-update-status\"",
            "invoke('plugin:shell|log');",
        );

        let failures = check(tree.root());

        assert_eq!(failures.len(), 1, "{failures:?}");
        assert!(failures[0].message.contains("shell|update_status"));
    }

    #[test]
    fn sec_04_a_command_that_is_sent_and_not_granted_fails() {
        let tree = repository("\"log\"", "log::log", "", "invoke('plugin:shell|log');");

        assert_eq!(check(tree.root()).len(), 1);
    }

    #[test]
    fn sec_04_a_grant_of_a_group_of_commands_fails() {
        for group in [
            "\"core:default\"",
            "\"shell:default\"",
            "\"core:event:default\"",
            "{\"identifier\": \"shell:allow-log\"}",
        ] {
            let tree = repository("", "", group, "");
            assert_eq!(check(tree.root()).len(), 1, "{group}");
        }
    }

    #[test]
    fn sec_05_a_line_that_sets_markup_from_a_string_fails() {
        let tree = repository("", "", "", "");
        tree.write(
            "src/shell/page.ts",
            "const a = 1;\nelement.innerHTML = name;\nnew Function(name)();\n",
        );

        let failures = check(tree.root());

        assert_eq!(failures.len(), 2, "{failures:?}");
        assert!(
            failures[0]
                .to_string()
                .starts_with("src/shell/page.ts:2: `innerHTML`")
        );
        assert!(
            failures[1]
                .to_string()
                .starts_with("src/shell/page.ts:3: `new Function`")
        );
    }

    #[test]
    fn sec_05_a_line_of_a_tsx_file_that_sets_markup_from_a_string_fails() {
        let tree = repository("", "", "", "");
        tree.write(
            "src/components/a.tsx",
            "const a = <p>{name}</p>;\nconst b = <div dangerouslySetInnerHTML={{ __html: name }} />;\n",
        )
        .write("src/components/b.jsx", "<div dangerouslySetInnerHTML={x} />;\n");

        let failures: Vec<String> = check(tree.root()).iter().map(ToString::to_string).collect();

        assert_eq!(
            failures,
            [
                "src/components/a.tsx:2: `dangerouslySetInnerHTML` sets markup from a string, or runs one as code (SEC-05)"
            ]
        );
    }

    #[test]
    fn sec_05_a_file_of_the_window_that_is_no_text_fails() {
        let tree = repository("", "", "", "");
        tree.write_bytes("src/shell/page.ts", b"element.innerHTML = name;\n\xff\n")
            .write_bytes("src/shell/view.tsx", b"const a = <p />;\n\xff\n");

        let mut failures: Vec<String> =
            check(tree.root()).iter().map(ToString::to_string).collect();
        failures.sort();

        assert_eq!(failures.len(), 2, "{failures:?}");
        for (failure, path) in failures
            .iter()
            .zip(["src/shell/page.ts", "src/shell/view.tsx"])
        {
            assert!(
                failure.starts_with(&format!("{path}: can't be read as text: ")),
                "{failures:?}"
            );
        }
    }

    #[test]
    fn sec_05_a_directory_of_the_window_that_cant_be_read_fails() {
        let tree = repository("", "", "", "");
        fs::remove_dir_all(tree.root().join("src")).expect("the directory is removed");

        let failures = check(tree.root());

        assert!(
            failures.iter().any(|failure| failure
                .to_string()
                .starts_with("src: the directory can't be read: ")),
            "{failures:?}"
        );
    }

    #[test]
    fn sec_05_a_line_that_sets_text_passes() {
        let tree = repository("", "", "", "");
        tree.write(
            "src/shell/page.ts",
            "element.textContent = name;\nelement.replaceChildren(other);\n",
        );

        assert_eq!(check(tree.root()), Vec::new());
    }
}
