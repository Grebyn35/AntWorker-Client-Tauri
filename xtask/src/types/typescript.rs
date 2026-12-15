//! What `just contract` makes of the copy of the contract for the window, into [`DIR`]
//! (ARCH-04). Each type of an answer and of a frame describes the value that the shell passes the
//! window: the JSON that the shell's type of the same name writes, with what its union writes
//! beside it, a frame's `event`, which `Frame` writes, and a member's tag, which its union writes.
//! Each type of a request describes the value that the window gives the shell, which the shell's
//! type of the same name reads.

mod requests;

use super::held::{Held, Sides};
use super::model::{Field, Schema, Shape};
use super::paths::{Frame, Id, Operation};
use super::{Model, Unread, pascal};

/// The directory of the window's types.
pub const DIR: &str = "src/contract/";

/// The width of a line that the window's formatter keeps, as `biome.json` sets it.
const WIDTH: usize = 110;

/// The files of [`DIR`], each with its text.
///
/// # Errors
///
/// Fails where [`Sides::of`] fails, on a schema that holds an object inline, on a field whose
/// line the window's formatter would break, and where [`requests::file`] fails.
pub fn files(model: &Model) -> Result<Vec<(String, String)>, Unread> {
    let sides = Sides::of(model)?;
    Ok(vec![
        (format!("{DIR}index.ts"), INDEX.to_owned()),
        (format!("{DIR}schemas.ts"), schemas(model, &sides)?),
        (format!("{DIR}frames.ts"), frames(&model.frames)),
        (format!("{DIR}operations.ts"), operations(&model.operations)),
        (
            format!("{DIR}requests.ts"),
            requests::file(&model.operations)?,
        ),
    ])
}

/// The text of `index.ts`.
const INDEX: &str =
    "// The types that `just contract` makes from the copy of the contract, `contract/openapi.json`
// (ARCH-04). No hand edits them: `just contract` writes them again, and `just check-repository`
// fails where they are not what it makes of the copy.

export type * from './frames.ts';
export * from './operations.ts';
export type * from './requests.ts';
export type * from './schemas.ts';
";

/// The text of `schemas.ts`.
fn schemas(model: &Model, sides: &Sides) -> Result<String, Unread> {
    let mut text = String::from(
        "// The schemas of the copy of the contract, as `just contract` makes them (ARCH-04). Each type
// names the schema that it is made from, which the copy says the meaning of.

/** A page of a list: each schema of the copy whose name starts with `List_`, of the schema that the rest of its name names. */
export interface List<T> {
  items: T[];
  next_cursor: string | null;
}
",
    );
    for named in &model.schemas {
        let at = format!("/components/schemas/{}", named.name);
        let name = &named.name;
        text.push('\n');
        match &named.schema {
            Schema::Object(_) if sides.holds_any(named) => {
                let kind = kind(&Shape::Map(Box::new(Shape::Any)), "", name, &at)?;
                alias(&mut text, name, &format!("The schema `{name}`."), &[kind]);
            }
            Schema::Object(fields) => {
                let held: Vec<Field> = fields
                    .iter()
                    .filter(|field| sides.held(name, &field.name) == Held::Window)
                    .cloned()
                    .collect();
                let doc = format!("The schema `{name}`.");
                interface(&mut text, name, &doc, &held, &at, "")?;
            }
            Schema::Enum(values) => {
                alias(
                    &mut text,
                    name,
                    &format!("The schema `{name}`."),
                    &literals(values),
                );
            }
            Schema::Union { tag, members } => {
                let doc = format!("The schema `{name}`, by the value of its field `{tag}`.");
                alias(&mut text, name, &doc, members);
            }
            Schema::Scalar(shape) => {
                let kind = kind(shape, "", name, &at)?;
                alias(&mut text, name, &format!("The schema `{name}`."), &[kind]);
            }
        }
    }
    Ok(text)
}

/// Writes the interface `name` of `fields`, or the type of an empty object where it has none,
/// and starts the name of a schema of the copy, and of `List`, with `prefix`.
///
/// # Errors
///
/// Fails on a field whose shape is, or holds, an object inline ([`Shape::Object`]), and on a field
/// whose line, longer than [`WIDTH`], the window's formatter would break.
fn interface(
    out: &mut String,
    name: &str,
    doc: &str,
    fields: &[Field],
    at: &str,
    prefix: &str,
) -> Result<(), Unread> {
    if fields.is_empty() {
        out.push_str(&format!(
            "/** {doc} */\nexport type {name} = Record<string, never>;\n"
        ));
        return Ok(());
    }
    out.push_str(&format!("/** {doc} */\nexport interface {name} {{\n"));
    for field in fields {
        let (nullable, inner) = match &field.shape {
            Shape::Nullable(inner) => (true, &**inner),
            other => (false, other),
        };
        let kind = kind(inner, prefix, &format!("{name}{}", pascal(&field.name)), at)?;
        let line = match (field.required, nullable) {
            (true, false) => format!("  {}: {kind};", field.name),
            (true, true) => format!("  {}: {kind} | null;", field.name),
            (false, _) => format!("  {}?: {kind};", field.name),
        };
        if line.len() > WIDTH {
            return Err(Unread::at(
                at,
                format!(
                    "has the field `{}`, whose type the window's formatter would break",
                    field.name
                ),
            ));
        }
        out.push_str(&line);
        out.push('\n');
    }
    out.push_str("}\n");
    Ok(())
}

