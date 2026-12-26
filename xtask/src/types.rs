//! `contract`: takes a newer contract as the copy, and makes the types of each half from the
//! copy (ARCH-04). `check-types`: the types of each half are what `contract` makes of the copy.
//!
//! The task reads the copy in the readers that follow, each of which names the keys that it reads
//! and those that it passes over:
//! - the copy's keys and those of its `components`, as [`COPY`] and [`COMPONENTS`] name them;
//! - each schema of `components.schemas`, and each schema inside one, by its keywords, which
//!   [`model::schemas`] and [`model::known`] read, each page of a list, which `page` of [`model`]
//!   reads, and the frames, by `Frame`, which [`paths::frames`] reads;
//! - each path and each operation, which [`paths::operations`] reads, its parameters and its body,
//!   which [`request`] reads, its answers, which [`answers::read`] reads, and each answer of
//!   `components.responses`, one that no operation refers to among them, which
//!   [`answers::components`] reads;
//! - each `$ref` to a schema, anywhere in the copy, which [`refs::check`] reads.
//!
//! A reader takes the value of each key that it reads in the JSON type that it reads it in, and
//! fails on a value of another type: through [`keys`] for a schema's `format` and `minimum` and a
//! parameter's `name`, `in`, `required`, `style` and `explode`, and by a refusal of its own for
//! each other key. Each other form fails the task, which names where the form stands in the copy,
//! and where it reads a form through a `$ref`, the place of the form that the reference names. What
//! the task passes over is what these readers name so, such as an operation's `summary`, each header of an
//! answer but `ETag`, and the `schema` of each media type whose body no type reads.
//!
//! A type of the shell checks a value's type, its `format` where that is `uuid`, in the form of
//! RFC 9562's text alone, `date-time`, `int32` or `int64`, that it is one of its `enum`'s values,
//! and that an integer whose `minimum` is 0 or more is no less than 0. It checks nothing else that
//! the schema's keywords bound, such as a text's length or its pattern, which are the API's to
//! hold.
//! A type refuses a field that it doesn't name where it is the window's request, the parameters
//! of the request's path or of its query, or a schema that a request's body reaches and no answer
//! does, of `additionalProperties: false`. The type of a schema that names no field and takes any,
//! as `{"type": "object"}` does, holds each field as JSON where a request's body reaches it and no
//! answer does ([`held::Sides::holds_any`]). Any other type passes over such a field, as the type
//! of an answer does (ARCH-07).
//!
//! The operations that [`paths::Operation::window`] names, those of [`paths::Operation::upload`],
//! whose body is a file that the person chose, and those of [`paths::Operation::download`], whose
//! answer is a file that the shell saves, are those that the window sends through the shell. Each has a
//! request of its own type, of the parameters of its path and its query, but those of a download that sign
//! its address ([`paths::SIGNED`]), the `etag` of `If-Match`, and,
//! but of an upload, its body, each where it takes it. The shell reads the body of each answer that is no
//! problem, but a download's, into the type that the copy gives its status.
//! The shell's types read each struct and each union of the copy, in the window's request and in
//! an answer's body, from an object alone, where serde reads one from a list too, and each `enum`
//! from a text alone, where serde reads one from an object whose one field names its value too, as
//! `objects.rs` of them says. The table of the operations names each answer that documents the
//! header `ETag`, and the window's type of such an answer holds its `etag`. A field that [`held`] names as the shell's
//! alone is in no type of the window's: a secret, whose type in the shell, `Secret`, has no
//! `Serialize` and clears its memory when it is dropped, which the shell's type of an answer
//! never writes and the type of a request's body reads as nothing, whatever the window gives for
//! it, and a field of the device in a request's body, which that type reads as nothing too
//! (SEC-01, SEC-02).
//!
//! The task writes each file as rustfmt, or Biome, would write it: `just fmt-check` reads the
//! files that `check-types` compares with what the task makes, so a file that the formatter would
//! write otherwise fails one of the two. [`rust`] writes an array, a tuple or an empty struct as
//! rustfmt does at its widths, and [`typescript`] writes a union over several lines where Biome
//! would, and fails on a field whose line Biome would break.

mod answers;
mod held;
mod keys;
mod model;
mod paths;
mod refs;
mod request;
mod rust;
mod typescript;

pub use rust::DIR as RUST_DIR;
pub use typescript::DIR as TYPESCRIPT_DIR;

#[cfg(test)]
mod tests;

use std::fs;
use std::path::Path;

use serde_json::Value;

use crate::check_contract::{self, CONTRACT};
use crate::failure::Failure;
use crate::{output, walk};

/// What the types are made from.
pub struct Model {
    pub schemas: Vec<model::Named>,
    pub frames: Vec<paths::Frame>,
    pub operations: Vec<paths::Operation>,
}

/// A form of the copy that no type is made from: where it stands in the copy, as a JSON
/// pointer, and what it is.
#[derive(Debug)]
pub struct Unread {
    at: String,
    what: String,
}

impl Unread {
    /// The form at `at` of the copy, which is `what`.
    pub fn at(at: &str, what: impl Into<String>) -> Self {
        Self {
            at: at.to_owned(),
            what: what.into(),
        }
    }

    /// The failure of [`CONTRACT`] that says it.
    fn failure(&self) -> Failure {
        Failure::file(CONTRACT, format!("{} {}", self.at, self.what))
    }
}

