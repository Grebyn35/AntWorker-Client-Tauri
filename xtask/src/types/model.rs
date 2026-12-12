//! The schemas of the copy of the contract, in the forms that the types are made from (ARCH-04).
//! [`schemas`] reads them, and fails on each form that it doesn't name, so that a newer contract
//! that uses another form fails `just contract` instead of making a type that reads it wrongly.

use serde_json::{Map, Value};

use super::{Unread, keys};

mod page;
mod parts;
mod union;

pub use parts::{object, referenced, required};

/// The start of a reference to a schema of the copy.
pub const SCHEMAS: &str = "#/components/schemas/";

/// The start of the name of a schema that is a page of a list: `List_Member` is a page of
/// `Member`.
pub const LIST: &str = "List_";

/// The keywords of a schema that bound a value, which no type checks but `minimum`, which makes
/// an integer of 0 or more unsigned ([`Integer`]).
const BOUNDS: [&str; 8] = [
    "maxItems",
    "maxLength",
    "maximum",
    "minItems",
    "minLength",
    "minimum",
    "pattern",
    "propertyNames",
];

/// The keywords of a schema that say nothing of a value's form: its words for humans, a value
/// that a request takes where it names none, and the marks that the contract puts on an entry of
/// an audit log and on a frame, which the schema's `enum` says again.
const WORDS: [&str; 4] = ["default", "description", "x-audit-action", "x-event"];

/// A schema of the copy, by its name.
pub struct Named {
    pub name: String,
    pub schema: Schema,
    /// Whether the schema has `additionalProperties: false`, and so takes no field that its
    /// `properties` don't name.
    pub closed: bool,
}

/// What a schema of the copy is.
pub enum Schema {
    /// An object, with its fields: a schema of `properties`, or one of `allOf` whose members are
    /// such objects, none of `additionalProperties: false`, whose fields are merged: a field that
    /// two members name, which the later gives the earlier's shape or one that narrows it
    /// ([`narrows`]), takes the later member's shape, and is required where either member
    /// requires it.
    Object(Vec<Field>),
    /// A text of one of a list of values: a schema of `type` `string` and an `enum`.
    Enum(Vec<String>),
    /// One of several objects, which the one value of the field `tag` of each tells apart: a
    /// schema of `oneOf` whose members are references alone, to objects that each give `tag`
    /// another one value.
    Union { tag: String, members: Vec<String> },
    /// A value of another shape, under the schema's name, as `UserId` names a UUID.
    Scalar(Shape),
}

/// A field of an object.
#[derive(Clone, PartialEq)]
pub struct Field {
    pub name: String,
    pub shape: Shape,
    /// Whether the object's `required` names it: a field that it doesn't name may be absent.
    pub required: bool,
}

/// The shape of a value.
#[derive(Clone, PartialEq)]
pub enum Shape {
    /// The schema of the copy of that name.
    Schema(String),
    /// A page of a list of the schema of the copy of that name ([`LIST`]).
    List(String),
    /// A text, which may be any: a `string` with no `format`, or the `format` `password` or
    /// `binary`.
    Text,
    /// A `string` of the `format` `uuid`.
    Uuid,
    /// A `string` of the `format` `date-time`.
    Time,
    Integer(Integer),
    Boolean,
    /// A `string` of one of a list of values.
    Enum(Vec<String>),
    Array(Box<Self>),
    /// An object whose fields' names are any text, each with a value of the shape: one of
    /// `additionalProperties`, and neither `properties` nor `required`.
    Map(Box<Self>),
    Object(Vec<Field>),
    /// A value of the shape, or `null`: a `type` of two, one of which is `null`, or a `oneOf` of
    /// a schema and `{ "type": "null" }`.
    Nullable(Box<Self>),
    /// A value of any form: the schema `{}`.
    Any,
}

/// The kind of an integer: its `format`, `int32` or `int64`, and whether its `minimum` is 0 or
/// more. An integer of no `format` is of `int64`.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Integer {
    I32,
    U32,
    I64,
    U64,
}

