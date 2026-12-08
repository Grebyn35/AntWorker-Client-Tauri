//! The architecture decision records (ADRs): their numbers, their files and their status.

use std::path::Path;

use crate::markdown;
use crate::walk;

/// The directory of the ADRs.
pub const DIR: &str = "docs/adr";

/// An ADR: a file of [`DIR`] whose name starts with four digits and `-`, and ends with `.md`.
#[derive(Debug)]
pub struct Adr {
    pub number: u32,
    pub path: String,
    pub status: Status,
}

/// What the section `## Status` of an ADR says: its lines that aren't blank, joined by a space.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Status {
    /// `Proposed.`
    Proposed,
    /// `Accepted.`
    Accepted,
    /// `Superseded by ADR-NNNN.`, with the number of the ADR that replaces it.
    Superseded(u32),
    /// Anything else, or no such section, or a file that can't be read.
    Unread(String),
}

impl Adr {
    /// Whether the ADR is accepted, which keeps its text (DOC-10): its status is `Accepted.` or
    /// `Superseded by ADR-NNNN.`.
    pub fn is_accepted(&self) -> bool {
        matches!(self.status, Status::Accepted | Status::Superseded(_))
    }
}

/// The number of the ADR at `path`, where it is a file of [`DIR`] whose name starts with four
/// digits and `-`, and ends with `.md`: those four digits.
pub fn number_of(path: &str) -> Option<u32> {
    if walk::parent(path) != DIR {
        return None;
    }
    let name = walk::name(path).strip_suffix(".md")?;
    let (digits, _) = name.split_once('-')?;
    (digits.len() == 4 && digits.chars().all(|c| c.is_ascii_digit()))
        .then(|| digits.parse().ok())?
}

/// The ADRs among `files`, sorted by their numbers.
pub fn read(root: &Path, files: &[String]) -> Vec<Adr> {
    let mut adrs: Vec<Adr> = files
        .iter()
        .filter_map(|path| {
            let number = number_of(path)?;
            let status = walk::read(root, path).map_or_else(
                |failure| Status::Unread(failure.message),
                |text| status_of(&text),
            );
            Some(Adr {
                number,
                path: path.clone(),
                status,
            })
        })
        .collect();
    adrs.sort_by_key(|adr| adr.number);
    adrs
}

/// The status that the ADR whose text is `text` gives itself.
pub fn status_of(text: &str) -> Status {
    let lines = markdown::lines(text);
    let Some(section) = markdown::section(&lines, 2, "Status") else {
        return Status::Unread(String::new());
    };
    let said: Vec<&str> = section
        .body
        .iter()
        .map(|line| line.text.trim())
        .filter(|text| !text.is_empty())
        .collect();
    let said = said.join(" ");
    match said.as_str() {
        "Proposed." => Status::Proposed,
        "Accepted." => Status::Accepted,
        _ => said
            .strip_prefix("Superseded by ADR-")
            .and_then(|rest| rest.strip_suffix('.'))
            .filter(|digits| digits.len() == 4 && digits.chars().all(|c| c.is_ascii_digit()))
            .and_then(|digits| digits.parse().ok())
            .map_or(Status::Unread(said), Status::Superseded),
    }
}
