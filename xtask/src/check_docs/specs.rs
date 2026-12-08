//! The format of the specs (DOC-08).

use std::path::Path;

use crate::failure::Failure;
use crate::markdown;
use crate::repo::plan;
use crate::repo::specs::{self, Spec};
use crate::walk;

/// A spec's sections of level 2, in their order. A spec has [`specs::CONTRACT`] where its area
/// holds operations or frames.
const SECTIONS: [&str; 6] = [
    "Purpose",
    specs::CONTRACT,
    "Boards",
    specs::BEHAVIORS,
    "Design",
    "Open design questions",
];

/// The title of the section of the specs' README that links each spec.
const INDEX: &str = "Specs";

/// Fails on what [`specs::read`] and [`specs::Spec::behaviors`] fail on, and, for each spec:
/// - where its area is none of `areas`;
/// - where its sections of level 2 are not those of [`SECTIONS`], in that order, with
///   [`specs::CONTRACT`] where the first table of the plan's [`plan::AREAS`] names its area, and
///   without it where the plan's second table does; where neither names it, or the plan doesn't
///   exist, with it or without it;
/// - on each section of level 2 that holds no line but blank ones;
/// - on each row of its behaviors whose last cell is not its ID's test prefix
///   ([`specs::Behavior::prefix`]) in code font, and each ID that an earlier row gives;
/// - where a line of [`specs::BEHAVIORS`] that starts with `ID ` or `IDs ` is not the section's
///   first line that isn't blank, or is not `ID NNN is retired.`, `IDs NNN and NNN are retired.`
///   or `IDs NNN, NNN and NNN are retired.` (with as many `NNN, ` as it needs), each `NNN` three
///   digits of ASCII;
/// - on each number from 001 to the highest that a row or that line names that both name, or that
///   that line names twice, or that neither names;
/// - where no link of the section `## Specs` of [`specs::README`] names the spec, or the README
///   has no one such section.
pub fn check(root: &Path, files: &[String], areas: &[String]) -> Vec<Failure> {
    let (specs, mut failures) = specs::read(root, files);
    let plan = plan::read(root).map(|(plan, _)| plan);
    let index = index(root, &specs, &mut failures);
    for spec in &specs {
        if !areas.contains(&spec.area) {
            failures.push(Failure::file(
                &spec.path,
                format!("a spec of `{}`, which is no area (DOC-08)", spec.area),
            ));
        }
        let contract = plan
            .as_ref()
            .and_then(|plan| plan.areas.iter().find(|area| area.name == spec.area))
            .map(|area| area.holds_contract);
        sections(spec, contract, &mut failures);
        behaviors(spec, &mut failures);
        if !index.contains(&spec.path) {
            failures.push(Failure::file(
                &spec.path,
                format!(
                    "no link of the section `## {INDEX}` of {} names the spec (DOC-08)",
                    specs::README
                ),
            ));
        }
    }
    failures
}

/// The path that each link of the README's section [`INDEX`] names, where there are specs.
fn index(root: &Path, specs: &[Spec], failures: &mut Vec<Failure>) -> Vec<String> {
    if specs.is_empty() {
        return Vec::new();
    }
    let Ok(text) = walk::read(root, specs::README) else {
        return Vec::new();
    };
    let lines = markdown::lines(&text);
    let Some(section) = markdown::section(&lines, 2, INDEX) else {
        failures.push(Failure::file(
            specs::README,
            format!("no one section `## {INDEX}` links the specs (DOC-08)"),
        ));
        return Vec::new();
    };
    section
        .body
        .iter()
        .filter(|line| !line.fenced)
        .flat_map(|line| markdown::links(line.text))
        .filter_map(|link| {
            walk::resolve(
                specs::DIR,
                link.target.split('#').next().unwrap_or_default(),
            )
        })
        .collect()
}

fn sections(spec: &Spec, contract: Option<bool>, failures: &mut Vec<Failure>) {
    let lines = spec.lines();
    let found = markdown::sections(&lines, 2);
    for section in &found {
        if section.body.iter().all(|line| line.text.trim().is_empty()) {
            failures.push(Failure::at(
                &spec.path,
                section.line,
                format!(
                    "the section {} is empty: one with nothing reads `None.` (DOC-08)",
                    section.title
                ),
            ));
        }
    }
    let titles: Vec<&str> = found.iter().map(|section| section.title).collect();
    let without: Vec<&str> = SECTIONS
        .iter()
        .copied()
        .filter(|title| *title != specs::CONTRACT)
        .collect();
    let fits = match contract {
        Some(true) => titles == SECTIONS,
        Some(false) => titles == without,
        None => titles == SECTIONS || titles == without,
    };
    if !fits {
        let expected = if contract == Some(false) {
            without
        } else {
            SECTIONS.to_vec()
        };
        failures.push(Failure::file(
            &spec.path,
            format!(
                "the sections are {titles:?}, where the spec of `{}` has {expected:?} (DOC-08)",
                spec.area
            ),
        ));
    }
}

