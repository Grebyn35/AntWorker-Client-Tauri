//! What `just contract` makes of the operations that the window sends for the shell (ARCH-04):
//! the window's requests, and the bodies of their answers that are no problem.

use super::{Inline, Item, SUPPORT, enumeration, kind, names_type, object};
use crate::types::held::Sides;
use crate::types::model::{Field, Shape};
use crate::types::paths::{IF_MATCH, Operation, Place, SIGNED};
use crate::types::{Unread, pascal};

/// The width past which rustfmt writes the parts of a tuple over several lines, as its
/// `fn_call_width` is by default.
const SHORT: usize = 60;

/// The name of the variant of `operation`, which starts the names of its types: its method and
/// its path, by [`pascal`], as `GET /v1/members/{user_id}` gives `GetV1MembersUserId`.
pub fn variant(operation: &Operation) -> String {
    pascal(&operation.name.to_lowercase())
}

/// Where `operation` stands in the copy, as a JSON pointer.
pub fn at(operation: &Operation) -> String {
    let (method, _) = operation.name.split_once(' ').unwrap_or_default();
    format!(
        "/paths/{}/{}",
        operation.path.replace('~', "~0").replace('/', "~1"),
        method.to_lowercase()
    )
}

/// The parameters of `operation` that stand in `place`, as the fields of an object, but those of the
/// query of a download that sign its address ([`SIGNED`]).
pub fn fields(operation: &Operation, place: Place) -> Vec<Field> {
    operation
        .parameters
        .iter()
        .filter(|parameter| parameter.place == place)
        .filter(|parameter| {
            let signs = place == Place::Query && SIGNED.contains(&parameter.name.as_str());
            !(operation.download() && signs)
        })
        .map(|parameter| Field {
            name: parameter.name.clone(),
            shape: parameter.shape.clone(),
            required: parameter.required,
        })
        .collect()
}

/// The text of `requests.rs`: [`OperationRequest`'s](START) variant of each operation that the
/// window sends ([`Operation::window`]), [`UploadRequest`'s](UPLOADS) of each that it sends as an
/// upload ([`Operation::upload`]), and [`DownloadRequest`'s](DOWNLOADS) of each that it sends as a
/// download ([`Operation::download`]), with the types of its path's and its query's parameters
/// ([`fields`]), and
/// `ANSWERS`, by which `answer` reads the body of each answer that is no problem of the first two.
///
/// # Errors
///
/// Fails where a type can't be made of a parameter or a body, as of a body whose type holds an
/// inline enum or object, and on an answer whose schema is none of the copy's schemas and no page
/// of one.
pub fn file(operations: &[Operation], sides: &Sides) -> Result<String, Unread> {
    let mut types = String::new();
    let mut variants = String::new();
    let mut uploads = String::new();
    let mut downloads = String::new();
    let mut bodies: Vec<(String, String)> = Vec::new();
    let mut answers = Vec::new();
    for operation in operations {
        if operation.download() {
            downloads.push_str(&request(operation, sides, &mut types)?);
            continue;
        }
        let into = match (operation.window(), operation.upload()) {
            (true, _) => &mut variants,
            (_, true) => &mut uploads,
            _ => continue,
        };
        into.push_str(&request(operation, sides, &mut types)?);
        for success in &operation.successes {
            let read = match &success.json {
                None => "none".to_owned(),
                Some(shape) => {
                    let (body, kind) = body_of(shape, &at(operation))?;
                    if !bodies.iter().any(|(known, _)| *known == body) {
                        bodies.push((body.clone(), kind));
                    }
                    snake(&body)
                }
            };
            answers.push(entry(&operation.name, success.status, &read));
        }
    }
    let mut body_variants = String::from("    /// No body.\n    None,\n");
    let mut readers = String::new();
    for (body, kind) in &bodies {
        body_variants.push_str(&format!("    /// `{kind}`.\n    {body}({kind}),\n"));
        readers.push_str(&format!(
            "\n/// Reads `body` as a `{kind}`.\nfn {}(body: &[u8]) -> serde_json::Result<AnswerBody> {{\n    from_json(body).map(AnswerBody::{body})\n}}\n",
            snake(body)
        ));
    }
    let transfers: String = [(UPLOADS, uploads), (DOWNLOADS, downloads)]
        .into_iter()
        .filter(|(_, variants)| !variants.is_empty())
        .map(|(start, variants)| format!("{start}{variants}}}\n\n"))
        .collect();
    let items = format!(
        "{START}{variants}}}\n\n{transfers}{BODY}{body_variants}}}\n\n{ANSWERS}(&str, u16, Reader); {}] = [\n{}];\n{END}{readers}{types}",
        answers.len(),
        answers.concat()
    );
    Ok(format!("{HEAD}{}{items}", imports(&items)))
}

