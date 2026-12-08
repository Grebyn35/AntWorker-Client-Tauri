//! `check-docs`: what a program can read of the rules of the documents, DOC-01, DOC-04, DOC-05,
//! DOC-06, DOC-08, DOC-10, DOC-12 and DOC-15.

mod acronyms;
mod adrs;
mod checks;
mod closed;
mod history;
mod ids;
mod links;
mod names;
mod rules;
mod shape;
mod specs;
mod words;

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

/// Fails where the repository's files can't be found ([`walk::files`]), with that failure alone,
/// and otherwise on what each part of the check fails on:
/// - [`closed::check`]: the closed set of documents (DOC-05) and the markers of comments (DOC-04);
/// - [`history::check`]: the marks of history in the documents and the comments (DOC-01);
/// - [`acronyms::check`]: the acronyms of the documents and the glossary's lists of them (DOC-06);
/// - [`links::check`] and [`links::boards`]: the links and the boards that the documents name
///   (DOC-12);
/// - [`names::check`]: each name of a file in code font, in the documents and the comments, that
///   it reads as one (DOC-12);
/// - [`ids::check`]: the IDs that the documents and the comments cite (DOC-12);
/// - [`rules::check`] and [`specs::check`]: the format of the rules and of the specs (DOC-08);
/// - [`checks::check`]: the table of the checks of CI, against the rules' `Check` lines (DOC-12);
/// - [`shape::check`]: the shape of each table and each heading of the documents (DOC-08);
/// - [`words::check`]: the bounds on the words of the documents' sentences and blocks (DOC-15);
/// - [`adrs::check`]: the format of the architecture decision records (ADRs) (DOC-10).
///
/// The links, the boards, the names of files that [`names::check`] reads, the tables, the
/// headings, the words, the acronyms and the IDs are read in each document but an accepted ADR
/// ([`repo::adrs::Adr::is_accepted`]), which keeps its text (DOC-10). The check also fails with
/// each failure of reading the rules ([`repo::standards::read`]), which leaves the format of the
/// rules and the table of the checks unread, and of reading the areas ([`repo::areas`]).
pub fn check(root: &Path) -> Vec<Failure> {
    let files = match walk::files(root) {
        Ok(files) => files,
        Err(failure) => return vec![failure],
    };
    let mut failures = closed::check(root, &files);
    failures.extend(history::check(root, &files));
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
    failures.extend(names::check(root, &files, &read));
    failures.extend(shape::check(root, &read));
    failures.extend(words::check(root, &read));
    failures.extend(acronyms::check(root, &read));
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
        failures.extend(checks::check(root, &standards));
    }
    failures.extend(specs::check(root, &files, &areas));
    failures.extend(adrs::check(root, &files, &adrs));
    failures
}

#[cfg(test)]
mod tests;
