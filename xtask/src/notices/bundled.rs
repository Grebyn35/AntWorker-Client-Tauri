//! The parts of others that a package of the window's build puts into the window's bundle by
//! itself, such as the bundler's runtime, which no package of the window holds: [`LIST`] names
//! them, the repository holds the text of each one's license, and the notices of the window end
//! with it (CODE-12). The build of the window lets such a part's modules into the bundle, as
//! `vite.config.ts` says.

use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

use serde_json::Value;

use crate::failure::Failure;
use crate::licenses::{LOCK, allowed};

/// The list of the parts, from the repository's root.
pub const LIST: &str = "xtask/src/notices/bundled/parts.json";

/// A part of others that a package of the window's build puts into the window's bundle.
#[derive(Debug, PartialEq, Eq)]
pub struct Bundled {
    /// What the part is, as its block of the notices names it.
    pub part: String,
    /// The start of the name that the bundle gives each module of the part, after its first
    /// character, `\0`, as `vite.config.ts` reads it.
    pub module: String,
    /// The package of `package-lock.json` that puts the part into the bundle.
    pub carrier: String,
    /// The version of [`Bundled::carrier`] whose part's license was read.
    pub version: String,
    /// The identifier of the part's license.
    pub license: String,
    /// Where the text of the license was read.
    pub source: String,
    /// The file of the repository that holds the text, from the repository's root.
    pub text: String,
}

/// The fields of each part of [`LIST`], each a text.
const FIELDS: [&str; 7] = [
    "part", "module", "carrier", "version", "license", "source", "text",
];

/// The parts of [`LIST`] under `root`: a JSON array of objects, each with the texts of
/// [`FIELDS`], and no other field.
///
/// # Errors
///
/// Fails, with why, where the file can't be read, is no JSON, or is not such an array.
pub fn read(root: &Path) -> Result<Vec<Bundled>, String> {
    let text = fs::read_to_string(root.join(LIST)).map_err(|error| error.to_string())?;
    let list: Value = serde_json::from_str(&text).map_err(|error| error.to_string())?;
    let entries = list.as_array().ok_or("it is no array")?;
    entries
        .iter()
        .enumerate()
        .map(|(index, entry)| {
            let fields = entry
                .as_object()
                .ok_or_else(|| format!("part {index} is no object"))?;
            if let Some(other) = fields.keys().find(|key| !FIELDS.contains(&key.as_str())) {
                return Err(format!("part {index} has a field `{other}`"));
            }
            let field = |name: &str| {
                fields
                    .get(name)
                    .and_then(Value::as_str)
                    .map(str::to_owned)
                    .ok_or_else(|| format!("part {index} has no text `{name}`"))
            };
            Ok(Bundled {
                part: field("part")?,
                module: field("module")?,
                carrier: field("carrier")?,
                version: field("version")?,
                license: field("license")?,
                source: field("source")?,
                text: field("text")?,
            })
        })
        .collect()
}

/// The lines before the blocks of the parts.
const INTRODUCTION: &str = "
The license texts of parts of others that a package of the window's build puts into the
window's bundle by itself.

Each block below starts with a line that holds the part's license between two runs of four
equals signs. It names the part, the package that puts it in, and where the text was read, and
then gives the text.
";

/// `notices`, followed by [`INTRODUCTION`] and a block for each of `bundled`: its license, the
/// part, the package that puts it in with its version, where its text was read, and the text of
/// its file under `root`. Where `bundled` is empty, `notices` alone.
///
/// # Errors
///
/// Fails, naming the file, where a part's file of its text can't be read.
pub fn with_bundled(notices: &str, bundled: &[Bundled], root: &Path) -> Result<String, String> {
    if bundled.is_empty() {
        return Ok(notices.to_owned());
    }
    let mut blocks = String::new();
    for each in bundled {
        let path = root.join(&each.text);
        let text =
            fs::read_to_string(&path).map_err(|error| format!("{}: {error}", path.display()))?;
        blocks.push_str(&format!(
            "\n==== {} ====\n{}\nPut in by: {} {}\nText: {}\n\n{}\n",
            each.license, each.part, each.carrier, each.version, each.source, text
        ));
    }
    Ok(format!("{notices}{INTRODUCTION}{blocks}"))
}

/// The versions at which `lock`, the text of [`LOCK`], holds the package `name`: those of each
/// entry of its object `packages` whose path is `node_modules/` and `name`, or ends with
/// `/node_modules/` and `name`, whether the file marks it `"dev": true` or not.
///
/// # Errors
///
/// Fails, with why, where `lock` is no JSON or holds no object `packages`, and where such an
/// entry has no `version` that is a text.
fn versions_in(lock: &str, name: &str) -> Result<Vec<String>, String> {
    let lock: Value = serde_json::from_str(lock).map_err(|error| error.to_string())?;
    let held = lock["packages"]
        .as_object()
        .ok_or_else(|| "no `packages`".to_owned())?;
    let path = format!("node_modules/{name}");
    held.iter()
        .filter(|(at, _)| **at == path || at.ends_with(&format!("/{path}")))
        .map(|(at, package)| {
            package["version"]
                .as_str()
                .map(str::to_owned)
                .ok_or_else(|| format!("{at} has no version"))
        })
        .collect()
}

