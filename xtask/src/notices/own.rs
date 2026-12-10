//! The parts of others that the window holds as its own files, such as its typefaces: the
//! repository holds the text of each one's license, and the notices of the window's packages end
//! with it (CODE-12).

use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

use crate::failure::Failure;
use crate::licenses::allowed;

mod parts;

pub use parts::{OWN, Own};

/// The file of the list, where its failures are.
const LIST: &str = "xtask/src/notices/own/parts.rs";

/// The extensions of the files that hold a typeface.
const TYPEFACE_FILES: [&str; 4] = ["woff2", "woff", "ttf", "otf"];

/// The license that CODE-11 lets a typeface be under beside the licenses of its list.
const TYPEFACE_LICENSE: &str = "OFL-1.1";

/// The directory of the window's code, whose files of a typeface the list names.
const WINDOW: &str = "src/";

/// The lines before the blocks of the window's own parts.
const INTRODUCTION: &str = "
The license texts of parts of others that the window holds as its own files.

Each block below starts with a line that holds the part's license between two runs of four
equals signs. It names the part, the files of the window that hold it, and where the text was
read, and then gives the text.
";

/// `notices`, followed by [`INTRODUCTION`] and a block for each of `own`: its license, the part,
/// its files, where its text was read, and the text of its file under `root`. Where `own` is
/// empty, `notices` alone.
///
/// # Errors
///
/// Fails, naming the file, where a part's file of its text can't be read.
pub fn with_own(notices: &str, own: &[Own], root: &Path) -> Result<String, String> {
    if own.is_empty() {
        return Ok(notices.to_owned());
    }
    let mut blocks = String::new();
    for each in own {
        let path = root.join(each.text);
        let text =
            fs::read_to_string(&path).map_err(|error| format!("{}: {error}", path.display()))?;
        blocks.push_str(&format!(
            "\n==== {} ====\n{}\nFiles: {}\nText: {}\n\n{}\n",
            each.license,
            each.part,
            each.files.join(", "),
            each.source,
            text
        ));
    }
    Ok(format!("{notices}{INTRODUCTION}{blocks}"))
}

