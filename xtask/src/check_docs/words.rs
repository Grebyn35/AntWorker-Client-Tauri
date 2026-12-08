//! The bounds on words (DOC-15). What the check reads of a document, through
//! [`markdown::lines`], outside fenced code blocks:
//! - A block is a heading's text, after its `#`; a cell of a table ([`markdown::cells`]) of a
//!   line whose first character other than whitespace is `|`; an item of a list, which starts at
//!   a line whose text, after any spaces, starts with `-`, `*` or `+`, or with digits and `.` or
//!   `)`, and then a space; and a paragraph, which starts at any other line that holds text. An
//!   item or a paragraph goes on through each line under it that holds text, up to a blank line,
//!   a fenced code block, a heading, a line of a table, or a line that starts an item.
//! - A block's words are the runs of characters between whitespace that hold a letter or a digit,
//!   in its text without what stands from each `(` that follows a `]` to the next `)`, the two
//!   included, or to the text's end where no `)` follows. Code font counts as text.
//! - A sentence of a block ends at each `.`, `?` or `!` outside code font
//!   ([`markdown::without_code`]) that whitespace or the block's end follows, and at the block's
//!   end.

use std::path::Path;

use crate::failure::Failure;
use crate::markdown::{self, Line};
use crate::walk;

/// The most words that a sentence holds.
const SENTENCE: usize = 100;

/// The most words that a paragraph, a heading or an item of a list holds.
const PARAGRAPH: usize = 300;

/// The most words that a cell of a table holds.
const CELL: usize = 200;

/// A block of a document, as the module's doc comment says.
struct Block {
    /// The line that the block starts on.
    line: usize,
    /// What the block is, as a failure names it.
    kind: &'static str,
    bound: usize,
    text: String,
}

/// Fails on each of `documents` that can't be read as text ([`walk::read`]), on each block of
/// the others that holds more words than its bound, and on each sentence of a block that holds
/// more than [`SENTENCE`].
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
        for block in blocks(&markdown::lines(&text)) {
            let prose = without_targets(&block.text);
            let words = count(&prose);
            if words > block.bound {
                failures.push(Failure::at(
                    path,
                    block.line,
                    format!(
                        "{} of {words} words, where {} is the most (DOC-15)",
                        block.kind, block.bound
                    ),
                ));
            }
            for sentence in sentences(&prose) {
                let words = count(sentence);
                if words > SENTENCE {
                    let start: Vec<&str> = sentence.split_whitespace().take(6).collect();
                    failures.push(Failure::at(
                        path,
                        block.line,
                        format!(
                            "a sentence of {words} words, where {SENTENCE} is the most (DOC-15): \"{}…\"",
                            start.join(" ")
                        ),
                    ));
                }
            }
        }
    }
    failures
}

/// The blocks of `lines`, as the module's doc comment says.
fn blocks(lines: &[Line<'_>]) -> Vec<Block> {
    let mut out: Vec<Block> = Vec::new();
    let mut open = false;
    for line in lines {
        let text = line.text.trim();
        if line.fenced || text.is_empty() {
            open = false;
        } else if let Some((_, heading)) = markdown::heading(line) {
            open = false;
            out.push(block(line.number, "a heading", PARAGRAPH, heading));
        } else if text.starts_with('|') {
            open = false;
            for cell in markdown::cells(text) {
                out.push(block(line.number, "a cell of a table", CELL, &cell));
            }
        } else if let Some(item) = item(text) {
            open = true;
            out.push(block(line.number, "an item of a list", PARAGRAPH, item));
        } else if let Some(last) = out.last_mut().filter(|_| open) {
            last.text.push(' ');
            last.text.push_str(text);
        } else {
            open = true;
            out.push(block(line.number, "a paragraph", PARAGRAPH, text));
        }
    }
    out
}

fn block(line: usize, kind: &'static str, bound: usize, text: &str) -> Block {
    Block {
        line,
        kind,
        bound,
        text: text.to_owned(),
    }
}

/// The text of the item of a list that `text`, a line without its spaces at each end, starts,
/// after its mark and the space after it.
fn item(text: &str) -> Option<&str> {
    let digits = text.chars().take_while(char::is_ascii_digit).count();
    let mark = if digits > 0 {
        text[digits..].starts_with(['.', ')']).then_some(digits + 1)
    } else {
        text.starts_with(['-', '*', '+']).then_some(1)
    }?;
    text[mark..].strip_prefix(' ')
}

/// `text` without what stands from each `(` that follows a `]` to the next `)`, the two included,
/// or to the text's end where no `)` follows.
fn without_targets(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(at) = rest.find("](") {
        out.push_str(&rest[..=at]);
        rest = &rest[at + 2..];
        match rest.find(')') {
            Some(close) => rest = &rest[close + 1..],
            None => rest = "",
        }
    }
    out.push_str(rest);
    out
}

/// The sentences of `text`, as the module's doc comment says.
fn sentences(text: &str) -> Vec<&str> {
    let marks = markdown::without_code(text);
    let mut out = Vec::new();
    let mut start = 0;
    for (at, c) in marks.char_indices() {
        let ends = matches!(c, '.' | '?' | '!')
            && marks[at + 1..]
                .chars()
                .next()
                .is_none_or(char::is_whitespace);
        if ends {
            out.push(&text[start..=at]);
            start = at + 1;
        }
    }
    if !text[start..].trim().is_empty() {
        out.push(&text[start..]);
    }
    out
}

/// The words of `text`, as the module's doc comment says.
fn count(text: &str) -> usize {
    text.split_whitespace()
        .filter(|word| word.chars().any(char::is_alphanumeric))
        .count()
}

#[cfg(test)]
mod tests;
