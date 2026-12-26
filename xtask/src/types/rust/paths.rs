//! What `just contract` makes of the frames and the operations of the copy of the contract for
//! the shell (ARCH-04).

use super::{ABSENT_NOT_NULL, DERIVE, PRESENT};
use crate::types::pascal;
use crate::types::paths::{Frame, Id, Method, Operation};

/// The text of `frames.rs`.
pub fn frames(frames: &[Frame]) -> String {
    let mut text = String::from(
        "//! The frames of the stream of the copy of the contract, as `just contract` makes them
//! (ARCH-04): each frame with its `id` where it has one, and the `data` and the `trace_id` that
//! its data holds.

use serde::{Deserialize, Serialize};

use super::{Uuid, schemas};

/// A frame of the stream: each schema that the schema `Frame` of the copy refers to, by the name
/// of its event. Each is read through `object`, since serde reads it from what it holds of the
/// frame apart from the deserializer.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = \"event\")]
pub enum Frame {
",
    );
    for frame in frames {
        text.push_str(&format!(
            "    /// `{}`.\n    #[serde(rename = \"{}\")]\n    #[serde(deserialize_with = \"super::object\")]\n    {}({}),\n",
            frame.event,
            frame.event,
            pascal(&frame.event),
            frame.schema
        ));
    }
    text.push_str("}\n");
    text.push_str(&format!(
        "\n/// The event of each frame of [`Frame`], in the order of its variants.\npub const EVENTS: [&str; {}] = [\n",
        frames.len()
    ));
    for frame in frames {
        text.push_str(&format!("    \"{}\",\n", frame.event));
    }
    text.push_str("];\n");
    for frame in frames {
        let id = match frame.id {
            Id::Required => "    /// `id`.\n    pub id: Uuid,\n".to_owned(),
            Id::Optional => {
                format!("    /// `id`.\n    {ABSENT_NOT_NULL}\n    pub id: Option<Uuid>,\n")
            }
            Id::Absent => String::new(),
        };
        text.push_str(&format!(
            "
/// The schema `{schema}`.
{DERIVE}
pub struct {schema} {{
{id}    /// The `data` of its `data`.
    pub data: schemas::{payload},
    /// The `trace_id` of its `data`.
    {PRESENT}
    pub trace_id: Option<String>,
}}
",
            schema = frame.schema,
            payload = frame.payload,
        ));
    }
    text
}

/// The start of `operations.rs`, before the list of the operations.
const OPERATIONS_START: &str =
    "//! The operations of the copy of the contract, as `just contract` makes them (ARCH-04).

/// The method of an operation.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Method {
    /// `GET`.
    Get,
    /// `POST`.
    Post,
    /// `PUT`.
    Put,
    /// `PATCH`.
    Patch,
    /// `DELETE`.
    Delete,
}

/// Who may send an operation: its `x-access`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OperationAccess {
    /// `public`: anyone.
    Public,
    /// `user`: a signed-in user.
    User,
    /// `workspace`: a member of the workspace.
    Workspace,
    /// `superadmin`: a superadmin.
    Superadmin,
}

/// An operation of the copy.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Operation {
    /// Its method and its path, as `GET /v1/capabilities`.
    pub name: &'static str,
    /// Its method.
    pub method: Method,
    /// Its path, with its parameters in braces, as `/v1/workspaces/{workspace_id}`.
    pub path: &'static str,
    /// Its `x-access`.
    pub access: OperationAccess,
    /// Whether it takes the header `Idempotency-Key`.
    pub idempotency_key: bool,
    /// Whether it takes the header `Content-Disposition`, which names the file of its body.
    pub content_disposition: bool,
    /// Whether it gives a signed-in user the bytes of a file, whole or the part that the header
    /// `Range` names.
    pub download: bool,
    /// Each media type of the body of its request: none where it takes no body.
    pub body: &'static [&'static str],
    /// Each status of an answer that is no problem.
    pub successes: &'static [u16],
    /// Each media type of the body of an answer of [`Operation::successes`], with its status: none
    /// for an answer that has no body.
    pub media: &'static [(u16, &'static str)],
    /// Each status of [`Operation::successes`] whose answer documents the header `ETag`.
    pub etags: &'static [u16],
    /// Each code of a problem that it answers, with the problem's status.
    pub refusals: &'static [(u16, &'static str)],
}

