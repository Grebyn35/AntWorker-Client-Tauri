//! The IDs that the documents and the comments cite (DOC-12).

use std::path::Path;

use super::closed;
use crate::failure::Failure;
use crate::markdown;
use crate::repo::adrs::{self, Adr};
use crate::repo::specs;
use crate::repo::standards::Standards;
use crate::source;
use crate::walk;

/// The capital letters of an ADR's ID.
const ADR: &str = "ADR";

/// What a citation names that exists.
pub struct Known {
    /// Each prefix of the rules' IDs, with the IDs of its rules.
    rules: Vec<(String, Vec<String>)>,
    /// Each area's name.
    areas: Vec<String>,
    /// Each ADR's number.
    adrs: Vec<u32>,
    /// Each behavior's ID.
    behaviors: Vec<String>,
}

impl Known {
    /// What exists: the rules of `standards`, the `areas`, the `adrs`, and the behaviors of the
    /// specs among `files` ([`specs::Spec::behaviors`], whose failures the check of the specs'
    /// format reports).
    pub fn read(
        root: &Path,
        files: &[String],
        standards: &Standards,
        areas: &[String],
        adrs: &[Adr],
    ) -> Self {
        let rules = standards
            .files
            .iter()
            .map(|file| {
                let ids = standards
                    .rules
                    .iter()
                    .filter(|rule| rule.path == file.path)
                    .map(|rule| rule.id.clone())
                    .collect();
                (file.prefix.clone(), ids)
            })
            .collect();
        let behaviors = specs::read(root, files)
            .0
            .iter()
            .flat_map(|spec| spec.behaviors().0)
            .map(|behavior| behavior.id)
            .collect();
        Self {
            rules,
            areas: areas.to_vec(),
            adrs: adrs.iter().map(|adr| adr.number).collect(),
            behaviors,
        }
    }

    /// Why the ID `id`, whose capital letters are `capitals`, cites nothing that exists.
    fn missing(&self, capitals: &str, id: &str) -> Option<String> {
        if capitals == ADR {
            let digits = &id[ADR.len() + 1..];
            let exists = digits.len() == 4
                && digits
                    .parse()
                    .is_ok_and(|number: u32| self.adrs.contains(&number));
            return (!exists).then(|| format!("no ADR: {} holds no file {digits}-*.md", adrs::DIR));
        }
        if let Some((_, ids)) = self.rules.iter().find(|(prefix, _)| prefix == capitals) {
            return (!ids.iter().any(|known| known == id))
                .then(|| "no rule: no file of rules gives it a heading".to_owned());
        }
        (!self.behaviors.iter().any(|known| known == id))
            .then(|| "no behavior: no spec's table of behaviors gives it a row".to_owned())
    }

    /// The capital letters that start an ID: each rule's prefix, [`ADR`], and each area's name in
    /// capitals.
    fn capitals(&self) -> Vec<String> {
        let mut capitals: Vec<String> = self
            .rules
            .iter()
            .map(|(prefix, _)| prefix.clone())
            .collect();
        capitals.push(ADR.to_owned());
        capitals.extend(self.areas.iter().map(|area| area.to_uppercase()));
        capitals
    }
}

/// What a text cites.
#[derive(Debug, PartialEq, Eq)]
enum Cited {
    /// An ID, and its capital letters.
    Id(String, String),
    /// A test prefix, and the ID that it is the form of.
    Prefix(String, String),
}

