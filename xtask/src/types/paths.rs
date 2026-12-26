//! The frames and the operations of the copy of the contract, in the forms that the types are
//! made from (ARCH-04). [`frames`] and [`operations`] fail on each form that they don't name.

use serde_json::{Map, Value};

use super::model::{self, SCHEMAS, Shape};
use super::{Unread, answers, request};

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

/// The keys of an operation that the types read, `x-access`, `x-permission`, `parameters`,
/// `requestBody` and `responses`, and those that they pass over: its words for humans, `summary`,
/// `description` and `tags`, its `operationId`, and its `security`, the schemes by which the API
/// takes a request's credentials, of which the shell sends the access token where `x-access`
/// says (SHELL-028).
const OPERATION: [&str; 10] = [
    "x-access",
    "x-permission",
    "parameters",
    "requestBody",
    "responses",
    "summary",
    "description",
    "tags",
    "operationId",
    "security",
];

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

/// The media type of JSON, of a body that [`model::shape`] reads the schema of.
pub const JSON: &str = "application/json";

/// The media types of a request's body that the window's request holds: JSON, and a JSON Merge
/// Patch, whose `null` removes a field.
pub const BODIES: [&str; 2] = [JSON, "application/merge-patch+json"];

/// The media type of a request's body that is the bytes of a file, which the shell reads of the file
/// that the person chose.
pub const BYTES: &str = "application/octet-stream";

/// The header that carries the `etag` of what a change is sent against (ARCH-13), which the
/// window's request holds.
pub const IF_MATCH: &str = "If-Match";

/// The header that carries the key of an action, which the sender makes ([`Operation::keyed`]).
pub const IDEMPOTENCY_KEY: &str = "Idempotency-Key";

/// The headers of a request that the window's request ([`Operation::window`]) doesn't hold,
/// beside [`IF_MATCH`]: the key of an action ([`IDEMPOTENCY_KEY`]) and the trace context of a try,
/// `traceparent`, which the sender makes, and `If-None-Match`, which no request carries.
pub const SENDERS_HEADERS: [&str; 3] = [IDEMPOTENCY_KEY, "traceparent", "If-None-Match"];

/// The header that names the file of an upload, which the sender writes from the name of the file
/// that it sends, and the window's upload ([`Operation::upload`]) doesn't hold.
pub const CONTENT_DISPOSITION: &str = "Content-Disposition";

/// The header by which a download asks for the rest of a file, which the sender writes.
const RANGE: &str = "Range";

/// The headers of a download ([`Operation::download`]) that the sender writes where it asks for the
/// rest of a file, and the window's request doesn't hold.
const RANGES: [&str; 2] = [RANGE, "If-Range"];

/// The parameters of the query that sign the address of a file for whoever holds it, which the
/// window's download ([`Operation::download`]) doesn't hold: the sender sends the session's access
/// token with it.
pub const SIGNED: [&str; 3] = ["expires", "session", "signature"];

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
    /// Its parameters, in the order of the copy.
    pub parameters: Vec<Parameter>,
    /// The body of its request, where it takes one.
    pub body: Option<Body>,
    /// The answers that are no problem, each by its status.
    pub successes: Vec<Success>,
    /// The codes of the problems that it answers, each with its status.
    pub refusals: Vec<(u16, String)>,
}

impl Operation {
    /// Whether the window sends it through the shell, as a request that holds its parameters and
    /// its body: the operations whose request's body, where they take one, has one media type of
    /// [`BODIES`], and whose answers that are no problem each have no body, or one of the one
    /// media type [`JSON`]. The others, such as an upload, a download and the stream, take or
    /// give bytes that are no JSON.
    pub fn window(&self) -> bool {
        self.body.as_ref().is_none_or(|body| body.json.is_some()) && self.answers_json()
    }

    /// Whether the window sends it through the shell as an upload, whose body is a file that the
    /// person chose: the operations whose request's body has the one media type [`BYTES`], and
    /// whose answers that are no problem are as those of [`Self::window`].
    pub fn upload(&self) -> bool {
        self.body.as_ref().is_some_and(|body| body.media == [BYTES]) && self.answers_json()
    }

    /// Whether the window sends it through the shell as a download, whose answer is the bytes of a
    /// file, which the shell saves: the operations of the method `GET` that take the header
    /// [`RANGE`] and that a signed-in user alone may send.
    pub fn download(&self) -> bool {
        matches!(self.method, Method::Get) && self.access != "public" && self.takes(RANGE)
    }

    /// Whether each of its answers that are no problem has no body, or one of the one media type
    /// [`JSON`].
    fn answers_json(&self) -> bool {
        self.successes
            .iter()
            .all(|success| success.media.is_empty() || success.json.is_some())
    }

    /// Whether it takes the header [`IDEMPOTENCY_KEY`], whose key the sender makes and sends again
    /// with each try of a request.
    pub fn keyed(&self) -> bool {
        self.takes(IDEMPOTENCY_KEY)
    }

