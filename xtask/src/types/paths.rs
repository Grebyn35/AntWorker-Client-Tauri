//! The frames and the operations of the copy of the contract, in the forms that the types are
//! made from (ARCH-04). [`frames`] and [`operations`] fail on each form that they don't name.

use serde_json::{Map, Value};

use super::Unread;
use super::model::{self, SCHEMAS, Shape};

/// The keys of a path of the copy that are operations, each with the method that it names.
pub const METHODS: [(&str, Method); 5] = [
    ("get", Method::Get),
    ("post", Method::Post),
    ("put", Method::Put),
    ("patch", Method::Patch),
    ("delete", Method::Delete),
];

/// The values of an operation's `x-access`.
pub const ACCESS: [&str; 4] = ["public", "user", "workspace", "superadmin"];

/// A frame of the stream: a schema of `components.schemas` with an `x-event`.
pub struct Frame {
    /// The name of the schema, as `MemberJoinedFrame`.
    pub schema: String,
    /// The name of its event, the one value of its field `event`, as `member.joined`.
    pub event: String,
    /// The schema of the payload that its data holds, as `MemberJoined`.
    pub payload: String,
    /// Whether it has an `id`.
    pub id: Id,
}

/// Whether a frame has an `id`: a UUID that the frame's `required` names, one that it doesn't,
/// or none, where the frame's `properties` have none.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Id {
    Required,
    Optional,
    Absent,
}

/// An operation of the copy.
pub struct Operation {
    /// Its method and its path, as `GET /v1/capabilities`.
    pub name: String,
    pub method: Method,
    pub path: String,
    /// Its `x-access`, one of [`ACCESS`].
    pub access: String,
    /// Its `x-permission`, where it has one.
    pub permission: Option<String>,
    /// The answers that are no problem, each by its status, with the media types of its body,
    /// none where it documents no `content`.
    pub successes: Vec<(u16, Vec<String>)>,
    /// The codes of the problems that it answers, each with its status.
    pub refusals: Vec<(u16, String)>,
}

/// A method of an operation.
#[derive(Clone, Copy)]
pub enum Method {
    Get,
    Post,
    Put,
    Patch,
    Delete,
}

/// Reads each frame: each schema that `components.schemas.Frame.oneOf` refers to, an object of
/// `event`, the one value of the schema's `x-event`, `data`, a text whose `contentSchema` is an
/// object of `data`, a reference to the payload's schema, and `trace_id`, a text or `null`, and
/// `id`, a UUID, where it has one.
///
/// # Errors
///
/// Fails where `Frame` is no `oneOf` of references, and on each frame of another form.
pub fn frames(contract: &Value) -> Result<Vec<Frame>, Unread> {
    let at = "/components/schemas/Frame/oneOf";
    let members = contract
        .pointer(at)
        .and_then(Value::as_array)
        .ok_or_else(|| Unread::at(at, "is no list"))?;
    let schemas = model::object(
        contract.pointer("/components/schemas"),
        "/components/schemas",
    )?;
    let mut frames = Vec::new();
    for (index, member) in members.iter().enumerate() {
        let member_at = format!("{at}/{index}");
        let name = member
            .get("$ref")
            .and_then(Value::as_str)
            .and_then(|target| target.strip_prefix(SCHEMAS))
            .filter(|name| schemas.contains_key(*name))
            .ok_or_else(|| Unread::at(&member_at, "refers to no schema of `components.schemas`"))?;
        frames.push(frame(schemas, name)?);
    }
    let marked = schemas
        .iter()
        .filter(|(_, schema)| schema.get("x-event").is_some());
    match marked
        .map(|(name, _)| name)
        .find(|name| !frames.iter().any(|f| f.schema == **name))
    {
        Some(name) => Err(Unread::at(
            &format!("/components/schemas/{name}"),
            "has an `x-event`, and `Frame` doesn't refer to it",
        )),
        None => Ok(frames),
    }
}