/// `text` in the form of a name of a type: each run of letters and digits with its first letter
/// in capitals, and nothing between them, as `member.joined` gives `MemberJoined`.
pub fn pascal(text: &str) -> String {
    text.split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|part| !part.is_empty())
        .map(|part| {
            let mut chars = part.chars();
            chars.next().map_or_else(String::new, |first| {
                first.to_ascii_uppercase().to_string() + chars.as_str()
            })
        })
        .collect()
}

/// The keys of the copy that the types read, `paths` and `components`, and those that they pass
/// over, its `openapi` and its `info`.
const COPY: [&str; 4] = ["paths", "components", "openapi", "info"];

/// The keys of the copy's `components` that the types read, `schemas` and `responses`, and the
/// one that they pass over, `securitySchemes`, the ways in which the API takes a request's
/// credentials, of which the shell sends the access token where an operation's `x-access` says
/// (SHELL-028).
const COMPONENTS: [&str; 3] = ["schemas", "responses", "securitySchemes"];

/// Reads the copy of the contract into what the types are made from.
fn read(text: &str) -> Result<Model, Failure> {
    let contract: Value = serde_json::from_str(text)
        .map_err(|error| Failure::file(CONTRACT, format!("is no JSON: {error}")))?;
    let read = || -> Result<Model, Unread> {
        answers::known(&contract, &COPY, "/")?;
        let components = contract.get("components").unwrap_or(&Value::Null);
        answers::known(components, &COMPONENTS, "/components")?;
        refs::check(&contract)?;
        answers::components(&contract)?;
        Ok(Model {
            schemas: model::schemas(&contract)?,
            frames: paths::frames(&contract)?,
            operations: paths::operations(&contract)?,
        })
    };
    read().map_err(|unread| unread.failure())
}

/// The files that `contract` makes of the contract `text`, each by its path from the root, with
/// its text.
fn files_of(text: &str) -> Result<Vec<(String, String)>, Failure> {
    let model = read(text)?;
    let mut files = rust::files(&model).map_err(|unread| unread.failure())?;
    files.extend(typescript::files(&model).map_err(|unread| unread.failure())?);
    Ok(files)
}

/// The files that `contract` makes of the copy at `root`, each by its path from the root, with
/// its text.
fn made(root: &Path) -> Result<Vec<(String, String)>, Failure> {
    files_of(&walk::read(root, CONTRACT)?)
}

/// Fails where [`made`] fails, or [`walk::files`] can't find the repository's files, with that
/// failure alone, and otherwise on each file that it makes whose text in the repository is
/// other, and on each other file of the directories of the types, [`rust::DIR`] and
/// [`typescript::DIR`], as [`walk::files`] finds them.
pub fn check(root: &Path) -> Vec<Failure> {
    let files = match made(root) {
        Ok(files) => files,
        Err(failure) => return vec![failure],
    };
    let found = match walk::files(root) {
        Ok(found) => found,
        Err(failure) => return vec![failure],
    };
    let mut failures = Vec::new();
    for (path, text) in &files {
        if fs::read_to_string(root.join(path)).ok().as_deref() != Some(text.as_str()) {
            failures.push(Failure::file(
                path,
                "is not what `just contract` makes of the copy of the contract (ARCH-04)",
            ));
        }
    }
    let other = found
        .iter()
        .filter(|path| path.starts_with(rust::DIR) || path.starts_with(typescript::DIR))
        .filter(|path| !files.iter().any(|(made, _)| made == *path));
    for path in other {
        failures.push(Failure::file(
            path,
            "is no file that `just contract` makes of the copy of the contract (ARCH-04)",
        ));
    }
    failures
}

/// Takes the file at `arguments`' one path, where it names one, as the copy of the contract,
/// once the types of both halves are made from it, writes the types that the copy makes in place
/// of what the directories of the types held, and fails with what `check-contract` finds of the
/// copy, such as an operation that no area holds.
///
/// # Errors
///
/// Fails on more than one argument, and where the file can't be read or the types can't be made
/// from it, which leaves the copy as it was. Fails, too, where the copy can't be written, where
/// the copy as it stands then can't be read or the types can't be made from it, where a
/// directory of the types can't be removed or made, where a type can't be written, and where
/// `check-contract` fails, with its failures.
pub fn run(root: &Path, arguments: &[String]) -> Result<(), String> {
    match arguments {
        [] => {}
        [file] => {
            let text = fs::read_to_string(file)
                .map_err(|error| format!("{file} can't be read: {error}"))?;
            files_of(&text).map_err(|failure| failure.to_string().replacen(CONTRACT, file, 1))?;
            fs::write(root.join(CONTRACT), text)
                .map_err(|error| format!("{CONTRACT} can't be written: {error}"))?;
        }
        _ => return Err("`contract` takes one file at most".to_owned()),
    }
    let files = made(root).map_err(|failure| failure.to_string())?;
    for dir in [rust::DIR, typescript::DIR] {
        match fs::remove_dir_all(root.join(dir)) {
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => {
                return Err(format!("{dir} can't be removed: {error}"));
            }
            _ => {}
        }
        fs::create_dir_all(root.join(dir))
            .map_err(|error| format!("{dir} can't be made: {error}"))?;
    }
    for (path, text) in files {
        fs::write(root.join(&path), text)
            .map_err(|error| format!("{path} can't be written: {error}"))?;
    }
    let failures: Vec<String> = check_contract::check(root)
        .iter()
        .map(ToString::to_string)
        .collect();
    if failures.is_empty() {
        Ok(())
    } else {
        output::print(&failures);
        Err("the types are written, and `check-contract` names what of the copy no area holds (ADR-0002)".to_owned())
    }
}
