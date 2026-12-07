//! `installed`: fails where what `just setup` installed on this machine is no longer what the
//! repository pins (OPS-02), as after a pull that moved a tool's version or the lock file of
//! the window's packages.

use std::collections::BTreeMap;
use std::path::Path;
use std::process::Command;

use serde_json::Value;

use crate::builds::read;

/// The lock file of the window's packages.
const LOCK: &str = "package-lock.json";

/// npm's own record of the packages that it installed.
const RECORD: &str = "node_modules/.package-lock.json";

/// What follows a tool's name in the name of the variable of the `justfile` that pins it.
const PIN_ENDS: &str = "_version";

/// The tools that the `justfile` pins, each with its version: for each line
/// `<name>_version := "<version>"` of `justfile`, the crate `<name>`, with `-` for each `_`.
pub fn pinned_tools(justfile: &str) -> BTreeMap<String, String> {
    let mut tools = BTreeMap::new();
    for line in justfile.lines() {
        let Some((variable, value)) = line.split_once(":=") else {
            continue;
        };
        let (Some(name), Some(version)) = (
            variable.trim().strip_suffix(PIN_ENDS),
            value
                .trim()
                .strip_prefix('"')
                .and_then(|value| value.strip_suffix('"')),
        ) else {
            continue;
        };
        tools.insert(name.replace('_', "-"), version.to_owned());
    }
    tools
}

/// The crates that Cargo installed, each with its version, as `cargo install --list` prints
/// them in `list`: a line that starts with no white space names a crate, then `v` and its
/// version, then `:` or more words.
pub fn installed_tools(list: &str) -> BTreeMap<String, String> {
    let mut tools = BTreeMap::new();
    for line in list.lines().filter(|line| !line.starts_with(' ')) {
        let mut words = line.split_whitespace();
        if let (Some(name), Some(version)) = (words.next(), words.next())
            && let Some(version) = version.strip_prefix('v')
        {
            tools.insert(name.to_owned(), version.trim_end_matches(':').to_owned());
        }
    }
    tools
}

/// A line for each tool of `pinned` that `installed` holds at another version, or not at all.
pub fn tools_behind(
    pinned: &BTreeMap<String, String>,
    installed: &BTreeMap<String, String>,
) -> Vec<String> {
    let mut lines = Vec::new();
    for (tool, version) in pinned {
        let found = installed.get(tool).map_or("not installed", String::as_str);
        if found != version {
            lines.push(format!(
                "{tool} is {found}, and the justfile pins {version}"
            ));
        }
    }
    lines
}

/// The first package that `record`, npm's record of what it installed, holds otherwise than
/// `lock`, the lock file, names it, with how: by its `version` or its `integrity`. A package
/// of the lock file may be absent from the record only where the lock file marks it
/// `optional`, and the record holds no package that the lock file lacks. `None` where the two
/// agree.
///
/// # Errors
///
/// Fails where either text is no JSON with an object `packages`.
pub fn packages_behind(lock: &str, record: &str) -> Result<Option<String>, String> {
    let packages = |text: &str, file: &str| -> Result<serde_json::Map<String, Value>, String> {
        let json: Value = serde_json::from_str(text).map_err(|error| format!("{file}: {error}"))?;
        json.get("packages")
            .and_then(Value::as_object)
            .cloned()
            .ok_or_else(|| format!("{file}: no object `packages`"))
    };
    let (lock, record) = (packages(lock, LOCK)?, packages(record, RECORD)?);
    for (path, pinned) in lock.iter().filter(|(path, _)| !path.is_empty()) {
        match record.get(path) {
            None if pinned["optional"] == true => {}
            None => return Ok(Some(format!("{path} is not installed"))),
            Some(found) => {
                for key in ["version", "integrity"] {
                    if found[key] != pinned[key] {
                        return Ok(Some(format!(
                            "{path} has the {key} {}, and {LOCK} names {}",
                            found[key], pinned[key]
                        )));
                    }
                }
            }
        }
    }
    Ok(record
        .keys()
        .find(|path| !lock.contains_key(*path))
        .map(|path| format!("{path} is installed, and {LOCK} doesn't name it")))
}