/// Reads each schema of `components.schemas`, each in the order of their names, in which
/// `serde_json`'s map, without its feature `preserve_order`, gives them, but the pages of a list
/// ([`LIST`]), which it checks as `page` says, and the frames (`x-event`) and `Frame`, which
/// [`super::paths::frames`] reads.
///
/// # Errors
///
/// Fails where `components.schemas` is no object, on each name of a schema of another form than
/// `Member` or `List_Member`, on each schema of a form that [`Schema`] doesn't name, and on each
/// page of a list of another form than `page` reads, as one whose items are not the schema that
/// its name names.
pub fn schemas(contract: &Value) -> Result<Vec<Named>, Unread> {
    let schemas = object(
        contract.pointer("/components/schemas"),
        "/components/schemas",
    )?;
    let mut named = Vec::new();
    for (name, schema) in schemas {
        let at = format!("/components/schemas/{name}");
        let own = name.strip_prefix(LIST).unwrap_or(name);
        if !own.chars().all(|c| c.is_ascii_alphanumeric())
            || !own.starts_with(|c: char| c.is_ascii_uppercase())
        {
            return Err(Unread::at(
                &at,
                "is no name of the form `Member` or `List_Member`",
            ));
        }
        if let Some(item) = name.strip_prefix(LIST) {
            page::page(schemas, item, schema, &at)?;
        } else if schema.get("x-event").is_none() && name != "Frame" {
            named.push(Named {
                name: name.clone(),
                schema: read(schemas, schema, &at)?,
                closed: schema.get("additionalProperties") == Some(&Value::Bool(false)),
            });
        }
    }
    Ok(named)
}

/// Reads the schema at `at`, a schema of `components.schemas` that is no page and no frame.
///
/// # Errors
///
/// Fails on a `oneOf` whose members each hold a `$ref`, where it holds a keyword beside it that
/// [`known`] doesn't take, or a `minimum`, and where [`union::union`] fails on it. Fails on an
/// `allOf` that holds a keyword beside it that [`known`] doesn't take, and on each member of it:
/// one that holds a keyword beside its `$ref` that [`known`] doesn't take, or refers to no schema
/// of `components.schemas`; one that [`shape`] fails on, or that refers to a schema that it fails
/// on; one that is, or refers to, no object, or one of `additionalProperties: false`; and one that
/// gives a field that an earlier member names a shape that neither is that member's nor narrows
/// it ([`narrows`]). Fails where [`shape`] fails on a schema of any other form.
fn read(schemas: &Map<String, Value>, schema: &Value, at: &str) -> Result<Schema, Unread> {
    if let Some(members) = schema.get("oneOf").and_then(Value::as_array)
        && members.iter().all(|member| member.get("$ref").is_some())
    {
        known(schema, &["oneOf"], at)?;
        unbounded(schema, at)?;
        return union::union(schemas, members, at);
    }
    if let Some(members) = schema.get("allOf").and_then(Value::as_array) {
        known(schema, &["allOf"], at)?;
        let mut fields: Vec<Field> = Vec::new();
        for (index, member) in members.iter().enumerate() {
            let member_at = format!("{at}/allOf/{index}");
            let (target, target_at) = match member.get("$ref") {
                Some(_) => {
                    known(member, &["$ref"], &member_at)?;
                    let (name, target) = referenced(schemas, member, &member_at)?;
                    (target, format!("/components/schemas/{name}"))
                }
                None => (member, member_at.clone()),
            };
            let Shape::Object(more) = shape(target, &target_at)? else {
                return Err(Unread::at(&member_at, "is no object, or refers to none"));
            };
            if target.get("additionalProperties") == Some(&Value::Bool(false)) {
                return Err(Unread::at(
                    &member_at,
                    "takes no field that it doesn't name, or refers to a schema that takes none, which no type of an `allOf` is made from",
                ));
            }
            for field in more {
                match fields.iter_mut().find(|known| known.name == field.name) {
                    Some(known) if narrows(schemas, &known.shape, &field.shape) => {
                        known.required |= field.required;
                        known.shape = field.shape;
                    }
                    Some(_) => {
                        return Err(Unread::at(
                            &member_at,
                            format!(
                                "gives `{}` another shape than an earlier member, and narrows it in no way that a type is made from",
                                field.name
                            ),
                        ));
                    }
                    None => fields.push(field),
                }
            }
        }
        return Ok(Schema::Object(fields));
    }
    Ok(match shape(schema, at)? {
        Shape::Object(fields) => Schema::Object(fields),
        Shape::Enum(values) => Schema::Enum(values),
        other => Schema::Scalar(other),
    })
}

/// Whether `later`, the shape that a member of an `allOf` gives a field, is `earlier`, the shape
/// that an earlier member gives it, or narrows it in one of two ways: `later` is an `enum` and
/// `earlier` a text ([`Shape::Text`]), or `later` is a reference to a schema of `schemas` whose
/// shape is an object ([`Shape::Object`]) and `earlier` an object of any field (a [`Shape::Map`]
/// of [`Shape::Any`]).
fn narrows(schemas: &Map<String, Value>, earlier: &Shape, later: &Shape) -> bool {
    match (earlier, later) {
        (Shape::Text, Shape::Enum(_)) => true,
        (Shape::Map(values), Shape::Schema(name)) if **values == Shape::Any => schemas
            .get(name)
            .is_some_and(|schema| matches!(shape(schema, ""), Ok(Shape::Object(_)))),
        _ => earlier == later,
    }
}

