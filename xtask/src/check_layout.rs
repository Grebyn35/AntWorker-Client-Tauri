//! `check-layout`: the code is laid out by area (ARCH-09), an area is used through its index file
//! (ARCH-10), uses between areas follow the list (ARCH-11), and the window reaches the shell
//! through the bridge (ARCH-01), as far as the names of files and the text of imports and of
//! paths show them.

mod uses;

use std::path::Path;

use crate::failure::Failure;
use crate::markdown;
use crate::repo;
use crate::types;
use crate::walk;

/// The document that holds the list of which area may use which.
const ARCHITECTURE: &str = "docs/architecture.md";

/// The header of that list's table.
const MAY_USE_HEADER: [&str; 2] = ["Area", "May use"];

/// The first cell of the list's row for each area that no other row names.
const EACH_OTHER: &str = "Each other area";

/// The second cell of a row whose areas may use no other.
const NONE: &str = "None";

/// The directory of the shell's code.
const SHELL: &str = "src-tauri/src/";

/// The directory of the shell's tests.
const SHELL_TESTS: &str = "src-tauri/tests/";

/// The directory of the window's code.
const WINDOW: &str = "src/";

/// The files directly in [`SHELL`]: its composition file and its program.
const SHELL_FILES: [&str; 2] = ["lib.rs", "main.rs"];

/// The file directly in [`WINDOW`]: its composition file.
const WINDOW_FILE: &str = "main.ts";

/// The directory directly in [`SHELL_TESTS`] that holds what the shell's tests share.
const SHELL_TESTS_SUPPORT: &str = "support";

/// The areas, each with the areas that it may use, or `None` where the list can't be read.
pub struct MayUse(Option<Vec<(String, Vec<String>)>>);

impl MayUse {
    /// Whether `area` may use `other`: whether the list lets it, or the list can't be read.
    fn allows(&self, area: &str, other: &str) -> bool {
        self.0.as_ref().is_none_or(|list| {
            list.iter()
                .any(|(found, uses)| found == area && uses.iter().any(|used| used == other))
        })
    }
}

/// Reads the one table of [`MAY_USE_HEADER`] in [`ARCHITECTURE`]: in each row, a first cell of
/// areas in code font that `,` separates, or [`EACH_OTHER`], and a second cell of such areas or
/// [`NONE`]. An area that no first cell names has the row of [`EACH_OTHER`].
///
/// # Errors
///
/// Fails where there is no one such table, where a cell is of another form or names what is not
/// one of `areas`, where two first cells name one area, and where an area has no row.
fn may_use(root: &Path, areas: &[String]) -> Result<MayUse, Vec<Failure>> {
    let text = walk::read(root, ARCHITECTURE).map_err(|failure| vec![failure])?;
    let lines = markdown::lines(&text);
    let tables = markdown::tables(ARCHITECTURE, &lines).map_err(|failure| vec![failure])?;
    let mut found = tables.iter().filter(|table| table.header == MAY_USE_HEADER);
    let (Some(table), None) = (found.next(), found.next()) else {
        return Err(vec![Failure::file(
            ARCHITECTURE,
            format!("holds no one table of the columns {MAY_USE_HEADER:?}"),
        )]);
    };
    let mut failures = Vec::new();
    let mut rows: Vec<(Option<Vec<String>>, Vec<String>)> = Vec::new();
    for row in &table.rows {
        let read = |cell: &str, word: &str| -> Result<Option<Vec<String>>, String> {
            if cell == word {
                return Ok(None);
            }
            let items = markdown::code_items(cell, ",")
                .map_err(|part| format!("`{part}` is no area in code font"))?;
            match items
                .iter()
                .find(|item| !areas.iter().any(|area| area == *item))
            {
                Some(item) => Err(format!("`{item}` is no area of the plan")),
                None if items.is_empty() => Err(format!("an empty cell, where `{word}` says none")),
                None => Ok(Some(items.into_iter().map(str::to_owned).collect())),
            }
        };
        match (read(&row.cells[0], EACH_OTHER), read(&row.cells[1], NONE)) {
            (Ok(named), Ok(uses)) => {
                let again = named.iter().flatten().find(|area| {
                    rows.iter()
                        .any(|(other, _)| other.iter().flatten().any(|x| x == *area))
                });
                if let Some(area) = again {
                    failures.push(Failure::at(
                        ARCHITECTURE,
                        row.line,
                        format!("a second row of `{area}`"),
                    ));
                }
                rows.push((named, uses.unwrap_or_default()));
            }
            (Err(message), _) | (_, Err(message)) => {
                failures.push(Failure::at(ARCHITECTURE, row.line, message))
            }
        }
    }
    let mut list = Vec::new();
    for area in areas {
        let named = rows
            .iter()
            .find(|(named, _)| named.iter().flatten().any(|x| x == area));
        match named.or_else(|| rows.iter().find(|(named, _)| named.is_none())) {
            Some((_, uses)) => list.push((area.clone(), uses.clone())),
            None => failures.push(Failure::at(
                ARCHITECTURE,
                table.line,
                format!("the table gives `{area}` no row"),
            )),
        }
    }
    if failures.is_empty() {
        Ok(MayUse(Some(list)))
    } else {
        Err(failures)
    }
}

