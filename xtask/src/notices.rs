//! Writes the license notices of what the app is built from (CODE-12), into `target/notices/`,
//! which the build of an installer puts into the app.
//!
//! `shell.txt` holds the license texts of the crates, as `cargo about` writes them through
//! `about.hbs`, and the task fails where it holds one of [`PLACEHOLDERS`], a text that a
//! license's standard text holds in place of a crate's line of copyright. `window.txt` holds
//! those of the packages whose code may reach the window's bundle, from the files of each
//! package's own folder, the path that `package-lock.json` gives it: the build of the window
//! fails where its bundle holds code of any other package, but of a part that a package of the
//! build puts in and that `xtask/src/notices/bundled/parts.json` lists, as `vite.config.ts` says.
//!
//! `shell.txt` ends with the license texts of the parts that a crate carries under a license of
//! their own, which the repository holds, as [`carried`] says, and `window.txt` with those of the
//! parts of others that the window holds as its own files, as [`own`] says, and then with those
//! of the parts that a package of the window's build puts into the bundle, as [`bundled`] says.
//!
//! On Linux, the task also writes the notices of what the `.AppImage` carries of others' but what
//! `shell.txt` and `window.txt` hold the notices of, as [`appimage`] says.

use std::fs;
use std::path::Path;
use std::process::Command;

use crate::licenses::{LOCK, packages};

pub mod appimage;
pub mod bundled;
pub mod carried;
pub mod own;

/// Writes the two files, and on Linux those of [`appimage::write`].
///
/// # Errors
///
/// Fails, with what failed, where `target/notices/` can't be made, where `cargo about` can't run
/// or fails, where `shell.txt` can't be read, where the parts that a crate carries can't be added
/// to it, as [`carried::with_carried`] says, where it then holds a text of [`PLACEHOLDERS`], as
/// [`without_placeholders`] says, or can't be written again, where [`LOCK`] can't be read as
/// [`packages`] says, where a package's folder can't be read, where a file of a license's text in
/// it, as [`of_the_window`] reads one, can't be read as text, where the window's own parts can't
/// be added to its notices, as [`own::with_own`] says, where [`bundled::LIST`] can't be read as
/// [`bundled::read`] says, where the parts that the build puts in can't be added to the notices,
/// as [`bundled::with_bundled`] says, where `window.txt` can't be written, and, on Linux, where
/// [`appimage::write`] fails.
pub fn write(root: &Path, _arguments: &[String]) -> Result<(), String> {
    let directory = root.join("target").join("notices");
    fs::create_dir_all(&directory).map_err(|error| format!("{}: {error}", directory.display()))?;
    let shell = directory.join("shell.txt");
    let status = Command::new("cargo")
        .args(["about", "generate", "--locked", "--fail", "--manifest-path"])
        .arg(root.join("src-tauri").join("Cargo.toml"))
        .arg("--config")
        .arg(root.join("about.toml"))
        .arg("--output-file")
        .arg(&shell)
        .arg(root.join("about.hbs"))
        .current_dir(root)
        .status()
        .map_err(|error| format!("cargo about: {error}"))?;
    if !status.success() {
        return Err(format!("cargo about failed: {status}"));
    }
    let crates =
        fs::read_to_string(&shell).map_err(|error| format!("{}: {error}", shell.display()))?;
    let parts = bundled::read(root).map_err(|error| format!("{}: {error}", bundled::LIST))?;
    write_texts(
        root,
        &directory,
        &crates,
        &carried::CARRIED,
        &own::OWN,
        &parts,
    )?;
    if cfg!(target_os = "linux") {
        appimage::write(root, &directory)?;
    }
    Ok(())
}

/// Writes `shell.txt` into `directory` again, from `crates`, the notices of the crates that
/// `cargo about` wrote there, with the parts of `carried`, and then `window.txt`, with the
/// notices of the window's packages, the parts of `own`, and the parts that the build puts in,
/// `parts`.
///
/// # Errors
///
/// Fails, with what failed, where the parts that a crate carries can't be added to `crates`, as
/// [`carried::with_carried`] says, where they then hold a text of [`PLACEHOLDERS`], as
/// [`without_placeholders`] says, where `shell.txt` can't be written again, where [`LOCK`] can't be
/// read as [`packages`] says, where a package's folder can't be read, where a file of a license's
/// text in it, as [`of_the_window`] reads one, can't be read as text, where the window's own parts
/// can't be added to its notices, as [`own::with_own`] says, where the parts that the build puts in
/// can't be added to them, as [`bundled::with_bundled`] says, and where `window.txt` can't be
/// written.
fn write_texts(
    root: &Path,
    directory: &Path,
    crates: &str,
    carried: &[carried::Carried],
    own: &[own::Own],
    parts: &[bundled::Bundled],
) -> Result<(), String> {
    let shell = directory.join("shell.txt");
    carried::with_carried(crates, carried, root)
        .and_then(|notices| {
            without_placeholders(&notices)?;
            fs::write(&shell, notices).map_err(|error| error.to_string())
        })
        .map_err(|error| format!("{}: {error}", shell.display()))?;
    let notices = of_the_window(root)?;
    let notices = bundled::with_bundled(&own::with_own(&notices, own, root)?, parts, root)?;
    let window = directory.join("window.txt");
    fs::write(&window, notices).map_err(|error| format!("{}: {error}", window.display()))?;
    Ok(())
}

