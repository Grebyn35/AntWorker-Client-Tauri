//! The areas, as the plan's section [`AREAS`] gives them, with the operations and the frames of
//! the contract that its first table gives each.

use std::path::Path;

use crate::failure::Failure;
use crate::markdown;
use crate::walk;

/// The plan.
pub const PLAN: &str = "docs/plan.md";

/// The title of the plan's section, of level 2, that holds the areas.
pub const AREAS: &str = "The areas";

/// The header of the section's first table: the areas that hold operations or frames.
pub const CONTRACT_HEADER: [&str; 4] = ["Area", "Holds", "Operations", "Frames"];

/// The header of the section's second table: the areas that hold none.
pub const OTHER_HEADER: [&str; 2] = ["Area", "Holds"];

/// What separates two items of a cell of the first table.
pub const ITEMS: &str = "<br>";

/// What the plan says of the areas.
#[derive(Debug)]
pub struct Plan {
    /// Each area of the two tables, in their order.
    pub areas: Vec<Area>,
    /// Each row of the first table, but a row that gives no area ([`read`]), which gives nothing.
    pub rows: Vec<ContractRow>,
}

/// An area of the plan.
#[derive(Debug)]
pub struct Area {
    pub name: String,
    /// Whether the area's row is in the first table.
    pub holds_contract: bool,
}

/// A row of the first table: the operations and the frames that it gives its area, each as the
/// content of its code font, with the row's line.
#[derive(Debug)]
pub struct ContractRow {
    pub line: usize,
    pub operations: Vec<String>,
    pub frames: Vec<String>,
}

/// The plan's areas as far as they can be read, with each failure of reading them, or `None`
/// where [`PLAN`] doesn't exist.
///
/// # Errors
///
/// Fails where [`PLAN`] can't be read ([`walk::read`]), where it has no one section [`AREAS`],
/// where a table of the section can't be read ([`markdown::tables`]), and where the section holds
/// other tables than one of [`CONTRACT_HEADER`] and then one of [`OTHER_HEADER`], each of which
/// gives no area. Fails on a row whose area's cell is no one span of code font of an area's name
/// ([`super::is_area_name`]), and on a row of an area that an earlier row names, which give
/// nothing; and on a cell of operations or frames whose items [`markdown::code_items`] can't read
/// with [`ITEMS`], which gives no item. An empty cell holds none.
pub fn read(root: &Path) -> Option<(Plan, Vec<Failure>)> {
    if !root.join(PLAN).is_file() {
        return None;
    }
    let mut plan = Plan {
        areas: Vec::new(),
        rows: Vec::new(),
    };
    let text = match walk::read(root, PLAN) {
        Ok(text) => text,
        Err(failure) => return Some((plan, vec![failure])),
    };
    let lines = markdown::lines(&text);
    let Some(section) = markdown::section(&lines, 2, AREAS) else {
        let failure = Failure::file(
            PLAN,
            format!("the plan has no one section `## {AREAS}`, which gives the areas"),
        );
        return Some((plan, vec![failure]));
    };
    let tables = match markdown::tables(PLAN, section.body) {
        Ok(tables) => tables,
        Err(failure) => return Some((plan, vec![failure])),
    };
    let headers: Vec<Vec<&str>> = tables
        .iter()
        .map(|table| table.header.iter().map(String::as_str).collect())
        .collect();
    if headers != [CONTRACT_HEADER.to_vec(), OTHER_HEADER.to_vec()] {
        let failure = Failure::at(
            PLAN,
            section.line,
            format!(
                "the section's tables are not one of {CONTRACT_HEADER:?} and then one of {OTHER_HEADER:?}"
            ),
        );
        return Some((plan, vec![failure]));
    }
    let mut failures = Vec::new();
    for (table, holds_contract) in tables.iter().zip([true, false]) {
        for row in &table.rows {
            let area = match area_of(row, &plan.areas) {
                Ok(area) => area,
                Err(failure) => {
                    failures.push(failure);
                    continue;
                }
            };
            plan.areas.push(Area {
                name: area,
                holds_contract,
            });
            if holds_contract {
                let (operations, frames) = (
                    items_of(row, 2, &mut failures),
                    items_of(row, 3, &mut failures),
                );
                plan.rows.push(ContractRow {
                    line: row.line,
                    operations,
                    frames,
                });
            }
        }
    }
    Some((plan, failures))
}

/// The area that `row` names in its first cell.
///
/// # Errors
///
/// Fails where the cell is no one span of code font of an area's name, and where a row of
/// `known` names the area already.
fn area_of(row: &markdown::Row, known: &[Area]) -> Result<String, Failure> {
    let area = match markdown::code_items(&row.cells[0], ITEMS).as_deref() {
        Ok([name]) if super::is_area_name(name) => (*name).to_owned(),
        _ => {
            return Err(Failure::at(
                PLAN,
                row.line,
                format!("the cell `{}` is no area's name in code font", row.cells[0]),
            ));
        }
    };
    if known.iter().any(|known| known.name == area) {
        return Err(Failure::at(
            PLAN,
            row.line,
            format!("a second row of the area `{area}`"),
        ));
    }
    Ok(area)
}

/// The items of the cell of `row` in `column`, a column of [`CONTRACT_HEADER`], or none, with a
/// failure, where [`markdown::code_items`] can't read them with [`ITEMS`].
fn items_of(row: &markdown::Row, column: usize, failures: &mut Vec<Failure>) -> Vec<String> {
    match markdown::code_items(&row.cells[column], ITEMS) {
        Ok(items) => items.into_iter().map(str::to_owned).collect(),
        Err(part) => {
            let what = if part.is_empty() {
                "an empty item".to_owned()
            } else {
                format!("`{part}`")
            };
            let message = format!(
                "{what} in the column {} is no span of code font",
                CONTRACT_HEADER[column]
            );
            failures.push(Failure::at(PLAN, row.line, message));
            Vec::new()
        }
    }
}

#[cfg(test)]
mod tests;
