//! The table of the checks of CI, in `docs/operations/ci.md` (DOC-12).

use std::collections::BTreeMap;
use std::path::Path;

use crate::failure::Failure;
use crate::markdown;
use crate::repo::standards::{self, Standards};
use crate::walk;

/// The document that holds the table.
pub const CI: &str = "docs/operations/ci.md";

/// The title of the section of level 2 of [`CI`] that holds the table.
const SECTION: &str = "The checks";

/// The table's header.
const HEADER: [&str; 3] = ["Check", "Task", "Enforces"];

/// The file whose recipes are the tasks.
const JUSTFILE: &str = "justfile";

/// The kind of check that the task of the same name runs, besides those of the form `ci: <task>`.
const LINT: &str = "lint";

/// Fails where [`CI`] or [`JUSTFILE`] can't be read as text ([`walk::read`]), with the failure
/// of the first of the two that can't, alone; where a table of the section of level 2 of [`CI`]
/// titled [`SECTION`] can't be read ([`markdown::tables`]), with the failure of the first that
/// can't, alone; where [`CI`] holds no one such section, or that section no one table of
/// [`HEADER`]; on each row whose `Task` cell is no one span of code font that names a recipe of
/// [`JUSTFILE`] ([`recipes`]), or whose `Enforces` cell is not one ID or more of a rule's form
/// ([`standards::is_rule_id`]), with one `, ` between each two and nothing else; on each task
/// that a rule's `Check` line names ([`tasks_of`]) and no row's `Task` cell does; and on each row
/// whose `Enforces` cell lacks a rule whose `Check` line names the row's task, or lists a rule
/// whose line doesn't.
pub fn check(root: &Path, standards: &Standards) -> Vec<Failure> {
    let (text, justfile) = match (walk::read(root, CI), walk::read(root, JUSTFILE)) {
        (Ok(text), Ok(justfile)) => (text, justfile),
        (Err(failure), _) | (_, Err(failure)) => return vec![failure],
    };
    let recipes = recipes(&justfile);
    let mut expected: BTreeMap<String, Vec<&str>> = BTreeMap::new();
    for rule in &standards.rules {
        for task in tasks_of(rule) {
            expected.entry(task).or_default().push(&rule.id);
        }
    }
    let lines = markdown::lines(&text);
    let tables = match markdown::section(&lines, 2, SECTION)
        .map(|section| markdown::tables(CI, section.body))
        .transpose()
    {
        Ok(tables) => tables.unwrap_or_default(),
        Err(failure) => return vec![failure],
    };
    let mut found = tables.into_iter().filter(|table| table.header == HEADER);
    let (Some(table), None) = (found.next(), found.next()) else {
        return vec![Failure::file(
            CI,
            format!(
                "no one section `## {SECTION}` with one table of the columns {HEADER:?} (DOC-12)"
            ),
        )];
    };
    let mut failures = Vec::new();
    let mut rows: Vec<String> = Vec::new();
    for row in &table.rows {
        let (task, found) = read_row(row, &recipes, &expected);
        failures.extend(found);
        rows.extend(task);
    }
    for (task, ids) in &expected {
        if !rows.contains(task) {
            failures.push(Failure::at(
                CI,
                table.line,
                format!(
                    "no row names `{task}`, which the Check of {} names (DOC-12)",
                    ids.join(", ")
                ),
            ));
        }
    }
    failures
}

/// The task of `row`, where its cells can be read, and the failures of the row that [`check`]
/// names, against `recipes` and the rules that `expected` gives each task.
fn read_row(
    row: &markdown::Row,
    recipes: &[&str],
    expected: &BTreeMap<String, Vec<&str>>,
) -> (Option<String>, Vec<Failure>) {
    let task = match markdown::code_items(&row.cells[1], ",").as_deref() {
        Ok([task]) if recipes.contains(task) => (*task).to_owned(),
        _ => {
            let message = format!(
                "{} is no task of the justfile in code font (DOC-12)",
                row.cells[1]
            );
            return (None, vec![Failure::at(CI, row.line, message)]);
        }
    };
    let listed: Vec<&str> = row.cells[2].split(", ").collect();
    if listed.iter().any(|id| !standards::is_rule_id(id)) {
        let message = format!(
            "{} is not one ID or more of a rule's form, with one `, ` between each two and nothing else (DOC-12)",
            row.cells[2]
        );
        return (Some(task), vec![Failure::at(CI, row.line, message)]);
    }
    let named = expected.get(&task).cloned().unwrap_or_default();
    let mut failures = Vec::new();
    for id in named.iter().filter(|id| !listed.contains(id)) {
        failures.push(Failure::at(
            CI,
            row.line,
            format!("the row of `{task}` doesn't list {id}, whose Check names it (DOC-12)"),
        ));
    }
    for id in listed.iter().filter(|id| !named.contains(id)) {
        failures.push(Failure::at(
            CI,
            row.line,
            format!("the row of `{task}` lists {id}, whose Check doesn't name it (DOC-12)"),
        ));
    }
    (Some(task), failures)
}

/// The tasks that `rule`'s `Check` line names: the name after `ci: ` of each span that starts with
/// it, and [`LINT`] where a span is [`LINT`].
fn tasks_of(rule: &standards::Rule) -> Vec<String> {
    let mut tasks: Vec<String> = rule
        .check
        .iter()
        .filter_map(|kind| kind.strip_prefix("ci: "))
        .map(str::to_owned)
        .collect();
    if rule.names(LINT) && !tasks.iter().any(|task| task == LINT) {
        tasks.push(LINT.to_owned());
    }
    tasks
}

/// The names of the recipes of `justfile`: of each line that starts with a small letter of ASCII,
/// the text before its first space or `:`, where its first `:` is not followed by `=`.
fn recipes(justfile: &str) -> Vec<&str> {
    justfile
        .lines()
        .filter(|line| line.starts_with(|c: char| c.is_ascii_lowercase()))
        .filter(|line| {
            line.find(':')
                .is_some_and(|colon| !line[colon + 1..].starts_with('='))
        })
        .filter_map(|line| line.split([' ', ':']).next())
        .collect()
}

#[cfg(test)]
mod tests;