/// The notices of the window's packages: for each, its name, its version and its license, and
/// then each file of its folder whose name starts with `LICENSE`, `LICENCE`, `COPYING` or
/// `NOTICE`, in any case, in the order of the names. A package whose folder holds no such file
/// gets [`NO_TEXT`] in their place: the build of the window fails where its bundle holds a
/// module of such a package, as `vite.config.ts` says.
fn of_the_window(root: &Path) -> Result<String, String> {
    let mut notices = String::from(
        "The license texts of the packages that the window is built from.\n\nEach block below starts with a line that holds a package's name and version between two runs\nof four equals signs, and gives the package's license and then its files of license texts and\nnotices. The source of each package is had from https://www.npmjs.com/package/ and the\npackage's name.\n",
    );
    for package in packages(root).map_err(|error| format!("{LOCK}: {error}"))? {
        let directory = root.join(&package.path);
        let mut files = Vec::new();
        let entries = fs::read_dir(&directory)
            .map_err(|error| format!("{}: {error}", directory.display()))?;
        for entry in entries {
            let entry = entry.map_err(|error| format!("{}: {error}", directory.display()))?;
            let name = entry.file_name().to_string_lossy().into_owned();
            let upper = name.to_uppercase();
            if ["LICENSE", "LICENCE", "COPYING", "NOTICE"]
                .iter()
                .any(|starts| upper.starts_with(starts))
            {
                files.push((name, entry.path()));
            }
        }
        files.sort();
        notices.push_str(&format!(
            "\n==== {} {} ====\nLicense: {}\n",
            package.name,
            package.version,
            package.license.as_deref().unwrap_or("none named")
        ));
        if files.is_empty() {
            notices.push_str(NO_TEXT);
        }
        for (name, path) in files {
            let text = fs::read_to_string(&path)
                .map_err(|error| format!("{}: {error}", path.display()))?;
            notices.push_str(&format!("\n---- {name} ----\n{text}\n"));
        }
    }
    Ok(notices)
}

/// What the notices say of a package whose folder holds no file of a license's text.
const NO_TEXT: &str =
    "\nThe package holds no file of a license's text, and the app holds no code of it.\n";

/// The texts that stand in a license's standard text, as `cargo about` gives it, where a crate's
/// own text holds its line of copyright: of the licenses of `about.toml`'s list, in the texts of
/// MIT, BSD-2-Clause, BSD-3-Clause and ISC, and in 0BSD's, whose line is `Copyright (C) YEAR by
/// AUTHOR EMAIL`. `cargo about` gives a license's standard text where it takes no file of the
/// crate's for that license, as `about.toml` says.
const PLACEHOLDERS: [&str; 4] = [
    "<year>",
    "<copyright holders>",
    "<owner>",
    "YEAR by AUTHOR EMAIL",
];

