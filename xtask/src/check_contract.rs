//! `check-contract`: each operation and each frame of the copy of the contract stands in one of
//! three places (ADR-0002, DOC-14).

use std::path::Path;

use serde_json::{Map, Value};

use crate::failure::Failure;
use crate::markdown;
use crate::repo::{plan, specs};
use crate::walk;

/// The copy of the contract.
pub const CONTRACT: &str = "contract/openapi.json";

/// The list of what the client leaves unused of the contract.
pub const UNUSED: &str = "contract/unused.json";

/// The keys of a path of the contract that are operations.
const METHODS: [&str; 5] = ["get", "post", "put", "patch", "delete"];

/// What the contract holds, each operation as `GET /v1/capabilities`, and each frame by the name
/// of its event, with the text of [`CONTRACT`] that they were read from.
struct Contract {
    operations: Vec<String>,
    frames: Vec<String>,
    text: String,
}

/// Where an item stands.
#[derive(Clone)]
struct Place {
    path: String,
    line: Option<usize>,
}

impl Place {
    fn failure(&self, message: String) -> Failure {
        Failure {
            path: self.path.clone(),
            line: self.line,
            message,
        }
    }
}

impl std::fmt::Display for Place {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self.line {
            Some(line) => write!(f, "{}:{line}", self.path),
            None => write!(f, "{}", self.path),
        }
    }
}

/// Whether `method` is one of [`METHODS`] in capitals: `GET`, `POST`, `PUT`, `PATCH` or `DELETE`.
fn is_method(method: &str) -> bool {
    METHODS.iter().any(|known| known.to_uppercase() == method)
}

/// Whether `text` has the form of an operation: a method ([`is_method`]), one space, and a path
/// that starts with `/` and holds no white space ([`char::is_whitespace`]).
fn is_operation(text: &str) -> bool {
    text.split_once(' ').is_some_and(|(method, path)| {
        is_method(method) && path.starts_with('/') && !path.contains(char::is_whitespace)
    })
}

/// Whether `text` starts as an operation: it holds white space, and its text before the first is
/// a method ([`is_method`]).
fn starts_as_operation(text: &str) -> bool {
    text.split_once(char::is_whitespace)
        .is_some_and(|(method, _)| is_method(method))
}

/// Reads the contract: an operation for each key of [`METHODS`] under each key of `paths`, and a
/// frame for each schema that `components.schemas.Frame.oneOf` references by `$ref`, named by the
/// `const`, or the one value of the `enum`, of its property `event`.
fn contract(root: &Path) -> Result<Contract, Failure> {
    let text = walk::read(root, CONTRACT)?;
    let json: Value = serde_json::from_str(&text)
        .map_err(|error| Failure::file(CONTRACT, format!("is no JSON: {error}")))?;
    let paths = json
        .get("paths")
        .and_then(Value::as_object)
        .ok_or_else(|| Failure::file(CONTRACT, "has no object `paths`"))?;
    let mut operations = Vec::new();
    for (path, item) in paths {
        let item = item
            .as_object()
            .ok_or_else(|| Failure::file(CONTRACT, format!("the path {path} is no object")))?;
        for method in METHODS.iter().filter(|method| item.contains_key(**method)) {
            operations.push(format!("{} {path}", method.to_uppercase()));
        }
    }
    let schemas = json
        .pointer("/components/schemas")
        .and_then(Value::as_object);
    let refs = json
        .pointer("/components/schemas/Frame/oneOf")
        .and_then(Value::as_array)
        .ok_or_else(|| Failure::file(CONTRACT, "has no list `components.schemas.Frame.oneOf`"))?;
    let mut frames = Vec::new();
    for reference in refs {
        let target = reference
            .get("$ref")
            .and_then(Value::as_str)
            .unwrap_or_default();
        let event = target
            .strip_prefix("#/components/schemas/")
            .and_then(|name| schemas.and_then(|schemas| schemas.get(name)))
            .and_then(|schema| schema.pointer("/properties/event"));
        let name = event.and_then(|event| {
            match (
                event.get("const"),
                event.get("enum").and_then(Value::as_array),
            ) {
                (Some(value), _) => value.as_str(),
                (None, Some(values)) if values.len() == 1 => values[0].as_str(),
                _ => None,
            }
        });
        let name = name.ok_or_else(|| {
            Failure::file(CONTRACT, format!("the frame {reference} names no schema whose property `event` has a `const` or one `enum`"))
        })?;
        frames.push(name.to_owned());
    }
    Ok(Contract {
        operations,
        frames,
        text,
    })
}

/// The line of `text` that first holds `needle`.
fn line_of(text: &str, needle: &str) -> Option<usize> {
    text.lines()
        .position(|line| line.contains(needle))
        .map(|at| at + 1)
}

