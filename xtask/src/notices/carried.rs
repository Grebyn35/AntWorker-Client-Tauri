//! The parts that a crate carries under a license of their own, whose text neither the crate's
//! package nor its source repository holds, so that `cargo about` gives none: the repository
//! holds the text of each, and the notices of the crates end with it (CODE-12).

use std::fs;
use std::path::Path;

/// A part that a crate carries under a license of its own.
pub struct Carried {
    /// What the part is, as its block of the notices names it.
    pub part: &'static str,
    /// The crate that carries the part.
    pub carrier: &'static str,
    /// The version of the crate whose part's license was read.
    pub version: &'static str,
    /// The identifier of the part's license.
    pub license: &'static str,
    /// Where the text of the license was read.
    pub source: &'static str,
    /// The file of the repository that holds the text, from the repository's root.
    pub file: &'static str,
}

/// Each part that a crate carries under a license of its own.
pub const CARRIED: [Carried; 1] = [Carried {
    part: "WebView2LoaderStatic.lib, the loader of Microsoft's WebView2 SDK 1.0.3800.47, which the \
           app links on Windows",
    carrier: "webview2-com-sys",
    version: "0.39.1",
    license: "BSD-3-Clause",
    source: "the file LICENSE.txt of the SDK's package, \
             https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3800.47",
    file: "src-tauri/licenses/webview2-sdk.txt",
}];

/// The lines before the blocks of the carried parts.
const INTRODUCTION: &str =
    "\nThe license texts of parts that a crate above carries under a license of their own, whose
text neither the crate's package nor its source repository holds.

Each block below starts with a line that holds the part's license between two runs of four
equals signs. It names the part, where the text was read, and the crate that carries the part,
and then gives the text.
";