/// Fails where `notices` holds one of [`PLACEHOLDERS`]. It names each part of `notices` that holds
/// one, cut before each line that starts with `==== `, but for the first line of `notices`: by the
/// part's first line, by the lines that start with two spaces right after its first line
/// `Crates:`, and by the placeholders that it holds.
fn without_placeholders(notices: &str) -> Result<(), String> {
    let mut refused = Vec::new();
    for (index, block) in notices.split("\n==== ").enumerate() {
        let held: Vec<&str> = PLACEHOLDERS
            .into_iter()
            .filter(|placeholder| block.contains(placeholder))
            .collect();
        if held.is_empty() {
            continue;
        }
        let mut lines = block.lines();
        let first = lines.next().unwrap_or_default();
        let crates: Vec<&str> = lines
            .skip_while(|line| *line != "Crates:")
            .skip(1)
            .take_while(|line| line.starts_with("  "))
            .map(str::trim)
            .collect();
        refused.push(format!(
            "`{}{first}`, of {}, holds {}",
            if index == 0 { "" } else { "==== " },
            if crates.is_empty() {
                "no crate".to_owned()
            } else {
                crates.join(", ")
            },
            held.join(" and ")
        ));
    }
    if refused.is_empty() {
        return Ok(());
    }
    Err(format!(
        "a license's standard text stands in place of a crate's own: {}. A crate whose text \
         `cargo about` doesn't find in its package needs a clarification in `about.toml`, and \
         where it has one, the log of `cargo about` says why it was not applied",
        refused.join("; ")
    ))
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;
    use crate::fixture::Tree;

    /// What the notices say of a package whose folder holds no file of a license's text.
    const NO_LICENSE_TEXT: &str =
        "\nThe package holds no file of a license's text, and the app holds no code of it.\n";

    /// What `notices` hold after the first `header`, up to the next line that starts with
    /// `==== `: the rest of the block of the package that `header` names.
    fn block_of<'a>(notices: &'a str, header: &str) -> &'a str {
        let (_, after) = notices
            .split_once(header)
            .unwrap_or_else(|| panic!("the notices hold {header}"));
        after.split("\n==== ").next().unwrap_or_default()
    }

    #[test]
    fn code_12_a_package_that_the_lock_file_nests_under_another_gives_its_own_files() {
        let root = Tree::empty();
        root.write(
            "package-lock.json",
            r#"{"packages": {"": {},
                "node_modules/a": {"version": "1.0.0", "license": "MIT"},
                "node_modules/b": {"version": "1.0.0", "license": "MIT"},
                "node_modules/b/node_modules/a": {"version": "2.0.0", "license": "ISC"}}}"#,
        )
        .write("node_modules/a/LICENSE", "the license of a 1.0.0")
        .write("node_modules/b/LICENSE", "the license of b")
        .write(
            "node_modules/b/node_modules/a/LICENSE",
            "the license of a 2.0.0",
        );

        let notices = of_the_window(root.root()).expect("the notices");

        for (block, text) in [
            ("==== a 1.0.0 ====", "the license of a 1.0.0"),
            ("==== a 2.0.0 ====", "the license of a 2.0.0"),
            ("==== b 1.0.0 ====", "the license of b"),
        ] {
            let own = block_of(&notices, block);
            assert!(own.contains(text), "{block}: {own}");
        }
    }

    #[test]
    fn code_12_a_package_that_holds_no_license_text_is_named_with_the_line_that_says_so() {
        let root = Tree::empty();
        root.write(
            "package-lock.json",
            r#"{"packages": {"": {},
                "node_modules/a": {"version": "1.0.0", "license": "MIT"},
                "node_modules/b": {"version": "2.0.0", "license": "MIT"}}}"#,
        )
        .write("node_modules/a/index.js", "")
        .write("node_modules/a/package.json", "{}")
        .write("node_modules/b/LICENSE.md", "the license of b");

        let notices = of_the_window(root.root()).expect("the notices");

        assert_eq!(
            block_of(&notices, "==== a 1.0.0 ===="),
            format!("\nLicense: MIT\n{NO_LICENSE_TEXT}")
        );
        let b = block_of(&notices, "==== b 2.0.0 ====");
        assert!(b.contains("the license of b"), "{b}");
        assert!(!b.contains(NO_LICENSE_TEXT), "{b}");
    }

    #[test]
    fn code_14_the_notices_of_the_window_fail_with_why_where_a_file_that_they_read_cant_be_read() {
        let root = Tree::empty();
        let error = root.text_error("package-lock.json");
        assert_eq!(
            of_the_window(root.root()),
            Err(format!("package-lock.json: {error}"))
        );

        root.write(
            "package-lock.json",
            r#"{"packages": {"": {}, "node_modules/a": {"version": "1.0.0", "license": "MIT"}}}"#,
        );
        let folder = root.root().join("node_modules/a");
        let error = fs::read_dir(&folder).expect_err("no folder");
        assert_eq!(
            of_the_window(root.root()),
            Err(format!("{}: {error}", folder.display()))
        );

        root.write_bytes("node_modules/a/LICENSE", b"MIT\n\xff\n");
        let error = root.text_error("node_modules/a/LICENSE");
        assert_eq!(
            of_the_window(root.root()),
            Err(format!("{}: {error}", folder.join("LICENSE").display()))
        );
    }

    /// The directory of the notices in `tree`: `target/notices/`.
    fn notices_of(tree: &Tree) -> PathBuf {
        tree.root().join("target").join("notices")
    }

    #[test]
    fn code_14_the_notices_fail_with_why_where_their_directory_cant_be_made() {
        let tree = Tree::empty();
        tree.write(
            "target/notices",
            "a file where the directory of the notices goes\n",
        );
        let directory = notices_of(&tree);
        let why = fs::create_dir_all(&directory)
            .expect_err("a file stands where the directory goes")
            .to_string();

        let written = write(tree.root(), &[]);

        assert_eq!(written, Err(format!("{}: {why}", directory.display())));
    }

    /// A tree whose lock file names no package of the window, with a directory at
    /// `target/notices/<name>`, where [`write_texts`] writes a file.
    fn notices_over_a_directory(name: &str) -> Tree {
        let tree = Tree::empty();
        tree.write("package-lock.json", r#"{"packages": {"": {}}}"#)
            .make_dir(&format!("target/notices/{name}"));
        tree
    }

    #[test]
    fn code_14_the_notices_fail_with_why_where_shell_txt_cant_be_written_again() {
        let tree = notices_over_a_directory("shell.txt");
        let directory = notices_of(&tree);
        let why = tree.write_error("target/notices/shell.txt");

        let written = write_texts(tree.root(), &directory, "The crates.\n", &[], &[], &[]);

        assert_eq!(
            written,
            Err(format!("{}: {why}", directory.join("shell.txt").display()))
        );
    }

    #[test]
    fn code_14_the_notices_fail_with_why_where_window_txt_cant_be_written() {
        let tree = notices_over_a_directory("window.txt");
        let directory = notices_of(&tree);
        let why = tree.write_error("target/notices/window.txt");

        let written = write_texts(tree.root(), &directory, "The crates.\n", &[], &[], &[]);

        assert_eq!(
            written,
            Err(format!("{}: {why}", directory.join("window.txt").display()))
        );
    }

    /// A text of the crates' notices, as `about.hbs` gives it, with a block for each `(header,
    /// crates, text)`.
    fn crates_notices(blocks: &[(&str, &str, &str)]) -> String {
        let mut notices =
            String::from("The license texts of the crates that the shell is built from.\n");
        for (header, crates, text) in blocks {
            notices.push_str(&format!(
                "\n==== {header} ====\nText: a file of the crate's\nCrates:\n{crates}\n{text}\n"
            ));
        }
        notices
    }

    #[test]
    fn code_12_the_notices_of_the_crates_fail_on_a_block_whose_text_holds_a_placeholder() {
        let notices = crates_notices(&[
            (
                "MIT",
                "  a 1.0.0\n  b 2.0.0\n",
                "Copyright (c) <year> <copyright holders>\n\nPermission is hereby granted",
            ),
            ("MIT", "  c 1.0.0\n", "Copyright (c) 2021 C's author\n"),
            (
                "BSD-3-Clause",
                "  d 0.3.0\n",
                "Copyright (c) <year> <owner>. \n\nRedistribution and use",
            ),
        ]);

        let error = without_placeholders(&notices).expect_err("the placeholders are refused");

        for named in [
            "a 1.0.0",
            "b 2.0.0",
            "d 0.3.0",
            "<year>",
            "<copyright holders>",
            "<owner>",
        ] {
            assert!(error.contains(named), "{named}: {error}");
        }
        assert!(!error.contains("c 1.0.0"), "{error}");
    }

    #[test]
    fn code_12_the_placeholder_of_the_line_of_copyright_of_each_standard_text_but_apache_s_fails() {
        // Each license of `about.toml`'s list whose standard text, as the `spdx` crate that
        // `cargo about` uses gives it, holds a placeholder in its line of copyright, with that
        // line, but Apache-2.0, whose line is in the appendix that says how to apply the license.
        for (license, line) in [
            ("MIT", "Copyright (c) <year> <copyright holders>"),
            ("BSD-2-Clause", "Copyright (c) <year> <owner> "),
            ("BSD-3-Clause", "Copyright (c) <year> <owner>. "),
            ("ISC", "Copyright <year> <owner> "),
            ("0BSD", "Copyright (C) YEAR by AUTHOR EMAIL"),
        ] {
            let notices = crates_notices(&[(license, "  g 1.0.0\n", &format!("{line}\n"))]);

            let error = without_placeholders(&notices).expect_err(license);

            assert!(error.contains("g 1.0.0"), "{license}: {error}");
        }
    }

    #[test]
    fn code_12_each_placeholder_alone_fails_the_notices_of_the_crates() {
        for placeholder in [
            "<year>",
            "<copyright holders>",
            "<owner>",
            "YEAR by AUTHOR EMAIL",
        ] {
            let notices =
                crates_notices(&[("ISC", "  e 1.0.0\n", &format!("Copyright {placeholder}\n"))]);

            let error = without_placeholders(&notices).expect_err(placeholder);

            assert!(error.contains("e 1.0.0"), "{placeholder}: {error}");
        }
    }

    #[test]
    fn code_12_the_notices_of_the_crates_pass_with_their_own_lines_and_apache_s_appendix() {
        let notices = crates_notices(&[
            ("MIT", "  c 1.0.0\n", "Copyright (c) 2021 C's author\n"),
            (
                "Apache-2.0",
                "  f 1.0.0\n",
                "APPENDIX: How to apply the Apache License to your work.\n\nCopyright [yyyy] [name of copyright owner]\n",
            ),
        ]);

        assert_eq!(without_placeholders(&notices), Ok(()));
    }
}