/// The items of [`UNUSED`], each with whether it stands as an operation, and its place. Adds to
/// `failures` what [`check`] says of the file, and gives no item of an entry that fails.
fn unused(root: &Path, failures: &mut Vec<Failure>) -> Vec<(String, bool, Place)> {
    let text = match walk::read(root, UNUSED) {
        Ok(text) => text,
        Err(failure) => {
            failures.push(failure);
            return Vec::new();
        }
    };
    let json: Value = match serde_json::from_str(&text) {
        Ok(json) => json,
        Err(error) => {
            failures.push(Failure::file(UNUSED, format!("is no JSON: {error}")));
            return Vec::new();
        }
    };
    let Some(lists) = json.as_object().filter(|lists| {
        lists.len() == 2
            && ["operations", "frames"]
                .iter()
                .all(|key| lists.get(*key).is_some_and(Value::is_array))
    }) else {
        failures.push(Failure::file(
            UNUSED,
            "is no object of only the lists `operations` and `frames`",
        ));
        return Vec::new();
    };
    let mut items = Vec::new();
    for (list, key, operation) in [
        ("operations", "operation", true),
        ("frames", "frame", false),
    ] {
        for entry in lists[list].as_array().into_iter().flatten() {
            let shown = entry.to_string();
            let place = Place {
                path: UNUSED.to_owned(),
                line: entry
                    .get(key)
                    .and_then(Value::as_str)
                    .and_then(|item| line_of(&text, &format!("\"{item}\""))),
            };
            match read_entry(entry.as_object(), key) {
                Ok(item) => items.push((item, operation, place)),
                Err(message) => {
                    failures.push(place.failure(format!("the entry {shown} of `{list}` {message}")))
                }
            }
        }
    }
    items
}

fn read_entry(entry: Option<&Map<String, Value>>, key: &str) -> Result<String, &'static str> {
    let entry = entry
        .filter(|entry| entry.len() == 2)
        .ok_or("is no object of only the item and its `reason`")?;
    let item = entry
        .get(key)
        .and_then(Value::as_str)
        .ok_or("names no item as a string")?;
    let reason = entry
        .get("reason")
        .and_then(Value::as_str)
        .ok_or("has no `reason` as a string")?;
    if reason.trim().is_empty() {
        return Err("has an empty `reason`");
    }
    Ok(item.to_owned())
}

/// Fails where [`CONTRACT`] can't be read as [`contract`] says, with that failure alone, and
/// otherwise where:
/// - an operation of the contract is the text of no item that stands as an operation, or of
///   two, and a frame of the contract the text of no item that stands as a frame, or of two;
/// - an item that stands as an operation is no operation of the contract, and one that stands
///   as a frame no frame of it;
/// - a row of a table of a spec's section [`specs::CONTRACT`], whose first cell holds an item,
///   lists in its last cell other than the behaviors of the spec that name the item
///   ([`rows_of`]).
///
/// The items, in three places:
/// - while [`plan::PLAN`] exists, in the first table of its section [`plan::AREAS`], each item of
///   the column Operations stands as an operation, and each of the column Frames as a frame
///   ([`plan::read`], whose failures the check reports);
/// - in the section [`specs::CONTRACT`] of each spec, each span of code font
///   ([`specs::Spec::contract_spans`]) that has the form of an operation ([`is_operation`])
///   stands as an operation, and each other that is a frame of the contract stands as a frame.
///   The check fails where [`walk::files`] fails, with that failure, and then reads no spec. It
///   fails, too, with each failure of [`specs::read`], and on each other span that starts as an
///   operation ([`starts_as_operation`]), such as `GET /v1/members extra`;
/// - in [`UNUSED`], each item of `operations` stands as an operation, and each of `frames` as a
///   frame. The check fails where the file can't be read as text ([`walk::read`]), is no JSON, or
///   is no object of only the lists `operations`, of objects of only a string `operation` and a
///   string `reason`, and `frames`, of objects of only a string `frame` and a string `reason`, or
///   where a reason is empty or only white space ([`str::trim`]).
pub fn check(root: &Path) -> Vec<Failure> {
    let contract = match contract(root) {
        Ok(contract) => contract,
        Err(failure) => return vec![failure],
    };
    let mut failures = Vec::new();
    let items = items(root, &contract, &mut failures);
    for (item, operation, place) in &items {
        let held = if *operation {
            &contract.operations
        } else {
            &contract.frames
        };
        if !held.contains(item) {
            let kind = if *operation { "operation" } else { "frame" };
            failures.push(place.failure(format!("`{item}` is no {kind} of the contract")));
        }
    }
    one_place_each(&contract, &items, &mut failures);
    failures
}