/// The failures of `own` against `list`, the licenses of CODE-11's list, and `files`, the
/// repository's files:
/// - on each part whose `license` is no license or choice of licenses that [`allowed`] reads as
///   on `list`, but for a typeface's that is [`TYPEFACE_LICENSE`];
/// - on each of a part's `files` and on each part's `text` that is none of `files`;
/// - on each of `files` under [`WINDOW`] whose extension is one of [`TYPEFACE_FILES`], in any
///   case, and that no part's `files` name.
pub fn check(own: &[Own], files: &[String], list: &BTreeSet<String>) -> Vec<Failure> {
    let mut failures = Vec::new();
    for each in own {
        let typeface = each.typeface && each.license == TYPEFACE_LICENSE;
        if !typeface && !allowed(each.license, list) {
            failures.push(Failure::file(
                LIST,
                format!(
                    "{} is under `{}`, which is not on the list of CODE-11",
                    each.part, each.license
                ),
            ));
        }
        for file in each.files.iter().chain([&each.text]) {
            if !files.iter().any(|held| held == file) {
                failures.push(Failure::file(
                    LIST,
                    format!(
                        "{file}, a file of {}, is no file of the repository",
                        each.part
                    ),
                ));
            }
        }
    }
    for file in files {
        let extension = file.rsplit_once('.').map(|(_, extension)| extension);
        let typeface = extension.is_some_and(|extension| {
            TYPEFACE_FILES
                .iter()
                .any(|kind| kind.eq_ignore_ascii_case(extension))
        });
        let named = own.iter().any(|each| each.files.contains(&file.as_str()));
        if file.starts_with(WINDOW) && typeface && !named {
            failures.push(Failure::file(
                file,
                format!("a typeface that no part of the list in {LIST} names, with its license"),
            ));
        }
    }
    failures
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::Tree;

    /// The file of the list, where its failures are.
    const PARTS: &str = "xtask/src/notices/own/parts.rs";

    /// The lines before the blocks of the window's own parts.
    const BEFORE_THE_BLOCKS: &str = "
The license texts of parts of others that the window holds as its own files.

Each block below starts with a line that holds the part's license between two runs of four
equals signs. It names the part, the files of the window that hold it, and where the text was
read, and then gives the text.
";

    /// A typeface `t`, whose text is in `licenses/t.txt`.
    const TYPEFACE: Own = Own {
        part: "t, a typeface",
        files: &["fonts/t.woff2"],
        license: "OFL-1.1",
        typeface: true,
        source: "t's own page",
        text: "licenses/t.txt",
    };

    /// The licenses of a list of CODE-11.
    fn list() -> BTreeSet<String> {
        ["MIT", "Apache-2.0"].map(str::to_owned).into()
    }

    /// The repository's files, which hold each file of [`TYPEFACE`].
    fn held(more: &[&str]) -> Vec<String> {
        ["fonts/t.woff2", "licenses/t.txt"]
            .iter()
            .chain(more)
            .map(|file| (*file).to_owned())
            .collect()
    }

    #[test]
    fn code_11_a_part_off_the_list_fails_but_a_typeface_under_the_ofl() {
        let code = Own {
            part: "c, a part of code",
            typeface: false,
            ..TYPEFACE
        };
        let mit = Own {
            license: "MIT",
            ..code
        };
        let parts = [TYPEFACE, code, mit];

        let failures = check(&parts, &held(&[]), &list());

        assert_eq!(
            failures,
            [Failure::file(
                PARTS,
                "c, a part of code is under `OFL-1.1`, which is not on the list of CODE-11"
            )]
        );
    }

    #[test]
    fn code_11_a_file_of_a_part_or_its_text_that_the_repository_lacks_fails() {
        let files = ["licenses/t.txt".to_owned()];

        let failures = check(&[TYPEFACE], &files, &list());
        let texts = check(&[TYPEFACE], &["fonts/t.woff2".to_owned()], &list());

        assert_eq!(
            failures,
            [Failure::file(
                PARTS,
                "fonts/t.woff2, a file of t, a typeface, is no file of the repository"
            )]
        );
        assert_eq!(
            texts,
            [Failure::file(
                PARTS,
                "licenses/t.txt, a file of t, a typeface, is no file of the repository"
            )]
        );
    }

    #[test]
    fn code_11_a_typeface_of_the_window_that_no_part_names_fails() {
        let named = Own {
            files: &["src/fonts/t.woff2"],
            ..TYPEFACE
        };
        let files = held(&[
            "src/fonts/t.woff2",
            "src/a/u.woff2",
            "src/a/v.ttf",
            "src/a/w.otf",
            "src/a/x.woff",
            "src/a/z.WOFF2",
            "src/a/notes.txt",
            "design/kit/fonts/y.woff2",
        ]);

        let failures = check(&[named], &files, &list());

        let refused: Vec<&str> = failures
            .iter()
            .map(|failure| failure.path.as_str())
            .collect();
        assert_eq!(
            refused,
            [
                "src/a/u.woff2",
                "src/a/v.ttf",
                "src/a/w.otf",
                "src/a/x.woff",
                "src/a/z.WOFF2"
            ]
        );
    }

    #[test]
    fn code_12_the_notices_of_the_window_end_with_a_block_for_each_of_its_own_parts() {
        let root = Tree::empty();
        root.write("licenses/t.txt", "the license of t");

        let notices =
            with_own("the packages' notices\n", &[TYPEFACE], root.root()).expect("the notices");

        assert_eq!(
            notices,
            format!(
                "the packages' notices\n{BEFORE_THE_BLOCKS}\n==== OFL-1.1 ====\nt, a typeface\nFiles: \
                 fonts/t.woff2\nText: t's own page\n\nthe license of t\n"
            )
        );
    }

    #[test]
    fn code_12_a_part_whose_text_cant_be_read_fails_the_notices_with_its_file() {
        let root = Tree::empty();

        let failure = with_own("", &[TYPEFACE], root.root()).expect_err("no text");

        assert!(failure.contains("licenses/t.txt"), "{failure}");
    }

    #[test]
    fn code_12_with_no_part_the_notices_are_the_packages_alone() {
        let root = Tree::empty();

        let notices = with_own("the packages' notices\n", &[], root.root()).expect("the notices");

        assert_eq!(notices, "the packages' notices\n");
    }
}