/// The attribute of the parameters of a request's path or query, and of its body, where the
/// request requires them, which reads each from an object alone, as `object` in `objects.rs` says:
/// a parameter of the query that the request doesn't require is read through `some`, which reads
/// it so too.
const OBJECT: &str = "#[serde(deserialize_with = \"super::object\")]";

/// The variant of `operation` in the type of its kind, `OperationRequest`, `UploadRequest` or
/// `DownloadRequest`, which writes into `types` the types of its
/// path's and its query's parameters.
fn request(operation: &Operation, sides: &Sides, types: &mut String) -> Result<String, Unread> {
    let name = variant(operation);
    let at = at(operation);
    let absent = super::ABSENT_NOT_NULL.replace("\n    ", "\n        ");
    let mut members = String::new();
    for (place, suffix, what) in [
        (Place::Path, "Path", "path"),
        (Place::Query, "Query", "query"),
    ] {
        let fields = fields(operation, place);
        if fields.is_empty() {
            continue;
        }
        let item = Item {
            name: &format!("{name}{suffix}"),
            owner: "",
            doc: &format!("The parameters of the {what} of `{}`.", operation.name),
            at: &at,
            prefix: "schemas::",
            closed: true,
        };
        types.push('\n');
        parameters(types, &item, &fields, sides)?;
        let doc = format!("        /// The parameters of its {what}.\n");
        if place == Place::Path || fields.iter().any(|field| field.required) {
            members.push_str(&format!(
                "{doc}        {OBJECT}\n        {what}: {name}{suffix},\n"
            ));
        } else {
            members.push_str(&format!(
                "{doc}        {absent}\n        {what}: Option<{name}{suffix}>,\n"
            ));
        }
    }
    if let Some((_, shape)) = operation.body.as_ref().and_then(|body| body.json.as_ref()) {
        let mut inline = Vec::new();
        let kind = kind(shape, "schemas::", "", &mut inline);
        if !inline.is_empty() {
            return Err(Unread::at(
                &at,
                "has a body whose type holds an inline enum or object, which no type is made from",
            ));
        }
        members.push_str(&format!(
            "        /// Its body.\n        {OBJECT}\n        body: {kind},\n"
        ));
    }
    if operation
        .parameters
        .iter()
        .any(|p| p.place == Place::Header && p.name == IF_MATCH)
    {
        members.push_str(&format!(
            "        /// The `etag` that its header `{IF_MATCH}` carries.\n        {absent}\n        if_match: Option<String>,\n"
        ));
    }
    let shape = if members.is_empty() {
        " {}".to_owned()
    } else {
        format!(" {{\n{members}    }}")
    };
    Ok(format!(
        "    /// `{0}`.\n    #[serde(rename = \"{0}\")]\n    {name}{shape},\n",
        operation.name
    ))
}

/// The imports of `requests.rs`, whose items are `items`: serde's, and in braces the module of the
/// schemas with each type of `mod.rs` that `items` names, and the reader of an answer's body of
/// `mod.rs`.
fn imports(items: &str) -> String {
    let mut text =
        String::from("use serde::de::Error as _;\nuse serde::{Deserialize, Serialize};\n");
    let mut support: Vec<&str> = SUPPORT
        .into_iter()
        .filter(|name| names_type(items, name))
        .collect();
    support.extend(["from_json", "schemas"]);
    text.push_str(&format!("\nuse super::{{{}}};\n", support.join(", ")));
    text
}

/// Writes the struct `item` of the parameters `fields`, and after it the inline types that they
/// need.
fn parameters(
    out: &mut String,
    item: &Item<'_>,
    fields: &[Field],
    sides: &Sides,
) -> Result<(), Unread> {
    let mut inline = Vec::new();
    object(out, item, fields, None, &mut inline, sides)?;
    while let Some(next) = inline.pop() {
        out.push('\n');
        let doc = format!(
            "A value of the field of `{}` that the name names.",
            item.name
        );
        match next {
            Inline::Enum(name, values) => enumeration(out, &name, &doc, values, item.at)?,
            Inline::Object(name, more) => {
                let inner = Item {
                    name: &name,
                    doc: &doc,
                    ..*item
                };
                object(out, &inner, more, None, &mut inline, sides)?;
            }
        }
    }
    Ok(())
}