/// Each item of the three places that [`check`] names: its text, whether it stands as an
/// operation, and where it stands. What can't be read of a place is a failure.
fn items(
    root: &Path,
    contract: &Contract,
    failures: &mut Vec<Failure>,
) -> Vec<(String, bool, Place)> {
    let mut items: Vec<(String, bool, Place)> = Vec::new();
    if let Some((plan, read)) = plan::read(root) {
        failures.extend(read);
        for row in plan.rows {
            let place = Place {
                path: plan::PLAN.to_owned(),
                line: Some(row.line),
            };
            items.extend(
                row.operations
                    .into_iter()
                    .map(|item| (item, true, place.clone())),
            );
            items.extend(
                row.frames
                    .into_iter()
                    .map(|item| (item, false, place.clone())),
            );
        }
    }
    match walk::files(root) {
        Ok(files) => {
            let (specs, read) = specs::read(root, &files);
            failures.extend(read);
            for spec in &specs {
                rows_of(spec, failures);
                for (span, line) in spec.contract_spans() {
                    let place = Place {
                        path: spec.path.clone(),
                        line: Some(line),
                    };
                    if is_operation(&span) {
                        items.push((span, true, place));
                    } else if contract.frames.contains(&span) {
                        items.push((span, false, place));
                    } else if starts_as_operation(&span) {
                        failures.push(place.failure(format!(
                            "`{span}` is no operation that the check reads: a method, one space and a path that starts with `/` and holds no white space"
                        )));
                    }
                }
            }
        }
        Err(failure) => failures.push(failure),
    }
    items.extend(unused(root, failures));
    items
}

/// Fails where a table of the section [`specs::CONTRACT`] of `spec` can't be read, at the first that
/// can't and with that alone, and on each row of each table whose first cell is one span of code font, and whose last is not the list of the
/// behaviors of `spec` whose statements hold a span of the same text, as [`listed`] writes it, or whose
/// item no such statement holds.
fn rows_of(spec: &specs::Spec, failures: &mut Vec<Failure>) {
    let lines = spec.lines();
    let Some(section) = markdown::section(&lines, 2, specs::CONTRACT) else {
        return;
    };
    let tables = match markdown::tables(&spec.path, section.body) {
        Ok(tables) => tables,
        Err(failure) => {
            failures.push(failure);
            return;
        }
    };
    let (behaviors, _) = spec.behaviors();
    for row in tables.iter().flat_map(|table| &table.rows) {
        let (Some(first), Some(last)) = (row.cells.first(), row.cells.last()) else {
            continue;
        };
        let [item] = markdown::code_spans(first)[..] else {
            continue;
        };
        let naming: Vec<u32> = behaviors
            .iter()
            .filter(|behavior| {
                markdown::code_spans(&behavior.statement)
                    .iter()
                    .any(|span| span.content == item.content)
            })
            .map(|behavior| behavior.number)
            .collect();
        if naming.is_empty() {
            failures.push(Failure::at(
                &spec.path,
                row.line,
                format!(
                    "`{}` stands in the section Contract, and no behavior names it in code font (DOC-14)",
                    item.content
                ),
            ));
            continue;
        }
        let expected = listed(&spec.area.to_uppercase(), naming);
        if *last != expected {
            failures.push(Failure::at(
                &spec.path,
                row.line,
                format!(
                    "the row of `{}` lists `{last}`, where the behaviors that name it in code font are `{expected}` (DOC-14)",
                    item.content
                ),
            ));
        }
    }
}

/// The IDs of the area `area`, in capitals, whose numbers are `numbers`, in their order, with `, `
/// between them, and with three or more numbers that follow each other as the first and the last
/// with ` to ` between them.
fn listed(area: &str, mut numbers: Vec<u32>) -> String {
    numbers.sort_unstable();
    let mut runs: Vec<(u32, u32)> = Vec::new();
    for number in numbers {
        match runs.last_mut() {
            Some((_, last)) if *last + 1 == number => *last = number,
            _ => runs.push((number, number)),
        }
    }
    let id = |number: u32| format!("{area}-{number:03}");
    let shown: Vec<String> = runs
        .into_iter()
        .map(|(first, last)| match last - first {
            0 => id(first),
            1 => format!("{}, {}", id(first), id(last)),
            _ => format!("{} to {}", id(first), id(last)),
        })
        .collect();
    shown.join(", ")
}

/// Fails on each operation and each frame of `contract` that is the text of no item of `items`
/// that stands as its kind, and at each place after the first where it is the text of one.
fn one_place_each(
    contract: &Contract,
    items: &[(String, bool, Place)],
    failures: &mut Vec<Failure>,
) {
    let all = contract
        .operations
        .iter()
        .map(|item| (item, true))
        .chain(contract.frames.iter().map(|item| (item, false)));
    for (item, operation) in all {
        let places: Vec<&Place> = items
            .iter()
            .filter(|(found, as_operation, _)| found == item && *as_operation == operation)
            .map(|(_, _, place)| place)
            .collect();
        let needle = if operation {
            item.split_once(' ').map_or(item.as_str(), |(_, path)| path)
        } else {
            item
        };
        match places.as_slice() {
            [] => failures.push(Failure {
                path: CONTRACT.to_owned(),
                line: line_of(&contract.text, &format!("\"{needle}\"")),
                message: format!("`{item}` stands in no row of the plan, no spec's Contract section and not in {UNUSED}"),
            }),
            [first, rest @ ..] => {
                for place in rest {
                    failures.push(place.failure(format!("`{item}` stands here and at {first}: it stands in one place")));
                }
            }
        }
    }
}

#[cfg(test)]
mod tests;