/// The one value of an [`Shape::Enum`] that holds one.
pub fn one_value(shape: &Shape) -> Option<&str> {
    match shape {
        Shape::Enum(values) if values.len() == 1 => values.first().map(String::as_str),
        _ => None,
    }
}

/// `value` without the keywords of [`WORDS`], at every depth, but the names of the fields of a
/// `properties`, which are no keywords.
fn without_words(value: &Value) -> Value {
    match value {
        Value::Object(map) => Value::Object(
            map.iter()
                .filter(|(key, _)| !WORDS.contains(&key.as_str()))
                .map(|(key, value)| match (key.as_str(), value) {
                    ("properties", Value::Object(fields)) => {
                        let fields = fields
                            .iter()
                            .map(|(name, field)| (name.clone(), without_words(field)))
                            .collect();
                        (key.clone(), Value::Object(fields))
                    }
                    _ => (key.clone(), without_words(value)),
                })
                .collect(),
        ),
        Value::Array(values) => Value::Array(values.iter().map(without_words).collect()),
        other => other.clone(),
    }
}

/// Fails where `schema`, at `at`, a `$ref` or a `oneOf`, holds a `minimum`, which the task reads
/// of an integer alone, and which no type is made from beside them.
fn unbounded(schema: &Value, at: &str) -> Result<(), Unread> {
    match schema.get("minimum") {
        Some(_) => Err(Unread::at(
            at,
            "holds `minimum` beside a `$ref` or a `oneOf`, which no type is made from",
        )),
        None => Ok(()),
    }
}

/// Reads the shape of the schema at `at`.
///
/// # Errors
///
/// Fails on a schema of a form that [`Shape`] doesn't name, as a `oneOf` of other than a schema
/// and `null`, a `type` of other than one type and `null`, an array of no `items`, or an object of
/// `additionalProperties: true`; on a keyword that is none of what the form takes, [`BOUNDS`] and
/// [`WORDS`], and on a `minimum` beside a `$ref` or a `oneOf`; on a `format` that is no text, or
/// that stands beside an `enum`, and on an integer's `minimum` that is no integer ([`keys`]); on a
/// `$ref` that is no text, or that doesn't start with [`SCHEMAS`]; and on a `required` that is no
/// list of texts, or that names a field that the object has no property of.
pub fn shape(schema: &Value, at: &str) -> Result<Shape, Unread> {
    if without_words(schema) == serde_json::json!({}) {
        return Ok(Shape::Any);
    }
    if let Some(target) = schema.get("$ref") {
        known(schema, &["$ref"], at)?;
        unbounded(schema, at)?;
        let name = target
            .as_str()
            .and_then(|target| target.strip_prefix(SCHEMAS))
            .ok_or_else(|| Unread::at(at, "refers to no schema of `components.schemas`"))?;
        return Ok(match name.strip_prefix(LIST) {
            Some(item) => Shape::List(item.to_owned()),
            None => Shape::Schema(name.to_owned()),
        });
    }
    if let Some(members) = schema.get("oneOf") {
        known(schema, &["oneOf"], at)?;
        unbounded(schema, at)?;
        let (Some(first), Some(second), None) = (
            members.get(0),
            members.get(1),
            members.as_array().and_then(|all| all.get(2)),
        ) else {
            return Err(Unread::at(at, "is a `oneOf` of other than two schemas"));
        };
        let null = |member: &Value| without_words(member) == serde_json::json!({ "type": "null" });
        return match (null(first), null(second)) {
            (false, true) => Ok(Shape::Nullable(Box::new(shape(
                first,
                &format!("{at}/oneOf/0"),
            )?))),
            (true, false) => Ok(Shape::Nullable(Box::new(shape(
                second,
                &format!("{at}/oneOf/1"),
            )?))),
            _ => Err(Unread::at(
                at,
                "is a `oneOf` of other than a schema and `null`",
            )),
        };
    }
    match schema.get("type") {
        Some(Value::String(kind)) => typed(schema, kind, at),
        Some(Value::Array(kinds)) => {
            let kinds: Option<Vec<&str>> = kinds.iter().map(Value::as_str).collect();
            match kinds.unwrap_or_default().as_slice() {
                [kind, "null"] | ["null", kind] if *kind != "null" => {
                    Ok(Shape::Nullable(Box::new(typed(schema, kind, at)?)))
                }
                _ => Err(Unread::at(
                    at,
                    "has a `type` of other than one type and `null`",
                )),
            }
        }
        _ => Err(Unread::at(at, "has no `type`, `$ref` or `oneOf`")),
    }
}

