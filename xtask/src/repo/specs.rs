//! The specs: one file of [`DIR`] for each area, and the behaviors in its section [`BEHAVIORS`].

use std::path::Path;

use crate::failure::Failure;
use crate::markdown::{self, Line};
use crate::walk;

/// The directory of the specs.
pub const DIR: &str = "docs/spec";

/// The specs' README, which is no spec.
pub const README: &str = "docs/spec/README.md";

/// The title of a spec's section, of level 2, that holds its behaviors.
pub const BEHAVIORS: &str = "Behaviors";

/// The title of a spec's section, of level 2, that names its operations and frames.
pub const CONTRACT: &str = "Contract";

/// The header of each table of a spec's [`BEHAVIORS`].
pub const BEHAVIORS_HEADER: [&str; 4] = ["ID", "Behavior", "Rules", "Test prefix"];

/// A spec: a file of [`DIR`] whose name ends with `.md`, but [`README`].
#[derive(Debug)]
pub struct Spec {
    /// The file's name without `.md`.
    pub area: String,
    pub path: String,
    pub text: String,
}

/// A behavior: a row of a table of [`BEHAVIORS`].
#[derive(Debug)]
pub struct Behavior {
    /// The row's ID: the area's name in capitals, `-` and three digits.
    pub id: String,
    pub number: u32,
    pub line: usize,
    /// The row's statement, as it is written.
    pub statement: String,
    /// The content of the row's last cell, as it is written.
    pub prefix_cell: String,
}

impl Behavior {
    /// The test prefix that the ID gives: the ID in lowercase, with `_` for `-`, and `_`.
    pub fn prefix(&self) -> String {
        prefix_of(&self.id)
    }
}

/// The test prefix of the ID `id`: `id` in lowercase, with `_` for `-`, and `_`.
pub fn prefix_of(id: &str) -> String {
    format!("{}_", id.to_lowercase().replace('-', "_"))
}

impl Spec {
    /// The spec's lines.
    pub fn lines(&self) -> Vec<Line<'_>> {
        markdown::lines(&self.text)
    }

    /// The behaviors: each row of each table in the one section [`BEHAVIORS`], where the spec has
    /// that section.
    ///
    /// # Errors
    ///
    /// Each failure is that of a table that [`markdown::tables`] can't read, of a table whose
    /// header is not [`BEHAVIORS_HEADER`], or of a row whose ID is not the area's name in
    /// capitals, `-` and three digits.
    pub fn behaviors(&self) -> (Vec<Behavior>, Vec<Failure>) {
        let lines = self.lines();
        let Some(section) = markdown::section(&lines, 2, BEHAVIORS) else {
            return (Vec::new(), Vec::new());
        };
        let tables = match markdown::tables(&self.path, section.body) {
            Ok(tables) => tables,
            Err(failure) => return (Vec::new(), vec![failure]),
        };
        let mut behaviors = Vec::new();
        let mut failures = Vec::new();
        let capitals = self.area.to_uppercase();
        for table in tables {
            if table.header != BEHAVIORS_HEADER {
                failures.push(Failure::at(
                    &self.path,
                    table.line,
                    format!("a table of {BEHAVIORS} whose columns are not {BEHAVIORS_HEADER:?}"),
                ));
                continue;
            }
            for row in table.rows {
                let number = row.cells[0]
                    .strip_prefix(&capitals)
                    .and_then(|rest| rest.strip_prefix('-'))
                    .filter(|digits| {
                        digits.len() == 3 && digits.chars().all(|c| c.is_ascii_digit())
                    })
                    .and_then(|digits| digits.parse().ok());
                match number {
                    Some(number) => behaviors.push(Behavior {
                        id: row.cells[0].clone(),
                        number,
                        line: row.line,
                        statement: row.cells[1].clone(),
                        prefix_cell: row.cells[3].clone(),
                    }),
                    None => failures.push(Failure::at(
                        &self.path,
                        row.line,
                        format!("`{}` is no ID of the form {capitals}-NNN", row.cells[0]),
                    )),
                }
            }
        }
        (behaviors, failures)
    }

    /// The content of each span of code font in the one section [`CONTRACT`], outside fenced code
    /// blocks, with its line, where the spec has that section.
    pub fn contract_spans(&self) -> Vec<(String, usize)> {
        let lines = self.lines();
        let Some(section) = markdown::section(&lines, 2, CONTRACT) else {
            return Vec::new();
        };
        section
            .body
            .iter()
            .filter(|line| !line.fenced)
            .flat_map(|line| {
                markdown::code_spans(line.text)
                    .into_iter()
                    .map(|span| (span.content.to_owned(), line.number))
            })
            .collect()
    }
}

/// The specs among `files`, sorted by their paths.
///
/// # Errors
///
/// Each failure is that of a spec that can't be read.
pub fn read(root: &Path, files: &[String]) -> (Vec<Spec>, Vec<Failure>) {
    let mut specs = Vec::new();
    let mut failures = Vec::new();
    for path in files {
        let Some(area) = walk::name(path).strip_suffix(".md") else {
            continue;
        };
        if walk::parent(path) != DIR || path == README {
            continue;
        }
        match walk::read(root, path) {
            Ok(text) => specs.push(Spec {
                area: area.to_owned(),
                path: path.clone(),
                text,
            }),
            Err(failure) => failures.push(failure),
        }
    }
    (specs, failures)
}