";

/// The text of `operations.rs`.
pub fn operations(operations: &[Operation]) -> String {
    let mut text = format!(
        "{OPERATIONS_START}/// Each operation of the copy, in the order of their names.
pub const OPERATIONS: [Operation; {}] = [
",
        operations.len()
    );
    for operation in operations {
        let successes: Vec<Vec<String>> = operation
            .successes
            .iter()
            .map(|success| vec![success.status.to_string()])
            .collect();
        let media: Vec<Vec<String>> = operation
            .successes
            .iter()
            .flat_map(|success| {
                success
                    .media
                    .iter()
                    .map(move |kind| vec![success.status.to_string(), format!("\"{kind}\"")])
            })
            .collect();
        let body: Vec<Vec<String>> = operation
            .body
            .iter()
            .flat_map(|body| body.media.iter().map(|kind| vec![format!("\"{kind}\"")]))
            .collect();
        let etags: Vec<Vec<String>> = operation
            .successes
            .iter()
            .filter(|success| success.etag)
            .map(|success| vec![success.status.to_string()])
            .collect();
        let refusals: Vec<Vec<String>> = operation
            .refusals
            .iter()
            .map(|(status, code)| vec![status.to_string(), format!("\"{code}\"")])
            .collect();
        text.push_str(&format!(
            "    Operation {{
        name: \"{}\",
        method: Method::{},
        path: \"{}\",
        access: OperationAccess::{},
        idempotency_key: {},
        content_disposition: {},
        download: {},
{}{}{}{}{}    }},
",
            operation.name,
            method_name(operation.method),
            operation.path,
            pascal(&operation.access),
            operation.keyed(),
            operation.named(),
            operation.download(),
            list("body", &body),
            list("successes", &successes),
            list("media", &media),
            list("etags", &etags),
            list("refusals", &refusals),
        ));
    }
    text.push_str("];\n");
    text
}

/// The width past which rustfmt writes the items of an array, or a tuple, over several lines,
/// as its `array_width` and `fn_call_width` are by default.
const SHORT: usize = 60;

/// The field `name` of an operation, the array of `items`, each a tuple of its parts or one
/// value: on one line where rustfmt keeps the array on one, and an item a line otherwise, each
/// item over several lines where rustfmt writes it so.
fn list(name: &str, items: &[Vec<String>]) -> String {
    let texts: Vec<String> = items
        .iter()
        .map(|parts| match parts.as_slice() {
            [one] => one.clone(),
            parts => format!("({})", parts.join(", ")),
        })
        .collect();
    let one = format!("&[{}]", texts.join(", "));
    if one.len() - 3 <= SHORT && 8 + name.len() + 2 + one.len() < 100 {
        return format!("        {name}: {one},\n");
    }
    let mut text = format!("        {name}: &[\n");
    for (parts, item) in items.iter().zip(&texts) {
        if item.len() <= SHORT || parts.len() == 1 {
            text.push_str(&format!("            {item},\n"));
        } else {
            text.push_str("            (\n");
            for part in parts {
                text.push_str(&format!("                {part},\n"));
            }
            text.push_str("            ),\n");
        }
    }
    text.push_str("        ],\n");
    text
}

/// The variant of [`Method`] in the text that the shell's type names it by.
const fn method_name(method: Method) -> &'static str {
    match method {
        Method::Get => "Get",
        Method::Post => "Post",
        Method::Put => "Put",
        Method::Patch => "Patch",
        Method::Delete => "Delete",
    }
}
