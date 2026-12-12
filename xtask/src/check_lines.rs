//! `check-lines`: a file of code or of tests has fewer than 500 lines (CODE-08).

use std::fs;
use std::path::Path;

use crate::failure::Failure;
use crate::{types, walk};

/// The number of lines that a file reaches only by breaking the rule.
pub const LINES: usize = 500;

/// The directories whose files the check reads.
const DIRS: [&str; 4] = ["src/", "src-tauri/", "tests/", "xtask/"];

/// The files, directly in the root, that the check reads.
const FILES: [&str; 1] = ["vite.config.ts"];

/// The endings of the names of the files that the check reads under [`DIRS`].
const ENDINGS: [&str; 4] = [".rs", ".ts", ".tsx", ".css"];

/// Fails where [`walk::files`] fails, with that failure alone, and otherwise on each file of
/// [`FILES`], and each file whose name ends with one of [`ENDINGS`] under one of [`DIRS`], as
/// [`walk::files`] finds them, that can't be read or has [`LINES`] lines or more. It reads no
/// file of the types that are made from the copy of the contract, under [`types::RUST_DIR`] or
/// [`types::TYPESCRIPT_DIR`], which a tool generates, and which no rule of code.md holds but
/// CODE-02 and CODE-04. A line is what
/// ends with a line feed, and the text after the last line feed where there is any: a file of 499
/// lines that ends with a line feed passes, and one of 499 lines and a 500th without one fails.
pub fn check(root: &Path) -> Vec<Failure> {
    let files = match walk::files(root) {
        Ok(files) => files,
        Err(failure) => return vec![failure],
    };
    let mut failures = Vec::new();
    for path in files {
        let generated =
            path.starts_with(types::RUST_DIR) || path.starts_with(types::TYPESCRIPT_DIR);
        let read = FILES.contains(&path.as_str())
            || (DIRS.iter().any(|dir| path.starts_with(dir))
                && ENDINGS.iter().any(|ending| path.ends_with(ending))
                && !generated);
        if !read {
            continue;
        }
        let bytes = match fs::read(root.join(&path)) {
            Ok(bytes) => bytes,
            Err(error) => {
                failures.push(Failure::file(&path, format!("can't be read: {error}")));
                continue;
            }
        };
        let lines = count_lines(&bytes);
        if lines >= LINES {
            failures.push(Failure::file(
                &path,
                format!(
                    "{lines} lines: a file of code or of tests has fewer than {LINES} (CODE-08)"
                ),
            ));
        }
    }
    failures
}

/// The number of lines of `bytes`: its line feeds, and one more where text follows the last.
fn count_lines(bytes: &[u8]) -> usize {
    let feeds = bytes.iter().filter(|&&b| b == b'\n').count();
    feeds + usize::from(bytes.last().is_some_and(|&b| b != b'\n'))
}

#[cfg(test)]
mod tests {
    use super::check;
    use crate::fixture::{Tree, assert_failures};

    fn lines(count: usize) -> String {
        "x\n".repeat(count)
    }

    #[test]
    fn code_08_a_file_of_499_lines_passes_and_one_of_500_fails() {
        let tree = Tree::empty();
        tree.write("src/shell/a.ts", &lines(499))
            .write("src/shell/b.ts", &lines(500));
        assert_failures(
            &check(tree.root()),
            &["src/shell/b.ts: 500 lines: a file of code or of tests has fewer than 500 (CODE-08)"],
        );
    }

    #[test]
    fn code_08_a_last_line_without_a_line_feed_counts() {
        let tree = Tree::empty();
        tree.write("xtask/src/a.rs", &format!("{}x", lines(499)));
        assert_failures(
            &check(tree.root()),
            &["xtask/src/a.rs: 500 lines: a file of code or of tests has fewer than 500 (CODE-08)"],
        );
    }

    #[test]
    fn code_08_lines_that_end_with_a_carriage_return_count_once() {
        let tree = Tree::empty();
        tree.write("tests/a.css", &"x\r\n".repeat(499))
            .write("tests/b.css", &"x\r\n".repeat(500));
        assert_failures(
            &check(tree.root()),
            &["tests/b.css: 500 lines: a file of code or of tests has fewer than 500 (CODE-08)"],
        );
    }

    #[test]
    fn code_08_empty_lines_count() {
        let tree = Tree::empty();
        tree.write("src-tauri/src/lib.rs", &"\n".repeat(500));
        assert_failures(
            &check(tree.root()),
            &[
                "src-tauri/src/lib.rs: 500 lines: a file of code or of tests has fewer than 500 (CODE-08)",
            ],
        );
    }

    #[test]
    fn code_08_the_types_of_the_contract_are_not_read() {
        let tree = Tree::empty();
        tree.write("src-tauri/src/contract/schemas.rs", &lines(500))
            .write("src/contract/schemas.ts", &lines(500))
            .write("src-tauri/src/contracts/a.rs", &lines(500));
        assert_failures(
            &check(tree.root()),
            &[
                "src-tauri/src/contracts/a.rs: 500 lines: a file of code or of tests has fewer than 500 (CODE-08)",
            ],
        );
    }

    #[test]
    fn code_08_each_place_that_the_check_reads_is_read() {
        let tree = Tree::empty();
        for path in [
            "src/main.ts",
            "src/components/button.tsx",
            "src/components/styles.css",
            "src-tauri/build.rs",
            "tests/app/lib.rs",
            "xtask/src/main.rs",
            "vite.config.ts",
        ] {
            tree.write(path, &lines(500));
        }
        let failures = check(tree.root());
        assert_eq!(failures.len(), 7, "{failures:?}");
    }

    #[test]
    fn code_08_what_a_tool_generates_and_other_files_are_not_read() {
        let tree = Tree::empty();
        for path in [
            "src-tauri/gen/schemas/a.rs",
            "src-tauri/target/debug/a.rs",
            "src-tauri/permissions/autogenerated/a.rs",
            "target/a.rs",
            "src/notes.md",
            "design/kit/bundle.css",
            "src/a.jsx",
            "other.ts",
            "other.tsx",
        ] {
            tree.write(path, &lines(600));
        }
        assert_failures(&check(tree.root()), &[]);
    }
}
