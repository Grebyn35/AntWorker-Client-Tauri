//! The licenses of the window's packages (CODE-11), and the lists that the tools of the
//! licenses read.
//!
//! The crates' licenses are `cargo deny`'s to check, against the list in `deny.toml`. This
//! check holds that list to the rule's own, holds `about.toml`'s list to it, and checks against
//! it the packages whose code may reach the window's bundle, the parts that a crate carries
//! under a license of their own, as `xtask/src/notices/carried.rs` lists them, and the parts of
//! others that the window holds as its own files, as `xtask/src/notices/own/parts.rs` lists
//! them.

use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

use serde_json::Value;

use crate::failure::Failure;
use crate::notices::carried::{CARRIED, Carried};
use crate::notices::own::{self, OWN};
use crate::walk;

/// A package of `package-lock.json` whose code may reach the window's bundle: one that the
/// file doesn't mark `"dev": true`. The build of the window fails where its bundle holds code
/// of any other, as `vite.config.ts` says.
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
/// Fails where `file` can't be read, where it holds no line `key = [`, or no line `]` after it,
/// and where a line between is none of those that it reads.
pub fn list_of(root: &Path, file: &str, key: &str) -> Result<BTreeSet<String>, String> {
    let text = fs::read_to_string(root.join(file)).map_err(|error| format!("{file}: {error}"))?;
    let opens = format!("{key} = [");
    let from = text
        .lines()
        .position(|line| line.trim() == opens)
        .ok_or_else(|| format!("{file}: no line `{opens}`"))?;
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

/// The licenses that the rule CODE-11 lists for a dependency: in `docs/standards/code.md`, what
/// stands between `is under a license of this list: ` and the next `.` followed by a space, cut
/// at each `, ` and at ` and `.
///
/// # Errors
///
/// Fails where the file can't be read, or holds no such text.
pub fn list_of_the_rule(root: &Path) -> Result<BTreeSet<String>, String> {
    let file = "docs/standards/code.md";
    let text = fs::read_to_string(root.join(file)).map_err(|error| format!("{file}: {error}"))?;
    let opens = "is under a license of this list: ";
    let from = text
        .find(opens)
        .ok_or_else(|| format!("{file}: no text `{opens}`"))?
        + opens.len();
    let rest = &text[from..];
    let ends = rest
        .find(". ")
        .ok_or_else(|| format!("{file}: the list of CODE-11 has no end"))?;
    Ok(rest[..ends]
        .replace(" and ", ", ")
        .split(", ")
        .map(str::to_owned)
        .collect())
}

/// The packages of `package-lock.json` that the file doesn't mark `"dev": true`, but for the
/// repository's own, whose path is empty.
///
/// # Errors
///
/// Fails where the file can't be read, where it is no JSON or holds no object `packages`, and
/// where a package of it has no `version` that is a text.
pub fn packages(root: &Path) -> Result<Vec<Package>, String> {
    let file = "package-lock.json";
    let text = fs::read_to_string(root.join(file)).map_err(|error| format!("{file}: {error}"))?;
    let lock: Value = serde_json::from_str(&text).map_err(|error| format!("{file}: {error}"))?;
    let held = lock["packages"]
        .as_object()
        .ok_or_else(|| format!("{file}: no `packages`"))?;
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
            .ok_or_else(|| format!("{file}: {path} has no version"))?;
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
/// It fails where a list can't be read, as [`list_of_the_rule`] and [`list_of`] say, and then
/// checks no package. Otherwise it fails where the list of `deny.toml` is not the list of
/// CODE-11, where the list of `about.toml` is not the list of `deny.toml`, where
/// `package-lock.json` can't be read as [`packages`] says, for each package of [`packages`]
/// whose `license` is missing or is no license or choice of licenses that [`allowed`] reads as on
/// the list, for each part of [`CARRIED`] as [`carried_off_the_list`] says, and for the parts of
/// others that the window holds as its own files, [`OWN`], as [`own::check`] says, where the list
/// and the repository's files ([`walk::files`]) can be read.
pub fn check(root: &Path) -> Vec<Failure> {
    let mut failures = check_against(root, &CARRIED);
    if let Ok(list) = list_of_the_rule(root) {
        match walk::files(root) {
            Ok(files) => failures.extend(own::check(&OWN, &files, &list)),
            Err(failure) => failures.push(failure),
        }
    }
    failures
}

/// The check of [`check`], with `carried` for the parts that a crate carries.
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
                ("docs/standards/code.md", rule.err()),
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
    let lock = "package-lock.json";
    match packages(root) {
        Ok(packages) => {
            for package in packages {
                match &package.license {
                    Some(license) if allowed(license, &list) => {}
                    Some(license) => failures.push(Failure::file(
                        lock,
                        format!(
                            "{} {} is under `{license}`, which is not on the list of CODE-11",
                            package.name, package.version
                        ),
                    )),
                    None => failures.push(Failure::file(
                        lock,
                        format!("{} {} names no license", package.name, package.version),
                    )),
                }
            }
        }
        Err(error) => failures.push(Failure::file(lock, error)),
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
mod tests {
    use super::*;
    use crate::fixture::Tree;

    /// A repository's directory with the three lists and a lock file.
    fn repository(rule: &str, deny: &str, about: &str, lock: &str) -> Tree {
        let root = Tree::empty();
        root.write(
            "docs/standards/code.md",
            &format!(
                "### CODE-11 Licenses\nEach part is under a license of this list: {rule}. A typeface may also be under OFL-1.1.\n"
            ),
        )
        .write("deny.toml", &format!("[licenses]\nallow = [\n{deny}]\n"))
        .write("about.toml", &format!("accepted = [\n{about}]\n"))
        .write("package-lock.json", lock);
        root
    }

    const TWO: &str = "    \"MIT\",\n    \"Apache-2.0\",\n";
    const NO_PACKAGES: &str = r#"{"packages": {"": {}}}"#;

    /// A part that the crate `w` carries, under `license`.
    fn carried(license: &'static str) -> Carried {
        Carried {
            part: "w.lib, the part of w",
            carrier: "w",
            version: "1.0.0",
            license,
            source: "w's own page",
            file: "licenses/w.txt",
        }
    }

    #[test]
    fn code_11_a_part_that_a_crate_carries_under_a_license_off_the_list_fails() {
        let root = repository("MIT and Apache-2.0", TWO, TWO, NO_PACKAGES);

        let failures = check_against(root.root(), &[carried("GPL-3.0"), carried("MIT")]);

        assert_eq!(failures.len(), 1, "{failures:?}");
        let failure = format!("{:?}", failures[0]);
        assert!(failure.contains("w.lib, the part of w"), "{failure}");
        assert!(failure.contains("GPL-3.0"), "{failure}");
    }

    #[test]
    fn code_11_lists_that_agree_and_packages_on_the_list_pass() {
        let lock = r#"{"packages": {"": {}, "node_modules/a": {"version": "1.0.0", "license": "MIT"},
            "node_modules/b": {"version": "2.0.0", "license": "(GPL-3.0 OR Apache-2.0)"},
            "node_modules/c": {"version": "3.0.0", "license": "GPL-3.0", "dev": true}}}"#;
        let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

        assert_eq!(check_against(root.root(), &[]), Vec::new());
    }

    #[test]
    fn code_11_a_package_under_a_license_off_the_list_fails() {
        let lock = r#"{"packages": {"": {}, "node_modules/a": {"version": "1.0.0", "license": "GPL-3.0"}}}"#;
        let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

        let failures = check_against(root.root(), &[]);

        assert_eq!(failures.len(), 1);
        assert!(
            failures[0].message.contains("a 1.0.0 is under `GPL-3.0`"),
            "{failures:?}"
        );
    }

    #[test]
    fn code_11_a_package_that_names_no_license_fails() {
        let lock = r#"{"packages": {"": {}, "node_modules/@scope/a": {"version": "1.0.0"}}}"#;
        let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

        let failures = check_against(root.root(), &[]);

        assert_eq!(
            failures,
            [Failure::file(
                "package-lock.json",
                "@scope/a 1.0.0 names no license"
            )]
        );
    }

    #[test]
    fn code_11_a_license_that_only_holds_a_listed_one_in_its_name_fails() {
        let lock = r#"{"packages": {"": {}, "node_modules/a": {"version": "1.0.0", "license": "MIT AND GPL-3.0"},
            "node_modules/b": {"version": "1.0.0", "license": "MIT-0"}}}"#;
        let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

        assert_eq!(check_against(root.root(), &[]).len(), 2);
    }

    #[test]
    fn code_11_brackets_that_enclose_less_than_the_whole_or_what_is_no_identifier_fail() {
        let lock = r#"{"packages": {"": {},
            "node_modules/a": {"version": "1.0.0", "license": "(Apache-2.0 OR MIT) AND (GPL-3.0 OR AGPL-3.0)"},
            "node_modules/b": {"version": "1.0.0", "license": "MIT OR (GPL-3.0)"},
            "node_modules/c": {"version": "1.0.0", "license": "((MIT))"},
            "node_modules/d": {"version": "1.0.0", "license": "MIT OR GPL-3.0 WITH Classpath-exception-2.0"},
            "node_modules/e": {"version": "1.0.0", "license": "(MIT OR GPL-3.0"}}}"#;
        let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

        let failures = check_against(root.root(), &[]);

        assert_eq!(failures.len(), 5, "{failures:?}");
        let allowed_too = r#"{"packages": {"": {},
            "node_modules/a": {"version": "1.0.0", "license": "(GPL-3.0 OR MIT)"},
            "node_modules/b": {"version": "1.0.0", "license": "GPL-2.0+ OR Apache-2.0"}}}"#;
        let root = repository("MIT and Apache-2.0", TWO, TWO, allowed_too);
        assert_eq!(check_against(root.root(), &[]), Vec::new());
    }

    #[test]
    fn code_11_a_list_of_a_tool_that_is_not_the_rules_fails() {
        let more = "    \"MIT\",\n    \"Apache-2.0\",\n    \"GPL-3.0\",\n";
        let root = repository("MIT and Apache-2.0", more, TWO, NO_PACKAGES);

        let failures = check_against(root.root(), &[]);

        assert_eq!(failures.len(), 2, "{failures:?}");
        assert!(
            failures[0]
                .to_string()
                .starts_with("deny.toml: the list `allow` is not the list of CODE-11")
        );
        assert!(
            failures[1]
                .to_string()
                .starts_with("about.toml: the list `accepted` is not deny.toml's `allow`")
        );
    }
}
