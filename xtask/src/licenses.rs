//! The licenses of the window's packages (CODE-11), and the lists that the tools of the
//! licenses read.
//!
//! The crates' licenses are `cargo deny`'s to check, against the list in `deny.toml`. This
//! check holds that list to the rule's own, holds `about.toml`'s list to it, and checks against
//! it the packages whose code may reach the window's bundle and the parts that a crate carries
//! under a license of their own, as `xtask/src/notices/carried.rs` lists them. It checks against
//! the rule's own list the parts of others that the window holds as its own files, as
//! `xtask/src/notices/own/parts.rs` lists them, and the parts that a package of the window's
//! build puts into the bundle, as `xtask/src/notices/bundled/parts.json` lists them. [`check`]
//! says what it fails on.

use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

use serde_json::Value;

use crate::failure::Failure;
use crate::notices::bundled;
use crate::notices::carried::{CARRIED, Carried};
use crate::notices::own::{self, OWN};
use crate::walk;

/// A package of `package-lock.json` whose code may reach the window's bundle: one that the
/// file doesn't mark `"dev": true`. The build of the window fails where its bundle holds code
/// of any other package, but of a part that a package of the build puts in and that
/// `xtask/src/notices/bundled/parts.json` lists, as `vite.config.ts` says.
pub struct Package {
    /// The package's path in the lock file, which is its folder from the root, such as
    /// `node_modules/b/node_modules/a`.
    pub path: String,
    /// The package's name: what follows the last `node_modules/` of its path.
    pub name: String,
    /// The package's `version`, as the lock file gives it.
    pub version: String,
    /// The package's `license`, as the lock file gives it, or nothing.
    pub license: Option<String>,
}

/// The licenses that the list of `file` allows: the strings of the array that follows `key`,
/// which starts on the line `key = [` and ends at the next line that is `]` alone, with one string
/// on each line between, as `"MIT",`, beside empty lines and lines that start with `#`. Each line
/// is read without the whitespace around it.
///
/// # Errors
///
/// Fails, with why, where `file` can't be read, where it holds no line `key = [`, or no line `]`
/// after it, and where a line between is none of those that it reads.
pub fn list_of(root: &Path, file: &str, key: &str) -> Result<BTreeSet<String>, String> {
    let text = fs::read_to_string(root.join(file)).map_err(|error| error.to_string())?;
    let opens = format!("{key} = [");
    let from = text
        .lines()
        .position(|line| line.trim() == opens)
        .ok_or_else(|| format!("no line `{opens}`"))?;
    let mut list = BTreeSet::new();
    for line in text.lines().skip(from + 1) {
        let line = line.trim();
        if line == "]" {
            return Ok(list);
        }
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let license = line
            .strip_prefix('"')
            .and_then(|rest| rest.strip_suffix("\","))
            .ok_or_else(|| format!("`{line}` is no license of the list `{key}`"))?;
        list.insert(license.to_owned());
    }
    Err(format!("the list `{key}` has no end"))
}

/// The file of the rule CODE-11, from the root.
const RULE: &str = "docs/standards/code.md";

/// The lock file of the window's packages, from the root.
pub const LOCK: &str = "package-lock.json";

/// The licenses that the rule CODE-11 lists for a dependency: in [`RULE`], what
/// stands between `is under a license of this list: ` and the next `.` followed by a space, cut
/// at each `, ` and at ` and `.
///
/// # Errors
///
/// Fails, with why, where the file can't be read, or holds no such text.
pub fn list_of_the_rule(root: &Path) -> Result<BTreeSet<String>, String> {
    let text = fs::read_to_string(root.join(RULE)).map_err(|error| error.to_string())?;
    let opens = "is under a license of this list: ";
    let from = text
        .find(opens)
        .ok_or_else(|| format!("no text `{opens}`"))?
        + opens.len();
    let rest = &text[from..];
    let ends = rest
        .find(". ")
        .ok_or_else(|| "the list of CODE-11 has no end".to_owned())?;
    Ok(rest[..ends]
        .replace(" and ", ", ")
        .split(", ")
        .map(str::to_owned)
        .collect())
}

/// The packages of [`LOCK`] that the file doesn't mark `"dev": true`, but for the repository's
/// own, whose path is empty.
///
/// # Errors
///
/// Fails, with why, where the file can't be read, where it is no JSON or holds no object
/// `packages`, and where a package of it has no `version` that is a text.
pub fn packages(root: &Path) -> Result<Vec<Package>, String> {
    let text = fs::read_to_string(root.join(LOCK)).map_err(|error| error.to_string())?;
    let lock: Value = serde_json::from_str(&text).map_err(|error| error.to_string())?;
    let held = lock["packages"]
        .as_object()
        .ok_or_else(|| "no `packages`".to_owned())?;
    let mut packages = Vec::new();
    for (path, package) in held {
        // The entry with no path is the repository's own package.
        if path.is_empty() || package["dev"] == Value::Bool(true) {
            continue;
        }
        let name = path
            .rsplit("node_modules/")
            .next()
            .unwrap_or(path)
            .to_owned();
        let version = package["version"]
            .as_str()
            .ok_or_else(|| format!("{path} has no version"))?;
        packages.push(Package {
            path: path.clone(),
            name,
            version: version.to_owned(),
            license: package["license"].as_str().map(str::to_owned),
        });
    }
    Ok(packages)
}