/// `notices`, the notices of the crates as `cargo about` wrote them, followed by
/// [`INTRODUCTION`] and a block for each of `carried`: its license, the part, where its text was
/// read, the crate that carries it, and the text of its file under `root`. Where `carried` is
/// empty, `notices` alone.
///
/// It reads a crate in `notices` from each line that is two spaces, the crate's name, one space
/// and a version with no space in it, which is how `about.hbs` names a crate.
///
/// # Errors
///
/// Fails, naming the part, where such a line names the crate that carries a part at another
/// version than the one whose part's license was read, and where no such line names that crate.
/// Fails, naming the file, where the part's file can't be read.
pub fn with_carried(notices: &str, carried: &[Carried], root: &Path) -> Result<String, String> {
    let mut refused = Vec::new();
    let mut blocks = String::new();
    for each in carried {
        let found: Vec<&str> = notices
            .lines()
            .filter_map(|line| {
                line.strip_prefix("  ")?
                    .strip_prefix(each.carrier)?
                    .strip_prefix(' ')
            })
            .filter(|version| !version.is_empty() && !version.contains(' '))
            .collect();
        let others: Vec<&str> = found
            .iter()
            .copied()
            .filter(|version| *version != each.version)
            .collect();
        if found.is_empty() {
            refused.push(format!(
                "no crate {} carries {} any longer: take its entry out of `CARRIED` in \
                 xtask/src/notices/carried.rs, and {} out of the repository",
                each.carrier, each.part, each.file
            ));
            continue;
        }
        if !others.is_empty() {
            refused.push(format!(
                "the license of {}, which {} holds, was read for {} {}, and the build holds {} \
                 {}: read the license of what each version that the build holds carries, and \
                 change `CARRIED` in xtask/src/notices/carried.rs and {} to it",
                each.part,
                each.file,
                each.carrier,
                each.version,
                each.carrier,
                others.join(" and "),
                each.file
            ));
            continue;
        }
        let path = root.join(each.file);
        let text =
            fs::read_to_string(&path).map_err(|error| format!("{}: {error}", path.display()))?;
        blocks.push_str(&format!(
            "\n==== {} ====\n{}\nText: {}\nCrates:\n  {} {}\n\n{}\n",
            each.license, each.part, each.source, each.carrier, each.version, text
        ));
    }
    if !refused.is_empty() {
        return Err(refused.join("; "));
    }
    if blocks.is_empty() {
        return Ok(notices.to_owned());
    }
    Ok(format!("{notices}{INTRODUCTION}{blocks}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::Tree;

    /// The lines before the blocks of the carried parts.
    const BEFORE_THE_BLOCKS: &str = "
The license texts of parts that a crate above carries under a license of their own, whose
text neither the crate's package nor its source repository holds.

Each block below starts with a line that holds the part's license between two runs of four
equals signs. It names the part, where the text was read, and the crate that carries the part,
and then gives the text.
";

    /// A part that the crate `w` carries at 1.0.0, whose text is in `licenses/w.txt`.
    const PART: Carried = Carried {
        part: "w.lib, the part of w",
        carrier: "w",
        version: "1.0.0",
        license: "BSD-3-Clause",
        source: "w's own page",
        file: "licenses/w.txt",
    };

    /// The notices of the crates, as `about.hbs` gives them, with a block of MIT for `crates`.
    fn notices(crates: &str) -> String {
        format!(
            "The license texts of the crates that the shell is built from.\n\n==== MIT ====\nText: a \
             file of the crate's\nCrates:\n{crates}\nCopyright (c) 2021 an author\n"
        )
    }

    #[test]
    fn code_12_the_notices_of_the_crates_end_with_the_text_of_each_part_that_a_crate_carries() {
        let root = Tree::empty();
        root.write("licenses/w.txt", "Copyright (C) W's maker.\n");
        let crates = notices("  v 2.0.0\n  w 1.0.0\n");

        let with = with_carried(&crates, &[PART], root.root()).expect("the notices");

        let (before, after) = with
            .split_once(BEFORE_THE_BLOCKS)
            .expect("the introduction follows the crates' notices");
        assert_eq!(before, crates);
        assert_eq!(
            after,
            "\n==== BSD-3-Clause ====\nw.lib, the part of w\nText: w's own page\nCrates:\n  w \
             1.0.0\n\nCopyright (C) W's maker.\n\n"
        );
    }

    #[test]
    fn code_12_a_crate_that_carries_a_part_at_another_version_fails_the_notices() {
        let root = Tree::empty();
        root.write("licenses/w.txt", "Copyright (C) W's maker.\n");

        let error = with_carried(&notices("  w 1.0.1\n"), &[PART], root.root())
            .expect_err("another version is refused");

        for named in ["w 1.0.1", "w.lib, the part of w", "licenses/w.txt"] {
            assert!(error.contains(named), "{named}: {error}");
        }
    }

    #[test]
    fn code_12_a_crate_that_carries_a_part_at_its_version_and_at_another_fails_the_notices() {
        let root = Tree::empty();
        root.write("licenses/w.txt", "Copyright (C) W's maker.\n");

        let error = with_carried(&notices("  w 1.0.0\n  w 2.0.0\n"), &[PART], root.root())
            .expect_err("the second version is refused");

        assert!(error.contains("w 2.0.0"), "{error}");
    }

    #[test]
    fn code_12_a_part_whose_crate_the_notices_dont_name_fails_them() {
        let root = Tree::empty();
        root.write("licenses/w.txt", "Copyright (C) W's maker.\n");
        // A crate whose name starts with the carrier's, and a line of a license's text that holds
        // the carrier's name and its version followed by other words, are no line of the carrier.
        let crates = notices("  w-sys 1.0.0\n  ws 1.0.0\n") + "  w 1.0.0 is named in a text\n";

        let error = with_carried(&crates, &[PART], root.root()).expect_err("the part is refused");

        for named in ["no crate w carries", "licenses/w.txt"] {
            assert!(error.contains(named), "{named}: {error}");
        }
    }

    #[test]
    fn code_12_a_part_whose_text_cant_be_read_fails_the_notices() {
        let root = Tree::empty();

        let error = with_carried(&notices("  w 1.0.0\n"), &[PART], root.root())
            .expect_err("the missing text is refused");

        assert!(error.contains("w.txt"), "{error}");
    }
}
