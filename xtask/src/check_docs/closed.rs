//! The closed set of documents (DOC-05), and the markers that no comment holds (DOC-04).

use std::path::Path;

use crate::failure::Failure;
use crate::source::{self, Lang};
use crate::walk;

/// The documents directly in the root.
const ROOT_FILES: [&str; 4] = ["README.md", "CLAUDE.md", "SECURITY.md", "CHANGELOG.md"];

/// The documents directly in `docs/`.
const DOCS_FILES: [&str; 3] = ["docs/plan.md", "docs/architecture.md", "docs/coverage.md"];

/// The directories whose files, directly in them, are documents.
const DIRS: [&str; 5] = [
    "docs/standards",
    "docs/spec",
    "docs/adr",
    "docs/operations",
    "docs/guides",
];

/// The directories whose files, at any depth, are documents.
const TREES: [&str; 2] = [".claude/", "design/"];

/// The directories of [`TREES`] whose files are others' texts, which no rule of the documents
/// binds but DOC-05.
const OTHERS: [&str; 3] = ["design/export/", "design/kit/", "design/licenses/"];

/// The markers that no comment holds.
pub const MARKERS: [&str; 3] = ["TODO", "FIXME", "XXX"];

/// Whether the file at `path` is one that DOC-05 lists: one of [`ROOT_FILES`] or [`DOCS_FILES`],
/// a file directly in a directory of [`DIRS`], or a file under one of [`TREES`].
pub fn is_listed(path: &str) -> bool {
    ROOT_FILES.contains(&path)
        || DOCS_FILES.contains(&path)
        || DIRS.contains(&walk::parent(path))
        || TREES.iter().any(|tree| path.starts_with(tree))
}

/// Whether the file at `path` is a document that the checks read: a file whose name ends with
/// `.md`, of [`is_listed`], under none of [`OTHERS`].
pub fn is_document(path: &str) -> bool {
    path.ends_with(".md") && is_listed(path) && !is_others(path)
}

/// Whether the file at `path` is under one of [`OTHERS`].
fn is_others(path: &str) -> bool {
    OTHERS.iter().any(|other| path.starts_with(other))
}

/// Whether the name of the file at `path` ends with `.md` in other than lowercase, as
/// `Setup.MD` does.
fn ends_with_md_in_another_case(path: &str) -> bool {
    path.len()
        .checked_sub(3)
        .and_then(|end| path.get(end..))
        .is_some_and(|end| end.eq_ignore_ascii_case(".md") && end != ".md")
}

/// Whether the file at `path` is a file of code whose comments the checks read: one of a kind of
/// [`Lang::of`] that is not under `design/`.
pub fn is_code(path: &str) -> Option<Lang> {
    Lang::of(path).filter(|_| !path.starts_with("design/"))
}

/// Fails on each of `files` whose name ends with `.md`, in any case, that is not
/// [`is_listed`], and on each that is, under none of [`OTHERS`], whose name ends with `.md` in
/// other than lowercase ([`ends_with_md_in_another_case`]), which [`is_document`] doesn't take
/// (DOC-05). Fails, too, on each file of code ([`is_code`]) that can't be read as text
/// ([`walk::read`]), and on each line of a comment ([`source::lex`]) of one that holds one of
/// [`MARKERS`] as a word ([`source::holds_word`]) (DOC-04).
pub fn check(root: &Path, files: &[String]) -> Vec<Failure> {
    let mut failures = Vec::new();
    for path in files {
        if path.to_lowercase().ends_with(".md") && !is_listed(path) {
            failures.push(Failure::file(
                path,
                "a document that DOC-05 doesn't list: the set of documents is closed",
            ));
        } else if ends_with_md_in_another_case(path) && !is_others(path) {
            failures.push(Failure::file(
                path,
                "a document whose name ends with `.md` in other than lowercase, which no check of the documents reads (DOC-05)",
            ));
        }
        let Some(lang) = is_code(path) else { continue };
        let text = match walk::read(root, path) {
            Ok(text) => text,
            Err(failure) => {
                failures.push(failure);
                continue;
            }
        };
        for comment in source::lex(lang, &text).comments {
            if let Some(marker) = MARKERS
                .iter()
                .find(|marker| source::holds_word(&comment.text, marker))
            {
                failures.push(Failure::at(
                    path,
                    comment.line,
                    format!("a comment holds `{marker}`: known work is an issue (DOC-04)"),
                ));
            }
        }
    }
    failures
}

#[cfg(test)]
mod tests;