/// What `text` cites, where each letter and each digit is one of ASCII:
/// - an ID: capital letters and `_`, which are one of [`Known::capitals`], `-` and digits, where
///   neither a letter, a digit, `_` nor `-` stands just before, nor a letter, a digit or `_`
///   just after;
/// - a test prefix: lowercase letters and `_`, which are one of [`Known::capitals`] but [`ADR`]
///   in lowercase, `_`, digits and `_`, where neither a letter, a digit nor `_` stands just
///   before.
fn citations(text: &str, capitals: &[String]) -> Vec<Cited> {
    let bytes = text.as_bytes();
    let word = |at: usize| {
        bytes
            .get(at)
            .is_some_and(|b| b.is_ascii_alphanumeric() || *b == b'_')
    };
    let mut found = Vec::new();
    for at in 0..bytes.len() {
        let joins = bytes[at] == b'-' || bytes[at] == b'_';
        if !joins || !bytes.get(at + 1).is_some_and(u8::is_ascii_digit) {
            continue;
        }
        let digits_end = at
            + 1
            + bytes[at + 1..]
                .iter()
                .take_while(|b| b.is_ascii_digit())
                .count();
        let upper = bytes[at] == b'-';
        let letters = |b: &u8| {
            if upper {
                b.is_ascii_uppercase() || *b == b'_'
            } else {
                b.is_ascii_lowercase() || *b == b'_'
            }
        };
        let start = at - bytes[..at].iter().rev().take_while(|b| letters(b)).count();
        let letters_part = &text[start..at];
        let before_ok = start == 0 || !(word(start - 1) || (upper && bytes[start - 1] == b'-'));
        if letters_part.is_empty() || !before_ok {
            continue;
        }
        if upper {
            if !word(digits_end) && capitals.iter().any(|known| known == letters_part) {
                found.push(Cited::Id(
                    text[start..digits_end].to_owned(),
                    letters_part.to_owned(),
                ));
            }
        } else if bytes.get(digits_end) == Some(&b'_')
            && capitals
                .iter()
                .any(|known| known != ADR && known.to_lowercase() == letters_part)
        {
            let id = format!(
                "{}-{}",
                letters_part.to_uppercase(),
                &text[at + 1..digits_end]
            );
            found.push(Cited::Prefix(text[start..=digits_end].to_owned(), id));
        }
    }
    found
}

/// Fails on each ID and each test prefix that is cited ([`citations`]) and names nothing that
/// exists: a rule's ID that no heading of its prefix's file of rules gives, an ADR's whose number
/// is no file's of [`adrs::DIR`] ([`adrs::number_of`]), and a behavior's that no row of a spec's
/// table of behaviors gives. The check reads:
/// - in each of `documents`, the lines outside fenced code blocks, without their code font
///   ([`markdown::without_code`]): an ID or a test prefix in code font is an example of a format,
///   and cites nothing;
/// - in each file of code among `files` ([`closed::is_code`]), the whole text of each line of a
///   comment ([`source::lex`]).
///
/// It skips each of `documents` that can't be read as text ([`walk::read`]), which
/// [`links::check`](super::links::check) fails on, and each such file of code, which
/// [`closed::check`] fails on.
///
/// A test's name is read by `check-tests`, which fails on one that starts with no test prefix of
/// a behavior or a rule.
pub fn check(root: &Path, files: &[String], documents: &[&str], known: &Known) -> Vec<Failure> {
    let capitals = known.capitals();
    let mut failures = Vec::new();
    let mut report = |path: &str, line: usize, text: &str| {
        for cited in citations(text, &capitals) {
            let message = match &cited {
                Cited::Id(id, letters) => known
                    .missing(letters, id)
                    .map(|why| format!("`{id}` is {why} (DOC-12)")),
                Cited::Prefix(prefix, id) => {
                    let letters = id.split_once('-').map_or("", |(letters, _)| letters);
                    known.missing(letters, id).map(|why| {
                        format!("`{prefix}` is the test prefix of `{id}`, which is {why} (DOC-12)")
                    })
                }
            };
            if let Some(message) = message {
                failures.push(Failure::at(path, line, message));
            }
        }
    };
    for path in documents {
        let Ok(text) = walk::read(root, path) else {
            continue;
        };
        for line in markdown::lines(&text).iter().filter(|line| !line.fenced) {
            report(path, line.number, &markdown::without_code(line.text));
        }
    }
    for path in files {
        let Some(lang) = closed::is_code(path) else {
            continue;
        };
        let Ok(text) = walk::read(root, path) else {
            continue;
        };
        for comment in source::lex(lang, &text).comments {
            report(path, comment.line, &comment.text);
        }
    }
    failures
}

#[cfg(test)]
mod tests;
