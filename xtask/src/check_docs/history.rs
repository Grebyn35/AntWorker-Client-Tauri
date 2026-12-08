//! The marks of history that a document or a comment holds (DOC-01).

use std::path::Path;

use crate::failure::Failure;
use crate::markdown;
use crate::source;
use crate::walk;

use super::closed;

/// The phrases that tell what changed.
pub const PHRASES: [&str; 5] = ["previously", "no longer", "used to", "legacy", "now uses"];

/// Whether the document at `path` is one of history's homes, which DOC-01 names: the changelog
/// or an architecture decision record (ADR).
fn is_history_home(path: &str) -> bool {
    path == "CHANGELOG.md" || path.starts_with("docs/adr/")
}

/// Fails on each line of a document ([`closed::is_document`]) that is none of history's homes
/// ([`is_history_home`]), outside a fenced code block, and on each line of a comment
/// ([`source::lex`]) of a file of code ([`closed::is_code`]), that holds one of [`PHRASES`] in
/// any case, outside code font ([`markdown::without_code`]), with no letter, digit or `_` just
/// before or after it ([`source::holds_word`]). It fails, too, on each such line of a comment
/// that holds a date outside code font: four digits, `-`, two digits, `-` and two digits, with
/// no letter, digit or `_` just before or after them. It fails on each such document and each
/// such file of code that can't be read as text ([`walk::read`]).
pub fn check(root: &Path, files: &[String]) -> Vec<Failure> {
    let mut failures = Vec::new();
    for path in files {
        let document = closed::is_document(path) && !is_history_home(path);
        let code = closed::is_code(path);
        if !document && code.is_none() {
            continue;
        }
        let text = match walk::read(root, path) {
            Ok(text) => text,
            Err(failure) => {
                failures.push(failure);
                continue;
            }
        };
        if let Some(lang) = code {
            for comment in source::lex(lang, &text).comments {
                let prose = markdown::without_code(&comment.text);
                failures.extend(phrases(path, comment.line, &prose));
                if holds_date(&prose) {
                    failures.push(Failure::at(
                        path,
                        comment.line,
                        "a comment holds a date: a comment says what is, and git holds when it was written (DOC-01)",
                    ));
                }
            }
        } else {
            for line in markdown::lines(&text).iter().filter(|line| !line.fenced) {
                failures.extend(phrases(
                    path,
                    line.number,
                    &markdown::without_code(line.text),
                ));
            }
        }
    }
    failures
}

/// A failure at `line` of the file at `path` for each of [`PHRASES`] that `prose` holds.
fn phrases(path: &str, line: usize, prose: &str) -> Vec<Failure> {
    let lower = prose.to_lowercase();
    PHRASES
        .iter()
        .filter(|phrase| source::holds_word(&lower, phrase))
        .map(|phrase| {
            Failure::at(
                path,
                line,
                format!(
                    "`{phrase}` tells what changed: a document or a comment says what is (DOC-01)"
                ),
            )
        })
        .collect()
}

/// Whether `text` holds a date: four digits, `-`, two digits, `-` and two digits, with no letter,
/// digit or `_` just before or after them.
fn holds_date(text: &str) -> bool {
    let bytes = text.as_bytes();
    let is_word = |b: u8| b.is_ascii_alphanumeric() || b == b'_';
    (0..bytes.len().saturating_sub(9)).any(|start| {
        let shaped = bytes[start..start + 10]
            .iter()
            .enumerate()
            .all(|(at, &b)| match at {
                4 | 7 => b == b'-',
                _ => b.is_ascii_digit(),
            });
        shaped
            && (start == 0 || !is_word(bytes[start - 1]))
            && bytes.get(start + 10).is_none_or(|&b| !is_word(b))
    })
}

#[cfg(test)]
mod tests;