fn behaviors(spec: &Spec, failures: &mut Vec<Failure>) {
    let (behaviors, read) = spec.behaviors();
    failures.extend(read);
    let mut numbers: Vec<(u32, usize)> = Vec::new();
    for behavior in &behaviors {
        let prefix = format!("`{}`", behavior.prefix());
        if behavior.prefix_cell != prefix {
            failures.push(Failure::at(
                &spec.path,
                behavior.line,
                format!("the test prefix of {} is {prefix} (DOC-08)", behavior.id),
            ));
        }
        if numbers.iter().any(|(number, _)| *number == behavior.number) {
            failures.push(Failure::at(
                &spec.path,
                behavior.line,
                format!("a second row of {} (DOC-08)", behavior.id),
            ));
        } else {
            numbers.push((behavior.number, behavior.line));
        }
    }
    let lines = spec.lines();
    let retired = markdown::section(&lines, 2, specs::BEHAVIORS)
        .map(|section| retired(spec, section.body, failures))
        .unwrap_or_default();
    let highest = numbers
        .iter()
        .chain(&retired)
        .map(|(number, _)| *number)
        .max()
        .unwrap_or(0);
    for number in 1..=highest {
        let rows = numbers.iter().filter(|(found, _)| *found == number).count();
        let named = retired
            .iter()
            .filter(|(found, _)| *found == number)
            .collect::<Vec<_>>();
        let message = match (rows, named.as_slice()) {
            (0, []) => format!("{number:03} is no behavior's and is not retired (DOC-08)"),
            (_, [(_, line), ..]) if rows > 0 => {
                format!("{number:03} is a behavior's and is retired at line {line} too (DOC-08)")
            }
            (_, [_, _, ..]) => format!("{number:03} is retired twice (DOC-08)"),
            _ => continue,
        };
        failures.push(Failure::file(&spec.path, message));
    }
}

/// The retired numbers that the line at the top of `body` names, each with the line.
fn retired(
    spec: &Spec,
    body: &[markdown::Line<'_>],
    failures: &mut Vec<Failure>,
) -> Vec<(u32, usize)> {
    let first = body.iter().position(|line| !line.text.trim().is_empty());
    let mut numbers = Vec::new();
    for (at, line) in body.iter().enumerate().filter(|(_, line)| !line.fenced) {
        let text = line.text.trim();
        if !(text.starts_with("ID ") || text.starts_with("IDs ")) {
            continue;
        }
        let read = if Some(at) == first {
            read_retired(text)
        } else {
            None
        };
        match read {
            Some(read) => numbers.extend(read.into_iter().map(|number| (number, line.number))),
            None => failures.push(Failure::at(
                &spec.path,
                line.number,
                "retired IDs are named first in Behaviors, as `ID 009 is retired.` or `IDs 014 and 015 are retired.` (DOC-08)",
            )),
        }
    }
    numbers
}

/// The numbers of `ID NNN is retired.`, `IDs NNN and NNN are retired.` and
/// `IDs NNN, NNN and NNN are retired.`.
fn read_retired(text: &str) -> Option<Vec<u32>> {
    let number = |digits: &str| {
        (digits.len() == 3 && digits.chars().all(|c| c.is_ascii_digit()))
            .then(|| digits.parse().ok())?
    };
    if let Some(digits) = text
        .strip_prefix("ID ")
        .and_then(|rest| rest.strip_suffix(" is retired."))
    {
        return Some(vec![number(digits)?]);
    }
    let list = text.strip_prefix("IDs ")?.strip_suffix(" are retired.")?;
    let (most, last) = list.rsplit_once(" and ")?;
    let mut numbers: Vec<u32> = most.split(", ").map(number).collect::<Option<_>>()?;
    numbers.push(number(last)?);
    Some(numbers)
}

#[cfg(test)]
mod tests;
