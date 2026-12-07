//! `check-docs`: what a program can read of the rules of the documents, DOC-04, DOC-05, DOC-08,
//! DOC-10 and DOC-12.

mod adrs;
mod closed;
mod ids;
mod links;
mod rules;
mod specs;

use std::path::Path;

use crate::failure::Failure;
use crate::repo;
use crate::walk;

/// The documents among `files`: those of [`closed::is_document`].
fn documents(files: &[String]) -> Vec<&str> {
    files
        .iter()
        .map(String::as_str)
        .filter(|path| closed::is_document(path))
        .collect()
}

/// Fails on what each part of the check fails on:
/// - [`closed::check`]: the closed set of documents (DOC-05) and the markers of comments (DOC-04);
/// - [`links::check`] and [`links::boards`]: the links and the boards that the documents name
///   (DOC-12);
/// - [`ids::check`]: the IDs that the documents and the comments cite (DOC-12);
/// - [`rules::check`] and [`specs::check`]: the format of the rules and of the specs (DOC-08);
/// - [`adrs::check`]: the format of the architecture decision records (ADRs) (DOC-10).
///
/// The links, the boards and the IDs are read in each document but an accepted ADR
/// ([`repo::adrs::Adr::is_accepted`]), which keeps its text (DOC-10). The check also fails with
/// each failure of reading the rules ([`repo::standards::read`]), which leaves the format of the
/// rules unread, and of reading the areas ([`repo::areas`]).
pub fn check(root: &Path) -> Vec<Failure> {
    let files = match walk::files(root) {
        Ok(files) => files,
        Err(failure) => return vec![failure],
    };
    let mut failures = closed::check(root, &files);
    let adrs = repo::adrs::read(root, &files);
    let read: Vec<&str> = documents(&files)
        .into_iter()
        .filter(|path| {
            !adrs
                .iter()
                .any(|adr| adr.path == *path && adr.is_accepted())
        })
        .collect();
    failures.extend(links::check(root, &read));
    failures.extend(links::boards(root, &read));
    let (standards, read_standards) = repo::standards::read(root);
    let rules_read = read_standards.is_empty();
    failures.extend(read_standards);
    let (areas, read_areas) = repo::areas(root, &files);
    failures.extend(read_areas);
    failures.extend(ids::check(
        root,
        &files,
        &read,
        &ids::Known::read(root, &files, &standards, &areas, &adrs),
    ));
    if rules_read {
        failures.extend(rules::check(root, &files, &standards));
    }
    failures.extend(specs::check(root, &files, &areas));
    failures.extend(adrs::check(root, &files, &adrs));
    failures
}

#[cfg(test)]
mod tests;
