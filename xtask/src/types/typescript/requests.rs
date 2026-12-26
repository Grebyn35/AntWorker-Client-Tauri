//! What `just contract` makes of the operations that the window sends for the window (ARCH-04):
//! each request, and each answer that is no problem, as the shell gives it to the window.

use super::{WIDTH, alias, interface, kind};
use crate::types::Unread;
use crate::types::paths::{IF_MATCH, Operation, Place};
use crate::types::rust::requests::{at, fields, variant};

/// The text of `requests.ts`: each operation that the window sends ([`Operation::window`]), each that
/// it sends as an upload ([`Operation::upload`]), and each that it sends as a download
/// ([`Operation::download`]), with the types of its path's and its query's parameters, and each answer
/// that is no problem of the first two.
///
/// # Errors
///
/// Fails on a parameter, a body or an answer whose type holds an object inline, and on a
/// parameter, or the body of an answer, whose line the window's formatter would break.
pub fn file(operations: &[Operation]) -> Result<String, Unread> {
    let mut text = String::from(HEAD);
    let mut requests = Vec::new();
    let mut uploads = Vec::new();
    let mut downloads = Vec::new();
    let mut answers = Vec::new();
    for operation in operations {
        if operation.download() {
            downloads.push(request(&mut text, operation)?);
            continue;
        }
        let into = match (operation.window(), operation.upload()) {
            (true, _) => &mut requests,
            (_, true) => &mut uploads,
            _ => continue,
        };
        into.push(request(&mut text, operation)?);
        answers.extend(answers_of(&mut text, operation)?);
    }
    text.push('\n');
    alias(
        &mut text,
        "OperationRequest",
        "A request that the window sends through the shell.",
        &requests,
    );
    for (name, doc, mut transfers) in [
        (
            "UploadRequest",
            "An upload that the window asks the shell for, whose body is a file that the person chose.",
            uploads,
        ),
        (
            "DownloadRequest",
            "A download that the window asks the shell for, whose answer is a file, which the shell saves.",
            downloads,
        ),
    ] {
        text.push('\n');
        if transfers.is_empty() {
            transfers.push("never".to_owned());
        }
        alias(&mut text, name, doc, &transfers);
    }
    text.push('\n');
    alias(
        &mut text,
        "OperationAnswer",
        "An answer that is no problem, as the shell gives it to the window.",
        &answers,
    );
    text.push_str(END);
    Ok(text)
}

/// Writes the request of `operation`, after the types of its path's and its query's
/// parameters, and gives its name.
fn request(text: &mut String, operation: &Operation) -> Result<String, Unread> {
    let name = variant(operation);
    let at = at(operation);
    let mut members = format!("  operation: '{}';\n", operation.name);
    for (place, suffix, what) in [
        (Place::Path, "Path", "path"),
        (Place::Query, "Query", "query"),
    ] {
        let fields = fields(operation, place);
        if fields.is_empty() {
            continue;
        }
        let doc = format!("The parameters of the {what} of `{}`.", operation.name);
        text.push('\n');
        interface(
            text,
            &format!("{name}{suffix}"),
            &doc,
            &fields,
            &at,
            "schemas.",
        )?;
        let optional = if place == Place::Path || fields.iter().any(|field| field.required) {
            ""
        } else {
            "?"
        };
        members.push_str(&format!("  {what}{optional}: {name}{suffix};\n"));
    }
    if let Some((_, shape)) = operation.body.as_ref().and_then(|body| body.json.as_ref()) {
        members.push_str(&format!(
            "  body: {};\n",
            kind(shape, "schemas.", &name, &at)?
        ));
    }
    if operation
        .parameters
        .iter()
        .any(|p| p.place == Place::Header && p.name == IF_MATCH)
    {
        members.push_str("  if_match?: string;\n");
    }
    text.push_str(&format!(
        "\n/** A request of `{}`. */\nexport interface {name} {{\n{members}}}\n",
        operation.name
    ));
    Ok(name)
}

/// Writes each answer of `operation` that is no problem, with its `etag` where it documents the
/// header `ETag`, and gives their names.
fn answers_of(text: &mut String, operation: &Operation) -> Result<Vec<String>, Unread> {
    let name = variant(operation);
    let at = at(operation);
    let mut answers = Vec::new();
    for success in &operation.successes {
        let body = match &success.json {
            None => "null".to_owned(),
            Some(shape) => kind(shape, "schemas.", &name, &at)?,
        };
        let answer = format!("{name}{}", success.status);
        let line = format!("  body: {body};");
        if line.len() > WIDTH {
            return Err(Unread::at(
                &at,
                "has an answer whose type the window's formatter would break",
            ));
        }
        let etag = if success.etag {
            "  etag?: string;\n"
        } else {
            ""
        };
        text.push_str(&format!(
            "\n/** The answer of {status} to `{operation}`. */\nexport interface {answer} {{\n  operation: '{operation}';\n  status: {status};\n{line}\n{etag}}}\n",
            status = success.status,
            operation = operation.name,
        ));
        answers.push(answer);
    }
    Ok(answers)
}

/// The start of `requests.ts`.
const HEAD: &str = "// The requests that the window sends through the shell, and the answers to them that are no problem,
// as `just contract` makes them (ARCH-04): each operation of the copy whose request's body, where it
// takes one, is JSON or the bytes of a file, and whose answers that are no problem have no body or one
// of JSON, and each that gives a signed-in person the bytes of a file, whose request alone is here. An
// answer is what the shell gives the window: the operation, the status, the body, which is `null`
// where the answer has none, and the `etag` of its header `ETag`, where the copy documents that header
// for the answer and the answer carries one.

import type * as schemas from './schemas.ts';
";

/// The end of `requests.ts`.
const END: &str = "
/** The answers that are no problem to a request of the operation `O`. */
export type AnswerTo<O extends (OperationRequest | UploadRequest)['operation']> = Extract<
  OperationAnswer,
  { operation: O }
>;
";
