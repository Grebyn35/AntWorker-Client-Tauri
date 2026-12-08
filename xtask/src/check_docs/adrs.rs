//! The format of the architecture decision records (ADRs) (DOC-10).

use std::path::Path;

use crate::failure::Failure;
use crate::markdown;
use crate::repo::adrs::{self, Adr, Status};
use crate::walk;

/// An ADR's sections of level 2, in their order.
const SECTIONS: [&str; 4] = ["Context", "Decision", "Consequences", "Status"];

/// Whether `name` is the name of an ADR's file: four digits, `-`, a slug of lowercase letters
/// and digits in words that `-` joins, and `.md`, each letter and each digit of ASCII.
fn is_adr_name(name: &str) -> bool {
    let Some((digits, slug)) = name
        .strip_suffix(".md")
        .and_then(|stem| stem.split_once('-'))
    else {
        return false;
    };
    digits.len() == 4
        && digits.chars().all(|c| c.is_ascii_digit())
        && slug.split('-').all(|word| {
            !word.is_empty()
                && word
                    .chars()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
        })
}

/// Fails on each file of [`adrs::DIR`] whose name ends with `.md` and is no ADR's name
/// ([`is_adr_name`]), and, for each ADR of `adrs`:
/// - where an earlier ADR has its number;
/// - where it can't be read as text ([`walk::read`]), with the failure of the reading, and then
///   on nothing else of its text;
/// - where its first line is not `# ADR-NNNN: ` and a title, with the four digits of its name;
/// - where its sections of level 2 are not those of [`SECTIONS`], in that order;
/// - where its status ([`adrs::status_of`]) is not `Proposed.`, `Accepted.`, or
///   `Superseded by ADR-NNNN.` of another ADR of `adrs`.
///
/// It fails, too, on each number from 1 to the highest that no ADR has.
pub fn check(root: &Path, files: &[String], adrs: &[Adr]) -> Vec<Failure> {
    let mut failures = Vec::new();
    for path in files
        .iter()
        .filter(|path| walk::parent(path) == adrs::DIR && path.ends_with(".md"))
    {
        if !is_adr_name(walk::name(path)) {
            failures.push(Failure::file(path, "an ADR's file is named `NNNN-<slug>.md`, with a slug of lowercase words that `-` joins (DOC-10)"));
        }
    }
    for (at, adr) in adrs.iter().enumerate() {
        if adrs[..at]
            .iter()
            .any(|earlier| earlier.number == adr.number)
        {
            failures.push(Failure::file(
                &adr.path,
                format!("a second ADR of the number {:04} (DOC-10)", adr.number),
            ));
        }
        let text = match walk::read(root, &adr.path) {
            Ok(text) => text,
            Err(failure) => {
                failures.push(failure);
                continue;
            }
        };
        let title = format!("# ADR-{:04}: ", adr.number);
        let first = text.lines().next().unwrap_or_default();
        if !first
            .strip_prefix(&title)
            .is_some_and(|rest| !rest.trim().is_empty())
        {
            failures.push(Failure::at(
                &adr.path,
                1,
                format!("the first line is `{title}` and the ADR's title (DOC-10)"),
            ));
        }
        let lines = markdown::lines(&text);
        let titles: Vec<&str> = markdown::sections(&lines, 2)
            .iter()
            .map(|section| section.title)
            .collect();
        if titles != SECTIONS {
            failures.push(Failure::file(
                &adr.path,
                format!("the sections are {titles:?}, where an ADR has {SECTIONS:?} (DOC-10)"),
            ));
        }
        let status = match &adr.status {
            Status::Proposed | Status::Accepted => None,
            Status::Superseded(number)
                if *number != adr.number && adrs.iter().any(|other| other.number == *number) =>
            {
                None
            }
            Status::Superseded(number) => Some(format!(
                "the status names ADR-{number:04}, which is no other ADR"
            )),
            Status::Unread(said) => Some(format!(
                "the status `{said}` is none of `Proposed.`, `Accepted.` and `Superseded by ADR-NNNN.`"
            )),
        };
        if let Some(message) = status {
            failures.push(Failure::file(&adr.path, format!("{message} (DOC-10)")));
        }
    }
    let highest = adrs.iter().map(|adr| adr.number).max().unwrap_or(0);
    for number in 1..=highest {
        if !adrs.iter().any(|adr| adr.number == number) {
            failures.push(Failure::file(adrs::DIR, format!("no ADR has the number {number:04}: the numbers run from 0001 with no gap (DOC-10)")));
        }
    }
    failures
}

#[cfg(test)]
mod tests;