/// Whether `expression` is a license of `list`, or a choice between licenses of which one is:
/// identifiers joined by ` OR `, with or without a `(` before the first and a `)` after the
/// last. An identifier is a text of ASCII letters, digits, `.`, `-` and `+`, so an expression
/// with any other text among its identifiers, such as another bracket or ` AND `, is refused.
pub(crate) fn allowed(expression: &str, list: &BTreeSet<String>) -> bool {
    let choices = expression
        .strip_prefix('(')
        .and_then(|rest| rest.strip_suffix(')'))
        .unwrap_or(expression);
    let licenses: Vec<&str> = choices.split(" OR ").collect();
    let identifier = |license: &&str| {
        !license.is_empty()
            && license
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || b".-+".contains(&byte))
    };
    licenses.iter().all(identifier) && licenses.iter().any(|license| list.contains(*license))
}

/// Checks the lists and the window's packages, and gives each failure.
///
/// It reads three lists: CODE-11's own in [`RULE`], as [`list_of_the_rule`] says, the list
/// `allow` of `deny.toml` and the list `accepted` of `about.toml`, as [`list_of`] says. It fails
/// on each of the three that can't be read, at its file, with why. Where one of them can't be
/// read, it compares no list with another, and checks no package and no part of [`CARRIED`].
/// Where all three are read, it fails where the list of `deny.toml` is not the list of CODE-11,
/// where the list of `about.toml` is not the list of `deny.toml`, where [`LOCK`] can't be read
/// as [`packages`] says, for each package of [`packages`] whose `license` is missing or is no
/// license or choice of licenses that [`allowed`] reads as on the list of `deny.toml`, and for
/// each part of [`CARRIED`] as [`carried_off_the_list`] says, against the list of `deny.toml`.
///
/// Where CODE-11's own list is read, whether the other two are read or not, it fails where the
/// repository's files can't be found, as [`walk::files`] says, and otherwise for the parts of
/// others that the window holds as its own files, [`OWN`], as [`own::check`] says, against
/// CODE-11's list. It then fails where [`bundled::LIST`] can't be read as [`bundled::read`]
/// says, where [`LOCK`] can't be read, and otherwise for the parts that the build puts into the
/// window's bundle, as [`bundled::check`] says, against CODE-11's list.
pub fn check(root: &Path) -> Vec<Failure> {
    let mut failures = check_against(root, &CARRIED);
    if let Ok(list) = list_of_the_rule(root) {
        match walk::files(root) {
            Ok(files) => {
                failures.extend(own::check(&OWN, &files, &list));
                failures.extend(check_bundled(root, &files, &list));
            }
            Err(failure) => failures.push(failure),
        }
    }
    failures
}

/// The failures of the parts that the build puts into the window's bundle, as [`check`] says,
/// against `files`, the repository's files, and `list`, CODE-11's.
fn check_bundled(root: &Path, files: &[String], list: &BTreeSet<String>) -> Vec<Failure> {
    let parts = match bundled::read(root) {
        Ok(parts) => parts,
        Err(error) => return vec![Failure::file(bundled::LIST, error)],
    };
    match fs::read_to_string(root.join(LOCK)) {
        Ok(lock) => bundled::check(&parts, files, &lock, list),
        Err(error) => vec![Failure::file(LOCK, error.to_string())],
    }
}

/// The part of [`check`] that the second paragraph of its doc says, of the three lists, the
/// window's packages and the parts that a crate carries, with `carried` in the place of
/// [`CARRIED`].
fn check_against(root: &Path, carried: &[Carried]) -> Vec<Failure> {
    let mut failures = Vec::new();
    let lists = (
        list_of_the_rule(root),
        list_of(root, "deny.toml", "allow"),
        list_of(root, "about.toml", "accepted"),
    );
    let list = match lists {
        (Ok(rule), Ok(deny), Ok(about)) => {
            if deny != rule {
                failures.push(Failure::file(
                    "deny.toml",
                    format!("the list `allow` is not the list of CODE-11: {deny:?} and {rule:?}"),
                ));
            }
            if about != deny {
                failures.push(Failure::file(
                    "about.toml",
                    format!(
                        "the list `accepted` is not deny.toml's `allow`: {about:?} and {deny:?}"
                    ),
                ));
            }
            deny
        }
        (rule, deny, about) => {
            let unread = [
                (RULE, rule.err()),
                ("deny.toml", deny.err()),
                ("about.toml", about.err()),
            ];
            failures.extend(
                unread
                    .into_iter()
                    .filter_map(|(file, error)| error.map(|error| Failure::file(file, error))),
            );
            return failures;
        }
    };
    match packages(root) {
        Ok(packages) => {
            for package in packages {
                match &package.license {
                    Some(license) if allowed(license, &list) => {}
                    Some(license) => failures.push(Failure::file(
                        LOCK,
                        format!(
                            "{} {} is under `{license}`, which is not on the list of CODE-11",
                            package.name, package.version
                        ),
                    )),
                    None => failures.push(Failure::file(
                        LOCK,
                        format!("{} {} names no license", package.name, package.version),
                    )),
                }
            }
        }
        Err(error) => failures.push(Failure::file(LOCK, error)),
    }
    failures.extend(carried_off_the_list(carried, &list));
    failures
}

/// A failure for each of `carried` whose `license` is no license or choice of licenses that
/// [`allowed`] reads as on `list`.
fn carried_off_the_list(carried: &[Carried], list: &BTreeSet<String>) -> Vec<Failure> {
    carried
        .iter()
        .filter(|part| !allowed(part.license, list))
        .map(|part| {
            Failure::file(
                "xtask/src/notices/carried.rs",
                format!(
                    "{}, which {} carries, is under `{}`, which is not on the list of CODE-11",
                    part.part, part.carrier, part.license
                ),
            )
        })
        .collect()
}

#[cfg(test)]
mod tests;