/// The variant of `AnswerBody` of an answer whose schema is `shape`, by the schema's name, and
/// the type of Rust that it holds.
fn body_of(shape: &Shape, at: &str) -> Result<(String, String), Unread> {
    match shape {
        Shape::Schema(name) => Ok((name.clone(), format!("schemas::{name}"))),
        Shape::List(name) => Ok((
            format!("List{name}"),
            format!("schemas::List<schemas::{name}>"),
        )),
        _ => Err(Unread::at(
            at,
            "has an answer whose schema is no schema of the copy and no page of one",
        )),
    }
}

/// `name`, a variant's name, in the form of the name of a function: `ListMember` gives
/// `list_member`.
fn snake(name: &str) -> String {
    let mut text = String::new();
    for (index, c) in name.chars().enumerate() {
        if c.is_ascii_uppercase() && index > 0 {
            text.push('_');
        }
        text.push(c.to_ascii_lowercase());
    }
    text
}

/// The entry of `ANSWERS` that reads the body of the answer of `status` to `operation` by
/// `read`: on one line where rustfmt keeps the tuple on one, where its parts and what stands
/// between them are no wider than [`SHORT`], and a part a line otherwise.
fn entry(operation: &str, status: u16, read: &str) -> String {
    let parts = format!("\"{operation}\", {status}, {read}");
    if parts.len() <= SHORT {
        format!("    ({parts}),\n")
    } else {
        format!("    (\n        \"{operation}\",\n        {status},\n        {read},\n    ),\n")
    }
}

/// The start of `requests.rs`, before its imports.
const HEAD: &str =
    "//! The requests that the window sends through the shell, and the bodies of their answers that
//! are no problem, as `just contract` makes them (ARCH-04): each operation of the copy whose
//! request's body, where it takes one, is JSON or the bytes of a file, and whose answers that are no
//! problem have no body or one of JSON, and each that gives a signed-in person the bytes of a file,
//! whose request alone is here.

";

/// The start of [`OperationRequest`](START), before its variants.
const START: &str = "
/// A request that the window sends through the shell: the operation that it names, by its method
/// and its path, with the parameters of its path and of its query, its body, and the `etag` that
/// its header `If-Match` carries, each where the operation takes it.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = \"operation\", deny_unknown_fields)]
pub enum OperationRequest {
";

/// The start of [`UploadRequest`](UPLOADS), before its variants.
const UPLOADS: &str = "/// An upload that the window asks the shell for: the operation that it names, as
/// [`OperationRequest`] holds one, whose request's body is the bytes of a file that the person chose,
/// which the shell reads.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = \"operation\", deny_unknown_fields)]
pub enum UploadRequest {
";

/// The start of [`DownloadRequest`](DOWNLOADS), before its variants.
const DOWNLOADS: &str =
    "/// A download that the window asks the shell for: the operation that it names, as
/// [`OperationRequest`] holds one, whose answer is the bytes of a file, which the shell saves.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = \"operation\", deny_unknown_fields)]
pub enum DownloadRequest {
";

/// The start of `AnswerBody`, before its variants.
const BODY: &str =
    "/// The body of an answer that is no problem, as the shell gives it to the window, which is
/// `null` where the answer has none.
#[derive(Debug, Clone, Serialize)]
#[serde(untagged)]
pub enum AnswerBody {
";

/// The start of `ANSWERS`, before its type.
const ANSWERS: &str = "/// How the body of an answer is read.
type Reader = fn(&[u8]) -> serde_json::Result<AnswerBody>;

/// Each answer that is no problem of an operation that the window sends: the operation's name,
/// the answer's status, and how its body is read.
const ANSWERS: [";

/// `answer`, after `ANSWERS`, and the functions that the entries of `ANSWERS` read with.
const END: &str = "
/// Reads `body`, the body of the answer of `status` to the operation named `operation`, as the
/// copy documents that answer. It is `None` where the copy documents no answer of `status` that is
/// no problem for an operation of that name that the window sends.
#[must_use]
pub fn answer(operation: &str, status: u16, body: &[u8]) -> Option<serde_json::Result<AnswerBody>> {
    ANSWERS
        .iter()
        .find(|(name, answered, _)| *name == operation && *answered == status)
        .map(|(_, _, read)| read(body))
}

/// Reads `body`, the body of an answer that the copy documents with none, which is empty.
fn none(body: &[u8]) -> serde_json::Result<AnswerBody> {
    if body.is_empty() {
        Ok(AnswerBody::None)
    } else {
        Err(serde_json::Error::custom(
            \"a body where the copy of the contract documents none\",
        ))
    }
}
";