    /// Whether it takes the header [`CONTENT_DISPOSITION`], in which the sender names the file of an
    /// upload.
    pub fn named(&self) -> bool {
        self.takes(CONTENT_DISPOSITION)
    }

    /// Whether it takes the header `name`.
    fn takes(&self, name: &str) -> bool {
        self.parameters
            .iter()
            .any(|parameter| parameter.place == Place::Header && parameter.name == name)
    }
}

/// Where a parameter stands in a request.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Place {
    Path,
    Query,
    Header,
}

/// A parameter of an operation.
pub struct Parameter {
    pub name: String,
    pub place: Place,
    pub shape: Shape,
    /// Whether the operation requires it.
    pub required: bool,
}

/// The body of an operation's request, which the operation requires.
pub struct Body {
    /// Its media types.
    pub media: Vec<String>,
    /// Where it has one media type, of [`BODIES`], that media type with the shape of its schema.
    pub json: Option<(String, Shape)>,
}

/// An answer of an operation that is no problem.
pub struct Success {
    pub status: u16,
    /// The media types of its body, none where it documents no `content`.
    pub media: Vec<String>,
    /// Where its body has one media type, [`JSON`], the shape of its schema.
    pub json: Option<Shape>,
    /// Whether it documents the header `ETag` ([`answers::ETAG`]).
    pub etag: bool,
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

/// Reads each frame: each schema that `components.schemas.Frame.oneOf` refers to, by a member of
/// no other key but `$ref` and those that [`model::known`] passes over, where `Frame` holds no
/// other key but a `description`, an object of `event`, the one value of the schema's `x-event`,
/// `data`, a text whose `contentMediaType` is `application/json` and whose `contentSchema` is an
/// object of `data`, a reference to the payload's schema, and `trace_id`, a text or `null`, and
/// `id`, a UUID, where it has one.
///
/// # Errors
///
/// Fails where `components.schemas` is no object; where `Frame` is absent or no object, holds a
/// key but `oneOf` and `description`, or its `oneOf` is no list; where a member of its `oneOf`
/// holds a key beside its `$ref` that [`model::known`] doesn't take, or refers to no schema of
/// `components.schemas`; on each frame of another form; and on a schema of an `x-event` that
/// `Frame` doesn't refer to.
pub fn frames(contract: &Value) -> Result<Vec<Frame>, Unread> {
    let union = contract.pointer("/components/schemas/Frame");
    answers::known(
        union.unwrap_or(&Value::Null),
        &["oneOf", "description"],
        "/components/schemas/Frame",
    )?;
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
        model::known(member, &["$ref"], &member_at)?;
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
            "is no frame of `event`, `data` of the `contentMediaType` `application/json` and a `contentSchema` of `data` and `trace_id`, and `id`",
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
    let is_data = by("data").is_some_and(|f| f.required && matches!(f.shape, Shape::Text));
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
/// `x-access`, its `x-permission` where it has one, its parameters ([`request::parameters`]),
/// the body of its request ([`request::body`]), and its answers ([`answers::read`]), and with no
/// key but those of [`OPERATION`]. An operation that the window sends ([`Operation::window`])
/// holds no header parameter but [`IF_MATCH`] and [`SENDERS_HEADERS`], an upload
/// ([`Operation::upload`]) but those and [`CONTENT_DISPOSITION`], and a download
/// ([`Operation::download`]) but those and [`RANGES`].
///
/// # Errors
///
/// Fails where `paths` is no object; on a path whose item is no object, or holds a key that is no
/// method; on an operation that is no object, holds a key that is none of [`OPERATION`], has an
/// `x-access` of none of [`ACCESS`], or an `x-permission` that is no text; where
/// [`request::parameters`], [`request::body`] or [`answers::read`] fails on it; and on an
/// operation that the window sends, an upload or a download that takes another header than those.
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
    let keys = model::object(Some(operation), at)?;
    if let Some(key) = keys.keys().find(|key| !OPERATION.contains(&key.as_str())) {
        return Err(Unread::at(
            at,
            format!("holds `{key}`, which no type is made from"),
        ));
    }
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
    let answers::Answers {
        successes,
        refusals,
    } = answers::read(contract, operation, at)?;
    let read = Operation {
        name: format!("{} {path}", key.to_uppercase()),
        method,
        path: path.to_owned(),
        access: access.to_owned(),
        permission,
        parameters: request::parameters(operation, path, at)?,
        body: request::body(operation, at)?,
        successes,
        refusals,
    };
    let unsent = read.parameters.iter().find(|parameter| {
        parameter.place == Place::Header
            && parameter.name != IF_MATCH
            && !(read.upload() && parameter.name == CONTENT_DISPOSITION)
            && !(read.download() && RANGES.contains(&parameter.name.as_str()))
            && !SENDERS_HEADERS.contains(&parameter.name.as_str())
    });
    match unsent {
        Some(parameter) if read.window() || read.upload() || read.download() => Err(Unread::at(
            at,
            format!(
                "takes the header `{}`, which the window's request doesn't hold",
                parameter.name
            ),
        )),
        _ => Ok(read),
    }
}
