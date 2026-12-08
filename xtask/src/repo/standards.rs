//! The rules, as the standards' README and the files that it lists give them.

use std::path::Path;

use crate::failure::Failure;
use crate::markdown;
use crate::walk;

/// The standards' README.
pub const README: &str = "docs/standards/README.md";

/// The directory of the rules.
pub const DIR: &str = "docs/standards";

/// The header of the README's table that gives each file of rules its prefix.
pub const FILES_HEADER: [&str; 3] = ["Prefix", "File", "Covers"];

/// The header of the README's table that lists the kinds of check.
pub const KINDS_HEADER: [&str; 2] = ["Check", "Meaning"];

/// What the standards say of the rules.
#[derive(Debug, Default)]
pub struct Standards {
    /// Each row of the table of [`FILES_HEADER`], but a row that [`read`] can't read, which gives
    /// nothing.
    pub files: Vec<RuleFile>,
    /// The content of the code font of each row of the table of [`KINDS_HEADER`], such as
    /// `review` or `ci: <task>`, but of a row that [`read`] can't read, which gives nothing.
    pub kinds: Vec<String>,
    /// Each rule ([`rules_of`]) of the files of [`Standards::files`] that can be read as text
    /// ([`walk::read`]).
    pub rules: Vec<Rule>,
}

/// A file of rules and the prefix of its rules' IDs.
#[derive(Debug)]
pub struct RuleFile {
    pub prefix: String,
    /// Relative to the root.
    pub path: String,
}

/// What the line of a rule's check starts with.
pub const CHECK: &str = "- Check: ";

/// A rule: a heading of level 3 whose first word is the ID, its file's prefix, `-` and digits.
#[derive(Debug)]
pub struct Rule {
    pub id: String,
    pub path: String,
    /// The line of its heading.
    pub line: usize,
    /// The content of each span of code font of its first line that starts with [`CHECK`], outside
    /// a fenced code block, before the next heading of level 1, 2 or 3, such as `test` or
    /// `ci: check-repository`.
    pub check: Vec<String>,
}

impl Rule {
    /// Whether its `Check` line names `kind`.
    pub fn names(&self, kind: &str) -> bool {
        self.check.iter().any(|named| named == kind)
    }

    /// Whether its `Check` line names a task of CI, a span that starts with `ci: `.
    pub fn names_ci(&self) -> bool {
        self.check.iter().any(|named| named.starts_with("ci: "))
    }
}

/// Whether `id` has the form of a rule's ID: capital letters, `-` and digits.
pub fn is_rule_id(id: &str) -> bool {
    id.split_once('-').is_some_and(|(prefix, number)| {
        !prefix.is_empty()
            && prefix.chars().all(|c| c.is_ascii_uppercase())
            && !number.is_empty()
            && number.chars().all(|c| c.is_ascii_digit())
    })
}

/// The standards, as far as [`README`] can be read, and each failure of reading it.
///
/// # Errors
///
/// Fails where [`README`] can't be read, or a table of it can't ([`markdown::tables`]), with that
/// failure alone and standards that hold nothing; where it holds no one table of [`FILES_HEADER`]
/// or of [`KINDS_HEADER`]; where a row of the first has a prefix that is no span of code font of
/// capital letters, or a file that is no link to a file of [`DIR`]; and where a row of the second
/// has a kind that is no span of code font. Such a row gives nothing. A file that a row names and
/// that doesn't exist, or can't be read as text, has no rules: the check of the links fails on
/// it.
pub fn read(root: &Path) -> (Standards, Vec<Failure>) {
    let mut standards = Standards::default();
    let text = match walk::read(root, README) {
        Ok(text) => text,
        Err(failure) => return (standards, vec![failure]),
    };
    let lines = markdown::lines(&text);
    let tables = match markdown::tables(README, &lines) {
        Ok(tables) => tables,
        Err(failure) => return (standards, vec![failure]),
    };
    let mut failures = Vec::new();
    let mut table_of = |header: &[&str]| {
        let mut found = tables.iter().filter(|table| table.header == header);
        match (found.next(), found.next()) {
            (Some(table), None) => table.rows.as_slice(),
            _ => {
                failures.push(Failure::file(
                    README,
                    format!("the README holds no one table of the columns {header:?}"),
                ));
                &[]
            }
        }
    };
    let (file_rows, kind_rows) = (table_of(&FILES_HEADER), table_of(&KINDS_HEADER));
    for row in file_rows {
        let prefix = match markdown::code_items(&row.cells[0], ",").as_deref() {
            Ok([prefix])
                if !prefix.is_empty() && prefix.chars().all(|c| c.is_ascii_uppercase()) =>
            {
                (*prefix).to_owned()
            }
            _ => {
                failures.push(Failure::at(
                    README,
                    row.line,
                    format!("`{}` is no prefix in code font", row.cells[0]),
                ));
                continue;
            }
        };
        let links = markdown::links(&row.cells[1]);
        let path = match links.as_slice() {
            [link] => walk::resolve(DIR, link.target)
                .filter(|path| walk::parent(path) == DIR && path.ends_with(".md")),
            _ => None,
        };
        let Some(path) = path else {
            failures.push(Failure::at(
                README,
                row.line,
                format!("`{}` is no link to a file of {DIR}", row.cells[1]),
            ));
            continue;
        };
        standards.files.push(RuleFile { prefix, path });
    }
    for row in kind_rows {
        match markdown::code_items(&row.cells[0], ",").as_deref() {
            Ok([kind]) => standards.kinds.push((*kind).to_owned()),
            _ => failures.push(Failure::at(
                README,
                row.line,
                format!("`{}` is no kind of check in code font", row.cells[0]),
            )),
        }
    }
    for file in &standards.files {
        if let Ok(text) = walk::read(root, &file.path) {
            standards
                .rules
                .extend(rules_of(&file.path, &file.prefix, &text));
        }
    }
    (standards, failures)
}

/// The rules of the file at `path`, whose IDs have `prefix`: each heading of level 3 whose first
/// word is `prefix`, `-` and digits.
pub fn rules_of(path: &str, prefix: &str, text: &str) -> Vec<Rule> {
    let mut rules: Vec<Rule> = Vec::new();
    let mut open = false;
    for line in &markdown::lines(text) {
        if let Some((level, heading)) = markdown::heading(line) {
            if level > 3 {
                continue;
            }
            let id = heading.split(' ').next().unwrap_or_default();
            open = level == 3
                && is_rule_id(id)
                && id.split_once('-').is_some_and(|(found, _)| found == prefix);
            if open {
                rules.push(Rule {
                    id: id.to_owned(),
                    path: path.to_owned(),
                    line: line.number,
                    check: Vec::new(),
                });
            }
            continue;
        }
        if !open || line.fenced {
            continue;
        }
        if let (Some(value), Some(rule)) = (line.text.strip_prefix(CHECK), rules.last_mut()) {
            rule.check = markdown::code_spans(value)
                .iter()
                .map(|span| span.content.to_owned())
                .collect();
            open = false;
        }
    }
    rules
}
