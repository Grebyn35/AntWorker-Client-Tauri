//! The parts of others that the window holds as its own files, such as its typefaces: the
//! repository holds the text of each one's license, and the notices of the window's packages end
//! with it (CODE-12).

use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

use crate::failure::Failure;
use crate::licenses::allowed;

/// The file of the list, where its failures are.
const LIST: &str = "xtask/src/notices/own.rs";

/// The extensions of the files that hold a typeface.
const TYPEFACE_FILES: [&str; 4] = ["woff2", "woff", "ttf", "otf"];

/// The license that CODE-11 lets a typeface be under beside the licenses of its list.
const TYPEFACE_LICENSE: &str = "OFL-1.1";

/// The directory of the window's code, whose files of a typeface the list names.
const WINDOW: &str = "src/";

/// A part of others that the window holds as its own files.
pub struct Own {
    /// What the part is, as its block of the notices names it.
    pub part: &'static str,
    /// The files of the repository that hold the part, from the repository's root.
    pub files: &'static [&'static str],
    /// The identifier of the part's license.
    pub license: &'static str,
    /// Whether the part is a typeface, which CODE-11 lets be under `OFL-1.1` too.
    pub typeface: bool,
    /// Where the text of the license was read.
    pub source: &'static str,
    /// The file of the repository that holds the text, from the repository's root.
    pub text: &'static str,
}

/// Each part of others that the window holds as its own files.
pub const OWN: [Own; 4] = [
    Own {
        part: "Beautiful UI, at its commit 44a274e, from which the window's components take the \
               source of the button, the chip, the switch, the segmented control, the status pill \
               and the highlight that glides between rows, and the values of the tokens",
        files: &[
            "src/components/button.tsx",
            "src/components/chip.tsx",
            "src/components/glide-menu.tsx",
            "src/components/segmented-control.tsx",
            "src/components/status-pill.tsx",
            "src/components/switch.tsx",
            "src/components/tokens.css",
        ],
        license: "MIT",
        typeface: false,
        source: "the file LICENSE of https://github.com/slev12397/beautiful-ui at its commit \
                 44a274e",
        text: "src/components/licenses/beautiful-ui.txt",
    },
    Own {
        part: "HeroUI's styles, version 3.2.9, from which the stylesheets of the window's \
               components take the rules of the layout of HeroUI's parts",
        files: &[
            "src/components/css/alert-dialog.css",
            "src/components/css/alert.css",
            "src/components/css/avatar.css",
            "src/components/css/badge.css",
            "src/components/css/button.css",
            "src/components/css/checkbox.css",
            "src/components/css/close-button.css",
            "src/components/css/date-field.css",
            "src/components/css/dropdown.css",
            "src/components/css/fields.css",
            "src/components/css/header.css",
            "src/components/css/input-group.css",
            "src/components/css/input-otp.css",
            "src/components/css/kbd.css",
            "src/components/css/link.css",
            "src/components/css/list-box.css",
            "src/components/css/modal.css",
            "src/components/css/popover.css",
            "src/components/css/radio.css",
            "src/components/css/scroll-shadow.css",
            "src/components/css/search-field.css",
            "src/components/css/skeleton.css",
            "src/components/css/spinner.css",
            "src/components/css/surface.css",
            "src/components/css/table.css",
            "src/components/css/tabs.css",
            "src/components/css/text-field.css",
            "src/components/css/toast.css",
            "src/components/css/tooltip.css",
        ],
        license: "Apache-2.0",
        typeface: false,
        source: "the file LICENSE of the package @heroui/styles, version 3.2.9, of npm's registry",
        text: "src/components/licenses/heroui.txt",
    },
    Own {
        part: "Inter, version 4.001, the typeface of the window's text",
        files: &["src/components/fonts/InterVariable.woff2"],
        license: "OFL-1.1",
        typeface: true,
        source: "the file LICENSE.txt of https://github.com/rsms/inter at its tag v4.1",
        text: "src/components/licenses/inter.txt",
    },
    Own {
        part: "JetBrains Mono, the typeface of the window's code, of which the window holds the \
               characters of the Latin script alone",
        files: &["src/components/fonts/JetBrainsMono-latin.woff2"],
        license: "OFL-1.1",
        typeface: true,
        source: "the file OFL.txt of https://github.com/JetBrains/JetBrainsMono",
        text: "src/components/licenses/jetbrains-mono.txt",
    },
];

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
                LIST,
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
                LIST,
                "fonts/t.woff2, a file of t, a typeface, is no file of the repository"
            )]
        );
        assert_eq!(
            texts,
            [Failure::file(
                LIST,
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
                "the packages' notices\n{INTRODUCTION}\n==== OFL-1.1 ====\nt, a typeface\nFiles: \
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
