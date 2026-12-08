//! The shape of every table and every heading of a document (DOC-08).

use std::path::Path;

use crate::failure::Failure;
use crate::markdown::{self, Line};
use crate::walk;

/// Whether the document at `path` is one whose tables may have no row and whose headings may
/// have no text under them: a spec, whose sections DOC-08 lists, or the changelog, whose
/// headings Keep a Changelog gives (DOC-11).
fn is_exempt(path: &str) -> bool {
    path == "CHANGELOG.md" || (path.starts_with("docs/spec/") && path != "docs/spec/README.md")
}

/// Fails on each of `documents` that can't be read as text ([`walk::read`]), and on what
/// [`tables`] and [`headings`] fail on in each other.
pub fn check(root: &Path, documents: &[&str]) -> Vec<Failure> {
    let mut failures = Vec::new();
    for path in documents {
        let text = match walk::read(root, path) {
            Ok(text) => text,
            Err(failure) => {
                failures.push(failure);
                continue;
            }
        };
        let lines = markdown::lines(&text);
        failures.extend(tables(path, &lines));
        if !is_exempt(path) {
            failures.extend(headings(path, &lines));
        }
    }
    failures
}

/// Fails on the first failure of reading the tables ([`markdown::tables`]): a table whose second
/// line is no delimiter row, or a row of another number of cells than its header. Fails, too, on
/// each line of a table, a line outside a fenced code block whose first character other than
/// whitespace is `|`, that doesn't end with a `|` that no `\` precedes; on each table that a line
/// other than a blank one follows; and, outside the documents of [`is_exempt`], on each table that
/// holds no row under its delimiter row.
fn tables(path: &str, lines: &[Line<'_>]) -> Vec<Failure> {
    let mut failures = Vec::new();
    for (at, line) in lines.iter().enumerate() {
        if !is_table_line(line) {
            continue;
        }
        let end = line.text.trim_end();
        if !end.ends_with('|') || end.ends_with("\\|") {
            failures.push(Failure::at(
                path,
                line.number,
                "a line of a table that no `|` ends (DOC-08)",
            ));
        }
        if let Some(next) = lines.get(at + 1)
            && !is_table_line(next)
            && !next.text.trim().is_empty()
        {
            failures.push(Failure::at(
                path,
                next.number,
                "a line right under a table: a blank line follows a table (DOC-08)",
            ));
        }
    }
    match markdown::tables(path, lines) {
        Ok(read) => {
            if !is_exempt(path) {
                for table in read.iter().filter(|table| table.rows.is_empty()) {
                    failures.push(Failure::at(
                        path,
                        table.line,
                        "a table with no row under its delimiter row (DOC-08)",
                    ));
                }
            }
        }
        Err(failure) => failures.push(failure),
    }
    failures
}

/// Whether `line` is a line of a table: outside a fenced code block, with `|` as its first
/// character other than whitespace.
fn is_table_line(line: &Line<'_>) -> bool {
    !line.fenced && line.text.trim_start().starts_with('|')
}

/// Fails on each heading ([`markdown::heading`]) under which no line holds text, one that is
/// neither blank nor a heading, before the next heading of its level or a higher one, or the
/// document's end.
fn headings(path: &str, lines: &[Line<'_>]) -> Vec<Failure> {
    let mut failures = Vec::new();
    for (at, line) in lines.iter().enumerate() {
        let Some((level, _)) = markdown::heading(line) else {
            continue;
        };
        let mut text = false;
        for under in &lines[at + 1..] {
            match markdown::heading(under) {
                Some((other, _)) if other <= level => break,
                Some(_) => {}
                None => text |= !under.text.trim().is_empty(),
            }
            if text {
                break;
            }
        }
        if !text {
            failures.push(Failure::at(
                path,
                line.number,
                "a heading with no text under it before the next heading of its level (DOC-08)",
            ));
        }
    }
    failures
}

#[cfg(test)]
mod tests;
