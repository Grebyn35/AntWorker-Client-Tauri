//! The licenses of the window's packages (CODE-11), and the lists that the tools of the
//! licenses read.
//!
//! The crates' licenses are `cargo deny`'s to check, against the list in `deny.toml`. This
//! check holds that list to the rule's own, holds `about.toml`'s list to it, and checks the
//! packages whose code may reach the window's bundle against it.

use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

use serde_json::Value;

use crate::failure::Failure;

/// A package of `package-lock.json` whose code may reach the window's bundle: one that the
/// file doesn't mark `"dev": true`. The build of the window fails where its bundle holds code
/// of any other, as `vite.config.ts` says.
pub struct Package {
    pub name: String,
    pub version: String,
    /// The package's `license`, as the lock file gives it, or nothing.
    pub license: Option<String>,
}

/// The licenses that the list of `file` allows: the strings of the array that follows `key`,
/// which starts on the line `key = [` and ends at the next `]`.
///
/// # Errors
///
/// Fails where `file` can't be read, or holds no such array.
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

/// The packages of `package-lock.json` that the file doesn't mark `"dev": true`.
///
/// # Errors
///
/// Fails where the file can't be read, or is no lock file of the form that npm writes.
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
            name,
            version: version.to_owned(),
            license: package["license"].as_str().map(str::to_owned),
        });
    }
    Ok(packages)
}

/// Whether `expression` is a license of `list`, or a choice between licenses of which one is:
/// identifiers joined by ` OR `, with or without one pair of brackets around the whole.
fn allowed(expression: &str, list: &BTreeSet<String>) -> bool {
    let choices = expression
        .strip_prefix('(')
        .and_then(|rest| rest.strip_suffix(')'))
        .unwrap_or(expression);
    choices.split(" OR ").any(|license| list.contains(license))
}

/// Checks the lists and the window's packages, and gives each failure.
///
/// It fails where the list of `deny.toml` is not the list of CODE-11, where the list of
/// `about.toml` is not the list of `deny.toml`, and for each package of [`packages`] whose
/// `license` is missing or is no license or choice of licenses that [`allowed`] reads as on the
/// list.
pub fn check(root: &Path) -> Vec<Failure> {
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
    failures
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A repository's directory with the three lists and a lock file.
    fn repository(rule: &str, deny: &str, about: &str, lock: &str) -> tempfile::TempDir {
        let root = tempfile::tempdir().expect("a temporary directory");
        fs::create_dir_all(root.path().join("docs/standards")).expect("a directory");
        let rule = format!(
            "### CODE-11 Licenses\nEach part is under a license of this list: {rule}. A typeface may also be under OFL-1.1.\n"
        );
        fs::write(root.path().join("docs/standards/code.md"), rule).expect("a file");
        fs::write(
            root.path().join("deny.toml"),
            format!("[licenses]\nallow = [\n{deny}]\n"),
        )
        .expect("a file");
        fs::write(
            root.path().join("about.toml"),
            format!("accepted = [\n{about}]\n"),
        )
        .expect("a file");
        fs::write(root.path().join("package-lock.json"), lock).expect("a file");
        root
    }

    const TWO: &str = "    \"MIT\",\n    \"Apache-2.0\",\n";
    const NO_PACKAGES: &str = r#"{"packages": {"": {}}}"#;

    #[test]
    fn code_11_lists_that_agree_and_packages_on_the_list_pass() {
        let lock = r#"{"packages": {"": {}, "node_modules/a": {"version": "1.0.0", "license": "MIT"},
            "node_modules/b": {"version": "2.0.0", "license": "(GPL-3.0 OR Apache-2.0)"},
            "node_modules/c": {"version": "3.0.0", "license": "GPL-3.0", "dev": true}}}"#;
        let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

        assert_eq!(check(root.path()), Vec::new());
    }

    #[test]
    fn code_11_a_package_under_a_license_off_the_list_fails() {
        let lock = r#"{"packages": {"": {}, "node_modules/a": {"version": "1.0.0", "license": "GPL-3.0"}}}"#;
        let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

        let failures = check(root.path());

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

        let failures = check(root.path());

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

        assert_eq!(check(root.path()).len(), 2);
    }

    #[test]
    fn code_11_a_list_of_a_tool_that_is_not_the_rules_fails() {
        let more = "    \"MIT\",\n    \"Apache-2.0\",\n    \"GPL-3.0\",\n";
        let root = repository("MIT and Apache-2.0", more, TWO, NO_PACKAGES);

        let failures = check(root.path());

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