/// Reads the frame `name` of `schemas`.
fn frame(schemas: &Map<String, Value>, name: &str) -> Result<Frame, Unread> {
    let at = format!("/components/schemas/{name}");
    let schema = &schemas[name];
    let unread = || {
        Unread::at(
            &at,
            "is no frame of `event`, `data` of a `contentSchema` of `data` and `trace_id`, and `id`",
        )
    };
    let event = schema
        .get("x-event")
        .and_then(Value::as_str)
        .ok_or_else(unread)?;
    let mut plain = without(schema, "x-event");
    if let Some(data) = plain
        .pointer_mut("/properties/data")
        .and_then(Value::as_object_mut)
    {
        data.remove("contentMediaType");
        data.remove("contentSchema");
    }
    let fields = match model::shape(&plain, &at)? {
        Shape::Object(fields) => fields,
        _ => return Err(unread()),
    };
    let names: Vec<&str> = fields.iter().map(|field| field.name.as_str()).collect();
    let by = |wanted: &str| fields.iter().find(|field| field.name == wanted);
    let event_field =
        by("event").filter(|f| f.required && model::one_value(&f.shape) == Some(event));
    let id = match by("id") {
        None => Some(Id::Absent),
        Some(field) if matches!(field.shape, Shape::Uuid) && field.required => Some(Id::Required),
        Some(field) if matches!(field.shape, Shape::Uuid) => Some(Id::Optional),
        Some(_) => None,
    };
    let is_named =
        names == ["data", "event", "id"] || (id == Some(Id::Absent) && names == ["data", "event"]);
    let data = schema.pointer("/properties/data");
    let content = data.and_then(|data| data.get("contentSchema"));
    let is_json = data.and_then(|data| data.get("contentMediaType"))
        == Some(&Value::from("application/json"));
    let payload = content
        .map(|content| model::shape(content, &format!("{at}/properties/data/contentSchema")))
        .transpose()?;
    let payload = match payload {
        Some(Shape::Object(inner)) if inner.len() == 2 => {
            let data = inner.iter().find(|f| f.name == "data" && f.required);
            let trace = inner.iter().find(|f| f.name == "trace_id" && f.required);
            let is_trace = trace.is_some_and(
                |f| matches!(&f.shape, Shape::Nullable(text) if matches!(**text, Shape::Text)),
            );
            match data.map(|f| &f.shape) {
                Some(Shape::Schema(payload)) if is_trace => Some(payload.clone()),
                _ => None,
            }
        }
        _ => None,
    };
    let is_data = by("data").is_some_and(|f| f.required);
    match (event_field, id, payload) {
        (Some(_), Some(id), Some(payload)) if is_json && is_data && is_named => Ok(Frame {
            schema: name.to_owned(),
            event: event.to_owned(),
            payload,
            id,
        }),
        _ => Err(unread()),
    }
}

/// `schema` without its keyword `key`.
fn without(schema: &Value, key: &str) -> Value {
    let mut schema = schema.clone();
    if let Some(map) = schema.as_object_mut() {
        map.remove(key);
    }
    schema
}

/// Reads each operation: each key of [`METHODS`] under each path of `paths`, with its
/// `x-access`, its `x-permission` where it has one, and its answers: each answer of a status
/// under 400 as a success, with the media types of its body, the schema of each of which that
/// is `application/json` [`model::shape`] reads, and each of 400 or more as the codes that its
/// problem's `allOf` gives, as the `enum` of `code` beside a reference to `Problem`.
///
/// # Errors
///
/// Fails on each operation, and each answer, of another form.
pub fn operations(contract: &Value) -> Result<Vec<Operation>, Unread> {
    let paths = model::object(contract.get("paths"), "/paths")?;
    let mut operations = Vec::new();
    for (path, item) in paths {
        let item_at = format!("/paths/{}", path.replace('~', "~0").replace('/', "~1"));
        let item = model::object(Some(item), &item_at)?;
        if let Some(key) = item
            .keys()
            .find(|key| !METHODS.iter().any(|(known, _)| known == *key))
        {
            return Err(Unread::at(
                &item_at,
                format!("holds `{key}`, which is no method"),
            ));
        }
        for (key, method) in METHODS {
            if let Some(operation) = item.get(key) {
                operations.push(self::operation(
                    contract,
                    path,
                    key,
                    method,
                    operation,
                    &format!("{item_at}/{key}"),
                )?);
            }
        }
    }
    operations.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(operations)
}