/// Reads the schema at `at`, whose `type` is `kind`.
fn typed(schema: &Value, kind: &str, at: &str) -> Result<Shape, Unread> {
    let format = keys::text(schema, "format", at)?;
    match kind {
        "string" => {
            known(schema, &["type", "enum", "format"], at)?;
            if let Some(values) = schema.get("enum") {
                if format.is_some() {
                    return Err(Unread::at(
                        at,
                        "holds `format` beside an `enum`, which no type is made from",
                    ));
                }
                return values
                    .as_array()
                    .and_then(|values| {
                        values
                            .iter()
                            .map(|v| v.as_str().map(str::to_owned))
                            .collect()
                    })
                    .map(Shape::Enum)
                    .ok_or_else(|| Unread::at(at, "has an `enum` of other than texts"));
            }
            match format {
                None | Some("password" | "binary") => Ok(Shape::Text),
                Some("uuid") => Ok(Shape::Uuid),
                Some("date-time") => Ok(Shape::Time),
                Some(other) => Err(Unread::at(at, format!("is a text of the format `{other}`"))),
            }
        }
        "integer" => {
            known(schema, &["type", "format"], at)?;
            let unsigned = keys::integer(schema, "minimum", at)?.is_some_and(|least| least >= 0);
            match (format, unsigned) {
                (Some("int32"), false) => Ok(Shape::Integer(Integer::I32)),
                (Some("int32"), true) => Ok(Shape::Integer(Integer::U32)),
                (None | Some("int64"), false) => Ok(Shape::Integer(Integer::I64)),
                (None | Some("int64"), true) => Ok(Shape::Integer(Integer::U64)),
                (Some(other), _) => Err(Unread::at(
                    at,
                    format!("is an integer of the format `{other}`"),
                )),
            }
        }
        "boolean" => known(schema, &["type"], at).map(|()| Shape::Boolean),
        "array" => {
            known(schema, &["type", "items"], at)?;
            let items = schema
                .get("items")
                .ok_or_else(|| Unread::at(at, "is an array of no `items`"))?;
            Ok(Shape::Array(Box::new(shape(
                items,
                &format!("{at}/items"),
            )?)))
        }
        "object" => object_shape(schema, at),
        other => Err(Unread::at(at, format!("is of the type `{other}`"))),
    }
}

/// Reads the schema at `at`, whose `type` is `object`.
fn object_shape(schema: &Value, at: &str) -> Result<Shape, Unread> {
    known(
        schema,
        &["type", "properties", "required", "additionalProperties"],
        at,
    )?;
    let properties = schema
        .get("properties")
        .map(|p| object(Some(p), &format!("{at}/properties")));
    let more = schema.get("additionalProperties");
    match (properties, more) {
        (None, Some(Value::Object(_))) if schema.get("required").is_none() => {
            let values = more.map_or(Ok(Shape::Text), |values| {
                shape(values, &format!("{at}/additionalProperties"))
            })?;
            Ok(Shape::Map(Box::new(values)))
        }
        (properties, None | Some(Value::Bool(false))) => {
            let required = required(schema, at)?;
            let mut fields = Vec::new();
            for (name, property) in properties.transpose()?.into_iter().flatten() {
                fields.push(Field {
                    name: name.clone(),
                    shape: shape(property, &format!("{at}/properties/{name}"))?,
                    required: required.contains(&name.as_str()),
                });
            }
            match required
                .iter()
                .find(|name| !fields.iter().any(|field| field.name == **name))
            {
                Some(name) => Err(Unread::at(
                    at,
                    format!("requires `{name}`, which it has no property of"),
                )),
                None => Ok(Shape::Object(fields)),
            }
        }
        _ => Err(Unread::at(
            at,
            "is an object of `additionalProperties` and `properties` or `required`, or of `additionalProperties: true`",
        )),
    }
}

/// Fails where `schema`, at `at`, holds a keyword that is none of `form`, [`BOUNDS`] and
/// [`WORDS`].
pub fn known(schema: &Value, form: &[&str], at: &str) -> Result<(), Unread> {
    let keys = schema.as_object().map(Map::keys).into_iter().flatten();
    match keys
        .map(String::as_str)
        .find(|key| !form.contains(key) && !BOUNDS.contains(key) && !WORDS.contains(key))
    {
        Some(key) => Err(Unread::at(
            at,
            format!("holds `{key}`, which no type is made from"),
        )),
        None => Ok(()),
    }
}