/// Fails where [`walk::files`] fails, with that failure alone. Otherwise it fails with each
/// failure of reading the areas ([`repo::areas`]) and the list of uses ([`may_use`]), and, while
/// that list can't be read, judges no use between areas. It fails:
/// - (ARCH-09) on each file ([`walk::files`]) directly in [`SHELL`] but those of
///   [`SHELL_FILES`], and each file directly in [`WINDOW`] but [`WINDOW_FILE`]; once on each
///   directory directly in [`SHELL`] or in [`WINDOW`] that holds a file and is named for no area,
///   and once on each directory directly in [`SHELL_TESTS`] that holds a file, is named for no
///   area and isn't [`SHELL_TESTS_SUPPORT`]. The directories of the types that are made from the
///   copy of the contract, [`types::RUST_DIR`] and [`types::TYPESCRIPT_DIR`], are no such
///   directory. Another file that a tool generates, which ARCH-09 lets stand outside the areas'
///   directories, is no exception in [`SHELL`] or [`WINDOW`]: the check fails on it there as on
///   another file;
/// - on what [`uses::check`] fails on.
pub fn check(root: &Path) -> Vec<Failure> {
    let files = match walk::files(root) {
        Ok(files) => files,
        Err(failure) => return vec![failure],
    };
    let (areas, mut failures) = repo::areas(root, &files);
    let may_use = match may_use(root, &areas) {
        Ok(may_use) => may_use,
        Err(read) => {
            failures.extend(read);
            MayUse(None)
        }
    };
    let mut named: Vec<String> = Vec::new();
    for path in &files {
        let placed = [
            (SHELL, &SHELL_FILES[..], None),
            (WINDOW, &[WINDOW_FILE][..], None),
            (SHELL_TESTS, &[][..], Some(SHELL_TESTS_SUPPORT)),
        ]
        .into_iter()
        .find_map(|(dir, files, other)| {
            path.strip_prefix(dir).map(|rest| (dir, rest, files, other))
        });
        let Some((dir, rest, top_files, other)) = placed else {
            continue;
        };
        match rest.split_once('/') {
            None if dir != SHELL_TESTS && !top_files.contains(&rest) => {
                failures.push(Failure::file(path, format!("a file directly in {dir} but {top_files:?}, outside every area's directory (ARCH-09)")));
            }
            Some((first, _)) if !areas.iter().any(|area| area == first) && Some(first) != other => {
                let directory = format!("{dir}{first}/");
                let types = directory == types::RUST_DIR || directory == types::TYPESCRIPT_DIR;
                if !types && !named.contains(&directory) {
                    failures.push(Failure::file(
                        &directory,
                        "a directory named for no area of the plan (ARCH-09)",
                    ));
                    named.push(directory);
                }
            }
            _ => {}
        }
    }
    failures.extend(uses::check(root, &files, &areas, &may_use));
    failures
}

#[cfg(test)]
mod tests;
