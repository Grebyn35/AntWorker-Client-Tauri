//! The acronyms of the documents (DOC-06).
//!
//! An acronym is a word, a run of ASCII letters, digits and `_` in a line's text outside code font
//! ([`markdown::without_code`]) and outside each link's target, that holds two characters or more,
//! starts with a capital letter, and holds nothing but capitals, digits and `_`, or that and an
//! `s` after it, which it is read without. A word is no acronym where `-` and a digit follow it,
//! as in an ID such as `DOC-07`, where it is one capital and digits, such as `Q1`, where it is a
//! Roman numeral, of `I`, `V` and `X` alone, where it is a marker of DOC-04 ([`closed::MARKERS`]),
//! where `/` stands right before it, or where `.md` follows it.
//!
//! An acronym is spelled out where it stands alone in parentheses, as in "(ADRs)", or where it,
//! or the name joined by `-` that it starts, comes right before ` (`, as in "ADRs (architecture
//! decision records)". Whether the words abbreviate it is left to review.

use std::collections::BTreeSet;
use std::path::Path;

use crate::failure::Failure;
use crate::markdown;
use crate::walk;

use super::closed;

/// The document that holds the glossary.
pub const GLOSSARY: &str = "docs/architecture.md";

/// How the glossary's sentence of the acronyms that a developer is assumed to know starts.
const KNOWN: &str = "The documents assume that a developer knows these acronyms";

/// How the glossary's sentence of the names that are written in capitals starts.
const NAMES: &str = "These names are written in capitals";

/// Fails on each acronym of a document of `documents` whose first use in the document, outside
/// fenced code blocks, is not spelled out, unless one of the glossary's two sentences lists it.
/// A sentence of the glossary lists the words between the first `: ` after its start and the
/// next `.`, each between `, ` or ` and `. The check fails, too, where the glossary holds no
/// sentence that starts with [`KNOWN`] or with [`NAMES`] and lists a word, and on each word that
/// those sentences list and that no line of a document of `documents` holds, as a word
/// ([`words`]) or as one with an `s` after it, but a line that holds such a sentence.
pub fn check(root: &Path, documents: &[&str]) -> Vec<Failure> {
    let glossary = match walk::read(root, GLOSSARY) {
        Ok(text) => text,
        Err(failure) => return vec![failure],
    };
    let mut failures = Vec::new();
    let mut listed: Vec<(usize, String)> = Vec::new();
    for opening in [KNOWN, NAMES] {
        let words = list(&glossary, opening);
        if words.is_empty() {
            failures.push(Failure::file(
                GLOSSARY,
                format!("the glossary holds no sentence that starts \"{opening}\" and lists a word (DOC-06)"),
            ));
        }
        listed.extend(words);
    }
    let known: BTreeSet<&str> = listed.iter().map(|(_, word)| word.as_str()).collect();
    let mut used = BTreeSet::new();
    for path in documents {
        let text = match walk::read(root, path) {
            Ok(text) => text,
            Err(failure) => {
                failures.push(failure);
                continue;
            }
        };
        let mut seen = BTreeSet::new();
        for line in markdown::lines(&text).iter().filter(|line| !line.fenced) {
            let lists = [KNOWN, NAMES]
                .iter()
                .any(|opening| line.text.contains(opening));
            let prose = without_targets(&markdown::without_code(line.text));
            if !lists {
                for (start, end) in words(&prose) {
                    let word = &prose[start..end];
                    used.insert(word.strip_suffix('s').unwrap_or(word).to_owned());
                    used.insert(word.to_owned());
                }
            }
            for (start, end, acronym) in acronyms(&prose) {
                if known.contains(acronym) || !seen.insert(acronym.to_owned()) {
                    continue;
                }
                if !spelled_out(&prose, start, end) {
                    failures.push(Failure::at(
                        path,
                        line.number,
                        format!("{acronym} is not spelled out where the document first uses it, and the glossary doesn't list it (DOC-06)"),
                    ));
                }
            }
        }
    }
    for (line, word) in &listed {
        if !used.contains(word) {
            failures.push(Failure::at(
                GLOSSARY,
                *line,
                format!(
                    "the glossary lists {word}, which no document uses but in that list (DOC-06)"
                ),
            ));
        }
    }
    failures
}

/// The words, each with its line, that each sentence of `text` that starts with `opening` lists:
/// those between the first `: ` after its start and the next `.`, each between `, ` or ` and `.
fn list(text: &str, opening: &str) -> Vec<(usize, String)> {
    let mut out = Vec::new();
    for (start, _) in text.match_indices(opening) {
        let line = text[..start].matches('\n').count() + 1;
        let sentence = &text[start..];
        let Some(colon) = sentence.find(": ") else {
            continue;
        };
        let after = &sentence[colon + 2..];
        let Some(end) = after.find('.') else {
            continue;
        };
        out.extend(
            after[..end]
                .split(", ")
                .flat_map(|part| part.split(" and "))
                .map(str::trim)
                .filter(|word| !word.is_empty())
                .map(|word| (line, word.to_owned())),
        );
    }
    out
}

/// `text` without each link's target: what stands from the `(` that follows a `]` to the next
/// `)`, with the `(` and the `)`.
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

/// The bytes of each word of `prose`: a run of ASCII letters, digits and `_`.
fn words(prose: &str) -> Vec<(usize, usize)> {
    let mut out = Vec::new();
    let mut start = None;
    for (at, c) in prose.char_indices().chain([(prose.len(), ' ')]) {
        match (start, c.is_ascii_alphanumeric() || c == '_') {
            (None, true) => start = Some(at),
            (Some(from), false) => {
                start = None;
                out.push((from, at));
            }
            _ => {}
        }
    }
    out
}

/// The acronyms of `prose`, as the module's doc comment says, each with the bytes of its word and
/// itself without an `s` at its end.
fn acronyms(prose: &str) -> Vec<(usize, usize, &str)> {
    let mut out = Vec::new();
    for (from, at) in words(prose) {
        let word = &prose[from..at];
        let acronym = word
            .strip_suffix('s')
            .filter(|stem| is_capitals(stem))
            .unwrap_or(word);
        let rest = &prose[at..];
        let id = rest
            .strip_prefix('-')
            .is_some_and(|number| number.starts_with(|c: char| c.is_ascii_digit()));
        let numbered = acronym[1..].chars().all(|c| c.is_ascii_digit());
        let roman = acronym.chars().all(|c| matches!(c, 'I' | 'V' | 'X'));
        if is_capitals(acronym)
            && !id
            && !numbered
            && !roman
            && !closed::MARKERS.contains(&acronym)
            && !prose[..from].ends_with('/')
            && !rest.starts_with(".md")
        {
            out.push((from, at, acronym));
        }
    }
    out
}

/// Whether `word` holds two characters or more, starts with a capital letter, and holds nothing
/// but capitals, digits and `_`.
fn is_capitals(word: &str) -> bool {
    word.len() >= 2
        && word.starts_with(|c: char| c.is_ascii_uppercase())
        && word
            .chars()
            .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == '_')
}

/// Whether the word at `start..end` of `prose` stands alone in parentheses, or it, or the name
/// joined by `-` that it starts, comes right before ` (`.
fn spelled_out(prose: &str, start: usize, end: usize) -> bool {
    let alone = prose[..start].ends_with('(') && prose[end..].starts_with(')');
    let after = prose[end..].trim_start_matches(|c: char| c == '-' || c.is_ascii_alphanumeric());
    alone || after.starts_with(" (")
}

#[cfg(test)]
mod tests;
