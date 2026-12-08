//! The format of the rules (DOC-08).

use std::path::Path;

use crate::failure::Failure;
use crate::markdown::{self, Line};
use crate::repo::standards::{self, CHECK, Standards};
use crate::walk;

/// What the line of a rule's reason starts with.
const WHY: &str = "- Why: ";

/// Fails on each file of [`standards::DIR`] whose name ends with `.md`, but
/// [`standards::README`], that no row of its table of files names, and, in each file of that
/// table, on:
/// - each heading of level 3 that is not an ID, with the prefix of the file's row, `-` and
///   digits of ASCII, then a space and a name;
/// - a rule, the lines from such a heading to the next heading of level 1, 2 or 3, with no line
///   outside a fenced code block that starts with [`WHY`] and more than whitespace, or with no
///   line but blank ones before its first such line;
/// - a rule whose line after that one doesn't start with [`CHECK`] and a span of code font of a
///   kind of check ([`is_kind`]);
/// - each line after that line of the rule that is neither blank nor starts with a space;
/// - an ID that a heading of an earlier rule gives.
///
/// It skips each file of that table that can't be read as text ([`walk::read`]), which
/// [`links::check`](super::links::check) fails on: on the README's link to it where it is
/// missing, and on the file, a document, where it can't be read.
pub fn check(root: &Path, files: &[String], standards: &Standards) -> Vec<Failure> {
    let mut failures = Vec::new();
    for path in files {
        let listed = standards.files.iter().any(|file| file.path == *path);
        if walk::parent(path) == standards::DIR
            && path.ends_with(".md")
            && path != standards::README
            && !listed
        {
            failures.push(Failure::file(
                path,
                format!(
                    "a file of rules that no row of {}'s table of files names (DOC-08)",
                    standards::README
                ),
            ));
        }
    }
    let mut ids: Vec<(String, String, usize)> = Vec::new();
    for file in &standards.files {
        let Ok(text) = walk::read(root, &file.path) else {
            continue;
        };
        let lines = markdown::lines(&text);
        for (at, line) in lines.iter().enumerate() {
            let Some((3, heading)) = markdown::heading(line) else {
                continue;
            };
            let end = lines[at + 1..]
                .iter()
                .position(|next| markdown::heading(next).is_some_and(|(level, _)| level <= 3))
                .map_or(lines.len(), |after| at + 1 + after);
            let id = heading.split(' ').next().unwrap_or_default();
            let named = heading.len() > id.len() + 1;
            let prefixed = id
                .split_once('-')
                .is_some_and(|(prefix, _)| prefix == file.prefix);
            if !(standards::is_rule_id(id) && prefixed && named) {
                failures.push(Failure::at(
                    &file.path,
                    line.number,
                    format!(
                        "a rule's heading is `### {}-N Name`, with the prefix of its file (DOC-08)",
                        file.prefix
                    ),
                ));
                continue;
            }
            if let Some((other, other_line)) = ids
                .iter()
                .find(|(known, _, _)| known == id)
                .map(|(_, other, other_line)| (other, other_line))
            {
                failures.push(Failure::at(
                    &file.path,
                    line.number,
                    format!("{id} is the ID of the rule at {other}:{other_line} too (DOC-08)"),
                ));
            } else {
                ids.push((id.to_owned(), file.path.clone(), line.number));
            }
            failures.extend(body(
                &file.path,
                line.number,
                &lines[at + 1..end],
                &standards.kinds,
            ));
        }
    }
    failures
}

/// The failures of a rule whose heading is at `heading` and whose lines after it are `lines`.
fn body(path: &str, heading: usize, lines: &[Line<'_>], kinds: &[String]) -> Vec<Failure> {
    let why = lines.iter().position(|line| {
        !line.fenced
            && line
                .text
                .strip_prefix(WHY)
                .is_some_and(|reason| !reason.trim().is_empty())
    });
    let Some(why) = why else {
        return vec![Failure::at(
            path,
            heading,
            format!("the rule has no line `{WHY}` and its reason (DOC-08)"),
        )];
    };
    let mut failures = Vec::new();
    if lines[..why].iter().all(|line| line.text.trim().is_empty()) {
        failures.push(Failure::at(
            path,
            heading,
            "the rule has no statement before its reason (DOC-08)",
        ));
    }
    let check = lines.get(why + 1).filter(|line| {
        line.text.strip_prefix(CHECK).is_some_and(|value| {
            markdown::code_spans(value)
                .first()
                .is_some_and(|span| span.start == 0 && is_kind(span.content, kinds))
        })
    });
    let Some(check) = check else {
        let number = lines
            .get(why + 1)
            .map_or(lines[why].number, |line| line.number);
        let named: Vec<String> = kinds.iter().map(|kind| format!("`{kind}`")).collect();
        failures.push(Failure::at(
            path,
            number,
            format!(
                "the line after the reason starts `{CHECK}` and a kind of check: {} (DOC-08)",
                named.join(", ")
            ),
        ));
        return failures;
    };
    for line in lines.iter().skip_while(|line| line.number <= check.number) {
        if !line.text.trim().is_empty() && !line.text.starts_with(' ') {
            failures.push(Failure::at(
                path,
                line.number,
                "a line after the rule's Check line that is not nested under it (DOC-08)",
            ));
        }
    }
    failures
}

/// Whether `text` is one of `kinds`, where a kind such as `ci: <task>` stands for its text
/// before `<`, then a name of letters and digits of ASCII, `-` and `_`, then its text after `>`.
pub fn is_kind(text: &str, kinds: &[String]) -> bool {
    kinds
        .iter()
        .any(|kind| match (kind.find('<'), kind.find('>')) {
            (Some(open), Some(close)) if open < close => {
                let (before, after) = (&kind[..open], &kind[close + 1..]);
                text.strip_prefix(before)
                    .and_then(|rest| rest.strip_suffix(after))
                    .is_some_and(|name| {
                        !name.is_empty()
                            && name
                                .chars()
                                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
                    })
            }
            _ => text == kind,
        })
}

#[cfg(test)]
mod tests;