/// Reads the operation `operation`, at `at`, of the method `key` on `path`.
fn operation(
    contract: &Value,
    path: &str,
    key: &str,
    method: Method,
    operation: &Value,
    at: &str,
) -> Result<Operation, Unread> {
    let access = operation
        .get("x-access")
        .and_then(Value::as_str)
        .filter(|access| ACCESS.contains(access))
        .ok_or_else(|| Unread::at(at, format!("has an `x-access` of none of {ACCESS:?}")))?;
    let permission = match operation.get("x-permission") {
        None => None,
        Some(permission) => Some(
            permission
                .as_str()
                .ok_or_else(|| Unread::at(at, "has an `x-permission` that is no text"))?
                .to_owned(),
        ),
    };
    let answers = model::object(operation.get("responses"), &format!("{at}/responses"))?;
    let mut successes = Vec::new();
    let mut refusals = Vec::new();
    for (status, answer) in answers {
        let answer_at = format!("{at}/responses/{status}");
        let code: u16 = status
            .parse()
            .ok()
            .filter(|code| (100..600).contains(code))
            .ok_or_else(|| Unread::at(&answer_at, "is no status"))?;
        let answer = match answer.get("$ref").and_then(Value::as_str) {
            Some(target) => target
                .strip_prefix("#/components/responses/")
                .and_then(|name| contract.pointer(&format!("/components/responses/{name}")))
                .ok_or_else(|| {
                    Unread::at(&answer_at, "refers to no answer of `components.responses`")
                })?,
            None => answer,
        };
        if code < 400 {
            successes.push((code, media(answer, &answer_at)?));
        } else {
            refusals.extend(
                problem(answer, &answer_at)?
                    .into_iter()
                    .map(|refused| (code, refused)),
            );
        }
    }
    Ok(Operation {
        name: format!("{} {path}", key.to_uppercase()),
        method,
        path: path.to_owned(),
        access: access.to_owned(),
        permission,
        successes,
        refusals,
    })
}

/// The media types of the body of the answer at `at`, which is no problem.
fn media(answer: &Value, at: &str) -> Result<Vec<String>, Unread> {
    let Some(content) = answer.get("content") else {
        return Ok(Vec::new());
    };
    let content = model::object(Some(content), &format!("{at}/content"))?;
    if content.is_empty() {
        return Err(Unread::at(at, "has a `content` of no media type"));
    }
    if let Some(schema) = content.get("application/json") {
        let schema_at = format!("{at}/content/application~1json/schema");
        model::shape(schema.get("schema").unwrap_or(&Value::Null), &schema_at)?;
    }
    Ok(content.keys().cloned().collect())
}

/// The codes of the problem that the answer at `at` gives: its one media type is
/// `application/problem+json`, whose schema is an `allOf` of a reference to `Problem` and an
/// object whose `code` is an `enum`.
fn problem(answer: &Value, at: &str) -> Result<Vec<String>, Unread> {
    let unread = || {
        Unread::at(
            at,
            "is no problem of `allOf` a reference to `Problem` and a `code` of an `enum`",
        )
    };
    let content = answer
        .get("content")
        .and_then(Value::as_object)
        .ok_or_else(unread)?;
    let schema = match content.iter().collect::<Vec<_>>().as_slice() {
        [(kind, media)] if *kind == "application/problem+json" => {
            media.get("schema").ok_or_else(unread)?
        }
        _ => return Err(unread()),
    };
    let members = schema
        .get("allOf")
        .and_then(Value::as_array)
        .ok_or_else(unread)?;
    let problem = serde_json::json!({ "$ref": format!("{SCHEMAS}Problem") });
    let codes = match members.as_slice() {
        [first, second] if *first == problem => second.pointer("/properties/code/enum"),
        _ => None,
    };
    codes
        .and_then(Value::as_array)
        .and_then(|codes| {
            codes
                .iter()
                .map(|code| code.as_str().map(str::to_owned))
                .collect()
        })
        .ok_or_else(unread)
}