/// The failures of `bundled` against `list`, the licenses of CODE-11, `files`, the repository's
/// files, and `lock`, the text of [`LOCK`]:
/// - on each part whose `license` is no license or choice of licenses that [`allowed`] reads as
///   on `list`;
/// - on each part whose `text` is none of `files`;
/// - on each part whose `carrier` [`versions_in`] finds in `lock` at no version, or at another
///   version than the part's `version`, and on `lock` where [`versions_in`] fails.
pub fn check(
    bundled: &[Bundled],
    files: &[String],
    lock: &str,
    list: &BTreeSet<String>,
) -> Vec<Failure> {
    let mut failures = Vec::new();
    for each in bundled {
        if !allowed(&each.license, list) {
            failures.push(Failure::file(
                LIST,
                format!(
                    "{} is under `{}`, which is not on the list of CODE-11",
                    each.part, each.license
                ),
            ));
        }
        if !files.contains(&each.text) {
            failures.push(Failure::file(
                LIST,
                format!(
                    "{}, the text of {}, is no file of the repository",
                    each.text, each.part
                ),
            ));
        }
        match versions_in(lock, &each.carrier) {
            Ok(versions) if versions.is_empty() => failures.push(Failure::file(
                LIST,
                format!(
                    "{LOCK} holds no package {}, which puts {} in: take the part out of the list, \
                     and its text out of the repository",
                    each.carrier, each.part
                ),
            )),
            Ok(versions) => {
                let others: Vec<String> = versions
                    .into_iter()
                    .filter(|version| *version != each.version)
                    .collect();
                if !others.is_empty() {
                    failures.push(Failure::file(
                        LIST,
                        format!(
                            "the license of {} was read for {} {}, and {LOCK} holds {} {}: read \
                             the license of what that version puts into the bundle, and change \
                             the part and {} to it",
                            each.part,
                            each.carrier,
                            each.version,
                            each.carrier,
                            others.join(" and "),
                            each.text
                        ),
                    ));
                }
            }
            Err(error) => failures.push(Failure::file(LOCK, error)),
        }
    }
    failures
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::Tree;

    /// A part that the package `b` puts in at 1.0.0, whose text is in `licenses/b.txt`.
    fn part() -> Bundled {
        Bundled {
            part: "b's runtime".to_owned(),
            module: "b/runtime.js".to_owned(),
            carrier: "b".to_owned(),
            version: "1.0.0".to_owned(),
            license: "MIT".to_owned(),
            source: "b's own page".to_owned(),
            text: "licenses/b.txt".to_owned(),
        }
    }

    /// The licenses of a list of CODE-11.
    fn list() -> BTreeSet<String> {
        ["MIT", "Apache-2.0"].map(str::to_owned).into()
    }

    /// A text of [`LOCK`] whose packages are `entries`, each a path and a version, which it
    /// marks `"dev": true`.
    fn lock(entries: &[(&str, &str)]) -> String {
        let packages: Vec<String> = entries
            .iter()
            .map(|(path, version)| format!(r#""{path}": {{"version": "{version}", "dev": true}}"#))
            .collect();
        format!(
            r#"{{"packages": {{"": {{"name": "app"}}, {}}}}}"#,
            packages.join(", ")
        )
    }

    /// The repository's files, which hold the text of [`part`].
    fn held() -> Vec<String> {
        vec!["licenses/b.txt".to_owned()]
    }

    #[test]
    fn code_12_the_notices_of_the_window_end_with_the_text_of_each_part_that_the_build_puts_in() {
        let root = Tree::empty();
        root.write("licenses/b.txt", "Copyright (c) B's makers.\n");

        let with = with_bundled("The packages.\n", &[part()], root.root()).expect("the notices");

        assert_eq!(
            with,
            format!(
                "The packages.\n{INTRODUCTION}\n==== MIT ====\nb's runtime\nPut in by: b 1.0.0\n\
                 Text: b's own page\n\nCopyright (c) B's makers.\n\n"
            )
        );
        assert_eq!(
            with_bundled("The packages.\n", &[], root.root()),
            Ok("The packages.\n".to_owned())
        );
    }

    #[test]
    fn code_14_the_notices_of_the_window_fail_with_why_where_a_part_s_text_cant_be_read() {
        let root = Tree::empty();
        let why = root.text_error("licenses/b.txt");

        let error = with_bundled("The packages.\n", &[part()], root.root())
            .expect_err("a text that can't be read is refused");

        assert_eq!(
            error,
            format!("{}: {why}", root.root().join("licenses/b.txt").display())
        );
    }

    #[test]
    fn code_11_a_part_that_the_build_puts_in_off_the_list_fails() {
        let gpl = Bundled {
            license: "GPL-3.0-only".to_owned(),
            ..part()
        };
        let lock = lock(&[("node_modules/b", "1.0.0")]);

        let failures = check(&[part(), gpl], &held(), &lock, &list());

        assert_eq!(
            failures,
            [Failure::file(
                LIST,
                "b's runtime is under `GPL-3.0-only`, which is not on the list of CODE-11"
            )]
        );
    }

    #[test]
    fn code_12_a_part_whose_text_the_repository_lacks_fails() {
        let lock = lock(&[("node_modules/b", "1.0.0")]);

        let failures = check(&[part()], &[], &lock, &list());

        assert_eq!(
            failures,
            [Failure::file(
                LIST,
                "licenses/b.txt, the text of b's runtime, is no file of the repository"
            )]
        );
    }

    #[test]
    fn code_12_a_part_whose_package_the_lock_holds_at_another_version_fails() {
        // A package that the lock nests under another is held at its version too, and one whose
        // name ends with the carrier's is no package of it.
        let lock = lock(&[
            ("node_modules/b", "1.0.0"),
            ("node_modules/a/node_modules/b", "1.0.1"),
            ("node_modules/ab", "2.0.0"),
        ]);

        let failures = check(&[part()], &held(), &lock, &list());

        assert_eq!(failures.len(), 1, "{failures:?}");
        let message = &failures[0].message;
        for named in ["b 1.0.0", "b 1.0.1", "licenses/b.txt"] {
            assert!(message.contains(named), "{named}: {message}");
        }
        assert!(!message.contains("2.0.0"), "{message}");
    }

    #[test]
    fn code_12_a_part_whose_package_the_lock_doesnt_hold_fails() {
        let lock = lock(&[("node_modules/ab", "1.0.0")]);

        let failures = check(&[part()], &held(), &lock, &list());

        assert_eq!(failures.len(), 1, "{failures:?}");
        assert!(
            failures[0].message.contains("holds no package b,"),
            "{failures:?}"
        );
    }

    #[test]
    fn code_14_the_parts_fail_with_why_where_the_lock_is_no_json_or_lacks_packages_or_a_version() {
        let no_json = serde_json::from_str::<Value>(r#"{"packages": "#).expect_err("no JSON");
        let cases = [
            (r#"{"packages": "#, no_json.to_string()),
            (r#"{"lockfileVersion": 3}"#, "no `packages`".to_owned()),
            (
                r#"{"packages": {"node_modules/b": {"license": "MIT"}}}"#,
                "node_modules/b has no version".to_owned(),
            ),
        ];
        for (lock, why) in cases {
            let failures = check(&[part()], &held(), lock, &list());

            assert_eq!(failures, [Failure::file(LOCK, why)], "{lock}");
        }
    }

    #[test]
    fn code_12_a_part_passes_with_its_license_its_text_and_its_package_s_version() {
        let lock = lock(&[("node_modules/b", "1.0.0")]);

        assert_eq!(check(&[part()], &held(), &lock, &list()), []);
    }

    #[test]
    fn code_14_the_list_fails_with_why_where_a_part_lacks_a_field_or_has_another() {
        let fields = r#""part": "p", "module": "m", "carrier": "c", "version": "1", "license": "MIT", "source": "s", "text": "t""#;
        let cases = [
            ("{}".to_owned(), "it is no array"),
            ("[1]".to_owned(), "part 0 is no object"),
            (
                format!(r#"[{{{fields}, "more": "x"}}]"#),
                "part 0 has a field `more`",
            ),
            (
                format!(r#"[{{{}}}]"#, fields.replace(r#", "text": "t""#, "")),
                "part 0 has no text `text`",
            ),
            (
                format!(r#"[{{{}}}]"#, fields.replace(r#""1""#, "1")),
                "part 0 has no text `version`",
            ),
        ];
        for (text, why) in cases {
            let root = Tree::empty();
            root.write(LIST, &text);

            assert_eq!(read(root.root()), Err(why.to_owned()), "{text}");
        }
    }

    #[test]
    fn code_14_the_list_fails_with_why_where_it_cant_be_read_or_is_no_json() {
        let root = Tree::empty();
        assert_eq!(read(root.root()), Err(root.text_error(LIST)));

        root.write(LIST, "[");
        let why = serde_json::from_str::<Value>("[").expect_err("no JSON");

        assert_eq!(read(root.root()), Err(why.to_string()));
    }
}
