//! Fails while a dependency of either half has an advisory that a database lists (SEC-12):
//! `cargo audit` reads `Cargo.lock` against the RustSec database, with `--deny warnings`, so
//! that it fails on each of its warnings as on a vulnerability, and `npm audit` reads
//! `package-lock.json` against the database that the npm registry answers from.
//!
//! `advisories.json` is the list of the advisories that don't touch the app, each with its
//! reason: an array of objects with an `id` and a `reason`.

use std::collections::BTreeSet;
use std::fs;
use std::path::Path;
use std::process::Command;

use serde_json::Value;

use crate::failure::Failure;

/// The file of the list.
const LIST: &str = "advisories.json";

/// The IDs of `advisories.json`.
///
/// # Errors
///
/// Fails where the file can't be read, is no JSON or no array, or holds an entry whose `id` or
/// `reason` is no text with more in it than whitespace.
pub fn listed(root: &Path) -> Result<BTreeSet<String>, String> {
    let file = "advisories.json";
    let text = fs::read_to_string(root.join(file)).map_err(|error| format!("{file}: {error}"))?;
    let list: Value = serde_json::from_str(&text).map_err(|error| format!("{file}: {error}"))?;
    let entries = list
        .as_array()
        .ok_or_else(|| format!("{file}: the list is no array"))?;
    let mut ids = BTreeSet::new();
    for entry in entries {
        let text = |name: &str| entry[name].as_str().filter(|text| !text.trim().is_empty());
        let (Some(id), Some(_reason)) = (text("id"), text("reason")) else {
            return Err(format!(
                "{file}: the entry {entry} lacks an `id` or a `reason`"
            ));
        };
        ids.insert(id.to_owned());
    }
    Ok(ids)
}

/// The advisories that `npm audit --json` answered with in `answer` whose IDs are no IDs of
/// `listed`, each as its ID and then the name of the package in brackets, such as
/// `GHSA-aaaa-bbbb-cccc (a)`: each object of a `via` array of `vulnerabilities` is an advisory
/// of the package that the entry of `vulnerabilities` names, and its ID is what follows the last
/// `/` of its `url`.
///
/// # Errors
///
/// Fails where `answer` is no JSON with an object `vulnerabilities`, or an advisory has no `url`.
pub fn unlisted_of_npm(
    answer: &str,
    listed: &BTreeSet<String>,
) -> Result<BTreeSet<String>, String> {
    let answer: Value =
        serde_json::from_str(answer).map_err(|error| format!("npm audit: {error}"))?;
    let vulnerable = answer["vulnerabilities"]
        .as_object()
        .ok_or_else(|| format!("npm audit: its answer has no `vulnerabilities`: {answer}"))?;
    let mut unlisted = BTreeSet::new();
    for (package, vulnerability) in vulnerable {
        for via in vulnerability["via"].as_array().into_iter().flatten() {
            // A text names another package through which this one is vulnerable, whose own entry
            // holds the advisory.
            if via.is_string() {
                continue;
            }
            let url = via["url"]
                .as_str()
                .ok_or_else(|| format!("npm audit: an advisory of {package} has no `url`"))?;
            let id = url.rsplit('/').next().unwrap_or(url);
            if !listed.contains(id) {
                unlisted.insert(format!("{id} ({package})"));
            }
        }
    }
    Ok(unlisted)
}

/// Runs the two audits, and gives each failure: `cargo audit` that can't run, or ends with a
/// failure, which it does on a vulnerability and on a warning whose ID is not in the list;
/// `npm audit` that can't run, or whose answer [`unlisted_of_npm`] can't read; and each advisory
/// of [`unlisted_of_npm`]. Where [`listed`] fails, its failure is the one that it gives, and it
/// runs no audit.
pub fn check(root: &Path) -> Vec<Failure> {
    let listed = match listed(root) {
        Ok(listed) => listed,
        Err(error) => return vec![Failure::file(LIST, error)],
    };
    let mut failures = Vec::new();
    let mut cargo = Command::new("cargo");
    cargo
        .args(["audit", "--file", "Cargo.lock", "--deny", "warnings"])
        .current_dir(root);
    for id in &listed {
        cargo.args(["--ignore", id]);
    }
    match cargo.status() {
        Ok(status) if status.success() => {}
        Ok(status) => failures.push(Failure::file(
            "Cargo.lock",
            format!("`cargo audit` failed: {status}"),
        )),
        Err(error) => failures.push(Failure::file(
            "Cargo.lock",
            format!("`cargo audit` didn't run: {error}"),
        )),
    }
    let lock = "package-lock.json";
    let mut npm = if cfg!(windows) {
        let mut shell = Command::new("cmd");
        shell.args(["/C", "npm"]);
        shell
    } else {
        Command::new("npm")
    };
    match npm.args(["audit", "--json"]).current_dir(root).output() {
        Ok(answered) => {
            match unlisted_of_npm(&String::from_utf8_lossy(&answered.stdout), &listed) {
                Ok(unlisted) => failures.extend(unlisted.into_iter().map(|advisory| {
                    Failure::file(lock, format!("the advisory {advisory} is not in {LIST}"))
                })),
                Err(error) => failures.push(Failure::file(lock, error)),
            }
        }
        Err(error) => failures.push(Failure::file(
            lock,
            format!("`npm audit` didn't run: {error}"),
        )),
    }
    failures
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::Tree;

    /// The list of the advisories that are let pass, as the repository names it: a test that read
    /// the code's constant would pass where that is wrong (TEST-06).
    const LIST: &str = "advisories.json";

    const ANSWER: &str = r#"{"vulnerabilities": {
        "a": {"via": [{"source": 1, "name": "a", "url": "https://github.com/advisories/GHSA-aaaa-bbbb-cccc"}]},
        "b": {"via": ["a"]}}}"#;

    #[test]
    fn sec_12_an_advisory_that_the_list_lacks_fails() {
        let unlisted = unlisted_of_npm(ANSWER, &BTreeSet::new());

        assert_eq!(
            unlisted,
            Ok(BTreeSet::from(["GHSA-aaaa-bbbb-cccc (a)".to_owned()]))
        );
    }

    #[test]
    fn sec_12_an_advisory_of_the_list_passes() {
        let listed = BTreeSet::from(["GHSA-aaaa-bbbb-cccc".to_owned()]);

        assert_eq!(unlisted_of_npm(ANSWER, &listed), Ok(BTreeSet::new()));
    }

    #[test]
    fn sec_12_an_answer_that_is_no_audit_fails() {
        assert!(unlisted_of_npm(r#"{"error": {"code": "ENOLOCK"}}"#, &BTreeSet::new()).is_err());
        assert!(unlisted_of_npm("", &BTreeSet::new()).is_err());
    }

    #[test]
    fn sec_12_an_entry_of_the_list_without_a_reason_fails() {
        let root = Tree::empty();
        root.write(LIST, r#"[{"id": "RUSTSEC-2026-0001", "reason": " "}]"#);

        assert!(listed(root.root()).is_err());
    }

    #[test]
    fn sec_12_the_ids_of_the_list_are_read() {
        let root = Tree::empty();
        root.write(
            LIST,
            r#"[{"id": "RUSTSEC-2026-0001", "reason": "the app calls no code of it"}]"#,
        );

        assert_eq!(
            listed(root.root()),
            Ok(BTreeSet::from(["RUSTSEC-2026-0001".to_owned()]))
        );
    }
}