/// Checks what is installed on this machine against the pins: the crates of
/// `cargo install --list` against [`pinned_tools`], and [`RECORD`] against [`LOCK`].
///
/// # Errors
///
/// Fails, with each line of [`tools_behind`] and what [`packages_behind`] found, and with the
/// task that installs them again, where the machine is behind. Fails where Cargo doesn't
/// answer, where [`RECORD`] is not there, and where a file can't be read as what it is.
pub fn check(root: &Path, _arguments: &[String]) -> Result<(), String> {
    let list = Command::new("cargo")
        .args(["install", "--list"])
        .output()
        .map_err(|error| format!("cargo install --list: {error}"))?;
    let mut lines = tools_behind(
        &pinned_tools(&read(&root.join("justfile"))?),
        &installed_tools(&String::from_utf8_lossy(&list.stdout)),
    );
    match std::fs::read_to_string(root.join(RECORD)) {
        Ok(record) => {
            if let Some(behind) = packages_behind(&read(&root.join(LOCK))?, &record)? {
                lines.push(format!("of the window's packages, {behind}"));
            }
        }
        Err(_) => lines.push("the window's packages are not installed".to_owned()),
    }
    if lines.is_empty() {
        Ok(())
    } else {
        Err(format!(
            "This machine is behind what the repository pins:\n{}\nRun `just setup`, or `just container` where the tasks run in the image.",
            lines.join("\n")
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const JUSTFILE: &str = "# The tools.\njust_version := \"1.59.0\"\ncargo_deny_version := \"0.22.3\"\nxtask := \"cargo run --\"\nbuild_limit := \"20\"\n";

    const LOCK_FILE: &str = r#"{"packages": {
        "": {"name": "client"},
        "node_modules/vite": {"version": "8.4.1", "integrity": "sha512-a"},
        "node_modules/other-system": {"version": "1.0.0", "integrity": "sha512-b", "optional": true}}}"#;

    fn list(lines: &str) -> BTreeMap<String, String> {
        installed_tools(lines)
    }

    #[test]
    fn ops_02_the_tools_are_those_of_the_justfiles_lines_that_end_in_version() {
        assert_eq!(
            pinned_tools(JUSTFILE),
            BTreeMap::from([
                ("just".to_owned(), "1.59.0".to_owned()),
                ("cargo-deny".to_owned(), "0.22.3".to_owned()),
            ])
        );
    }

    #[test]
    fn ops_02_a_machine_with_each_tool_at_its_pin_is_not_behind() {
        let installed = list(
            "cargo-deny v0.22.3:\n    cargo-deny\njust v1.59.0 (/a/path):\n    just\nother v2.0.0:\n    other\n",
        );

        assert_eq!(
            tools_behind(&pinned_tools(JUSTFILE), &installed),
            Vec::<String>::new()
        );
    }

    #[test]
    fn ops_02_a_tool_at_another_version_or_not_installed_is_named_with_its_pin() {
        let installed = list("cargo-deny v0.20.2:\n    cargo-deny\n");

        assert_eq!(
            tools_behind(&pinned_tools(JUSTFILE), &installed),
            [
                "cargo-deny is 0.20.2, and the justfile pins 0.22.3",
                "just is not installed, and the justfile pins 1.59.0",
            ]
        );
    }

    #[test]
    fn ops_02_packages_as_the_lock_file_names_them_are_not_behind() {
        let record =
            r#"{"packages": {"node_modules/vite": {"version": "8.4.1", "integrity": "sha512-a"}}}"#;

        assert_eq!(packages_behind(LOCK_FILE, record), Ok(None));
    }

    #[test]
    fn ops_02_a_package_at_another_version_or_of_other_bytes_is_behind() {
        for (record, how) in [
            (
                r#"{"packages": {"node_modules/vite": {"version": "8.4.0", "integrity": "sha512-a"}}}"#,
                "node_modules/vite has the version \"8.4.0\", and package-lock.json names \"8.4.1\"",
            ),
            (
                r#"{"packages": {"node_modules/vite": {"version": "8.4.1", "integrity": "sha512-z"}}}"#,
                "node_modules/vite has the integrity \"sha512-z\", and package-lock.json names \"sha512-a\"",
            ),
        ] {
            assert_eq!(packages_behind(LOCK_FILE, record), Ok(Some(how.to_owned())));
        }
    }

    #[test]
    fn ops_02_a_package_that_is_missing_is_behind_unless_the_lock_file_marks_it_optional() {
        let none = r#"{"packages": {}}"#;
        let all_but_the_optional =
            r#"{"packages": {"node_modules/vite": {"version": "8.4.1", "integrity": "sha512-a"}}}"#;

        assert_eq!(
            packages_behind(LOCK_FILE, none),
            Ok(Some("node_modules/vite is not installed".to_owned()))
        );
        assert_eq!(packages_behind(LOCK_FILE, all_but_the_optional), Ok(None));
    }

    #[test]
    fn ops_02_a_package_that_the_lock_file_lacks_is_behind() {
        let record = r#"{"packages": {
            "node_modules/vite": {"version": "8.4.1", "integrity": "sha512-a"},
            "node_modules/left": {"version": "1.0.0"}}}"#;

        assert_eq!(
            packages_behind(LOCK_FILE, record),
            Ok(Some(
                "node_modules/left is installed, and package-lock.json doesn't name it".to_owned()
            ))
        );
    }

    #[test]
    fn ops_02_a_record_that_is_no_record_fails() {
        for record in ["", "[]", r#"{"packages": []}"#] {
            assert!(packages_behind(LOCK_FILE, record).is_err(), "{record}");
        }
    }
}