/// The type of TypeScript of `shape`, in the field of the type `inline_name` names, which an
/// object inline in it may not be, which starts the name of a schema of the copy, and of `List`,
/// with `prefix`.
fn kind(shape: &Shape, prefix: &str, inline_name: &str, at: &str) -> Result<String, Unread> {
    Ok(match shape {
        Shape::Schema(name) => format!("{prefix}{name}"),
        Shape::List(name) => format!("{prefix}List<{prefix}{name}>"),
        Shape::Text | Shape::Uuid | Shape::Time => "string".to_owned(),
        Shape::Integer(_) => "number".to_owned(),
        Shape::Boolean => "boolean".to_owned(),
        Shape::Enum(values) => literals(values).join(" | "),
        Shape::Array(items) => match &**items {
            Shape::Enum(values) if values.len() > 1 => {
                format!("({})[]", kind(items, prefix, inline_name, at)?)
            }
            Shape::Nullable(_) => format!("({})[]", kind(items, prefix, inline_name, at)?),
            _ => format!("{}[]", kind(items, prefix, inline_name, at)?),
        },
        Shape::Map(values) => format!("Record<string, {}>", kind(values, prefix, inline_name, at)?),
        Shape::Object(_) => {
            return Err(Unread::at(
                at,
                format!(
                    "has an object inline in `{inline_name}`, which the window's types don't name"
                ),
            ));
        }
        Shape::Nullable(inner) => format!("{} | null", kind(inner, prefix, inline_name, at)?),
        Shape::Any => "unknown".to_owned(),
    })
}

/// Each of `values` as a literal of TypeScript.
fn literals(values: &[String]) -> Vec<String> {
    values.iter().map(|value| format!("'{value}'")).collect()
}

/// Writes the type `name` that is one of `kinds`: on one line where the window's formatter keeps
/// it on one, and a kind a line otherwise.
fn alias(out: &mut String, name: &str, doc: &str, kinds: &[String]) {
    out.push_str(&format!("/** {doc} */\n"));
    let one = format!("export type {name} = {};", kinds.join(" | "));
    if one.len() <= WIDTH {
        out.push_str(&one);
        out.push('\n');
    } else {
        out.push_str(&format!("export type {name} =\n"));
        for (index, kind) in kinds.iter().enumerate() {
            let end = if index + 1 == kinds.len() { ";" } else { "" };
            out.push_str(&format!("  | {kind}{end}\n"));
        }
    }
}

/// The text of `frames.ts`.
fn frames(frames: &[Frame]) -> String {
    let mut text = String::from(
        "// The frames of the stream of the copy of the contract, as `just contract` makes them (ARCH-04):
// each frame with the name of its event, its `id` where it has one, and the `data` and the `trace_id`
// that its data holds.

import type * as schemas from './schemas.ts';

",
    );
    let names: Vec<String> = frames.iter().map(|frame| frame.schema.clone()).collect();
    alias(
        &mut text,
        "Frame",
        "A frame of the stream: each schema that the schema `Frame` of the copy refers to.",
        &names,
    );
    for frame in frames {
        let id = match frame.id {
            Id::Required => "\n  id: string;",
            Id::Optional => "\n  id?: string;",
            Id::Absent => "",
        };
        text.push_str(&format!(
            "
/** The schema `{schema}`. */
export interface {schema} {{
  event: '{event}';{id}
  data: schemas.{payload};
  trace_id: string | null;
}}
",
            schema = frame.schema,
            event = frame.event,
            payload = frame.payload,
        ));
    }
    text
}

/// The text of `operations.ts`.
fn operations(operations: &[Operation]) -> String {
    let mut permissions: Vec<String> = operations
        .iter()
        .filter_map(|o| o.permission.clone())
        .collect();
    permissions.sort_unstable();
    permissions.dedup();
    let mut text = String::from(
        "// The operations of the copy of the contract, as `just contract` makes them (ARCH-04): what each
// says of who may send it, and the refusals that it documents.

",
    );
    alias(
        &mut text,
        "OperationAccess",
        "Who may send an operation: its `x-access`.",
        &literals(&super::paths::ACCESS.map(str::to_owned)),
    );
    text.push('\n');
    alias(
        &mut text,
        "Permission",
        "A permission that an operation of the copy names as its `x-permission`.",
        &literals(&permissions),
    );
    text.push_str(
        "
/**
 * What the copy says of an operation: who may send it, by its `x-access`, and its `x-permission` or
 * `null`, and each refusal that it documents, by its status and its problem's code.
 */
export interface Operation {
  readonly access: OperationAccess;
  readonly permission: Permission | null;
  readonly refusals: readonly (readonly [number, string])[];
}

/** Each operation of the copy, by its method and its path. */
export const operations = {
",
    );
    for operation in operations {
        let permission = operation
            .permission
            .as_ref()
            .map_or_else(|| "null".to_owned(), |permission| format!("'{permission}'"));
        text.push_str(&format!(
            "  '{}': {{\n    access: '{}',\n    permission: {permission},\n    refusals: {},\n  }},\n",
            operation.name,
            operation.access,
            refusals(&operation.refusals)
        ));
    }
    text.push_str(
        "} as const satisfies Record<string, Operation>;

/** The name of an operation of the copy, as `GET /v1/capabilities`. */
export type OperationName = keyof typeof operations;
",
    );
    text
}

/// The list of `refusals`, each a pair of its status and its code, as the window's formatter
/// writes it at the indent of an operation's field: on one line where it holds one pair at most,
/// and otherwise a pair on each line, as it writes a list of more than one list of more than one
/// member.
fn refusals(refusals: &[(u16, String)]) -> String {
    let pairs: Vec<String> = refusals
        .iter()
        .map(|(status, code)| format!("[{status}, '{code}']"))
        .collect();
    match pairs.as_slice() {
        [] => "[]".to_owned(),
        [pair] => format!("[{pair}]"),
        _ => format!("[\n      {},\n    ]", pairs.join(",\n      ")),
    }
}
