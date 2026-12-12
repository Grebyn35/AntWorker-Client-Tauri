//! The schemas of the copy of the contract, in the forms that the types are made from (ARCH-04).
//! [`schemas`] reads them, and fails on each form that it doesn't name, so that a newer contract
//! that uses another form fails `just contract` instead of making a type that reads it wrongly.

use serde_json::{Map, Value};

use super::Unread;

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
    /// Whether the schema has `additionalProperties: false`: an object that takes no field that
    /// its `properties` don't name.
    pub closed: bool,
}

/// What a schema of the copy is.
pub enum Schema {
    /// An object, with its fields: a schema of `properties`, or one of `allOf` whose members are
    /// such objects, whose fields are merged, the later member's over the earlier's.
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
#[derive(Clone)]
pub struct Field {
    pub name: String,
    pub shape: Shape,
    /// Whether the object's `required` names it: a field that it doesn't name may be absent.
    pub required: bool,
}

/// The shape of a value.
#[derive(Clone)]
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
    /// `additionalProperties` and no `properties`.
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
#[derive(Clone, Copy)]
pub enum Integer {
    I32,
    U32,
    I64,
    U64,
}

/// Reads each schema of `components.schemas`, but the pages of a list ([`LIST`]) and the frames
/// (`x-event`), which [`super::paths`] reads, each in the order of the copy.
///
/// # Errors
///
/// Fails on each schema of a form that [`Schema`] doesn't name, and on each page of a list whose
/// items are not the schema that its name names.
pub fn schemas(contract: &Value) -> Result<Vec<Named>, Unread> {
    let schemas = object(
        contract.pointer("/components/schemas"),
        "/components/schemas",
    )?;
    let mut named = Vec::new();
    for (name, schema) in schemas {
        let at = format!("/components/schemas/{name}");
        if !name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
            || !name.starts_with(|c: char| c.is_ascii_uppercase())
        {
            return Err(Unread::at(
                &at,
                "is no name of the form `Member` or `List_Member`",
            ));
        }
        if let Some(item) = name.strip_prefix(LIST) {
            page(schemas, item, schema, &at)?;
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
fn read(schemas: &Map<String, Value>, schema: &Value, at: &str) -> Result<Schema, Unread> {
    if let Some(members) = schema.get("oneOf").and_then(Value::as_array)
        && members.iter().all(|member| member.get("$ref").is_some())
    {
        known(schema, &["oneOf"], at)?;
        return union(schemas, members, at);
    }
    if let Some(members) = schema.get("allOf").and_then(Value::as_array) {
        known(schema, &["allOf"], at)?;
        let mut fields: Vec<Field> = Vec::new();
        for (index, member) in members.iter().enumerate() {
            let member_at = format!("{at}/allOf/{index}");
            let target = match member.get("$ref") {
                Some(_) => referenced(schemas, member, &member_at)?.1,
                None => member,
            };
            let Shape::Object(more) = shape(target, &member_at)? else {
                return Err(Unread::at(&member_at, "is no object"));
            };
            for field in more {
                match fields.iter_mut().find(|known| known.name == field.name) {
                    Some(known) => {
                        known.required |= field.required;
                        known.shape = field.shape;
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

/// Reads the `oneOf` at `at`, whose members are each a reference to an object.
fn union(schemas: &Map<String, Value>, members: &[Value], at: &str) -> Result<Schema, Unread> {
    let mut read = Vec::new();
    for (index, member) in members.iter().enumerate() {
        let member_at = format!("{at}/oneOf/{index}");
        known(member, &["$ref"], &member_at)?;
        let (name, target) = referenced(schemas, member, &member_at)?;
        let Schema::Object(fields) = self::read(schemas, target, &member_at)? else {
            return Err(Unread::at(&member_at, "refers to no object"));
        };
        read.push((name, fields));
    }
    let tags: Vec<&str> = read.first().map_or_else(Vec::new, |(_, fields)| {
        fields
            .iter()
            .filter(|field| field.required && one_value(&field.shape).is_some())
            .map(|field| field.name.as_str())
            .collect()
    });
    let tag = tags.into_iter().find(|tag| {
        let mut values: Vec<&str> = read
            .iter()
            .filter_map(|(_, fields)| fields.iter().find(|field| field.name == *tag))
            .filter(|field| field.required)
            .filter_map(|field| one_value(&field.shape))
            .collect();
        let all = values.len() == read.len();
        values.sort_unstable();
        values.dedup();
        all && values.len() == read.len()
    });
    let Some(tag) = tag else {
        return Err(Unread::at(
            at,
            "has no field that each member requires with another one value",
        ));
    };
    Ok(Schema::Union {
        tag: tag.to_owned(),
        members: read.into_iter().map(|(name, _)| name.to_owned()).collect(),
    })
}

/// The one value of an [`Shape::Enum`] that holds one.
pub fn one_value(shape: &Shape) -> Option<&str> {
    match shape {
        Shape::Enum(values) if values.len() == 1 => values.first().map(String::as_str),
        _ => None,
    }
}

/// Checks that the page of a list `List_<item>`, at `at`, is an object of `items`, an array of
/// the schema `item` as it stands in `components.schemas`, and of `next_cursor`, a text or
/// `null`, both required: the copy writes a page's items out, where it would refer to `item`.
fn page(schemas: &Map<String, Value>, item: &str, page: &Value, at: &str) -> Result<(), Unread> {
    let expected = schemas
        .get(item)
        .ok_or_else(|| Unread::at(at, format!("is a page of `{item}`, which is no schema")))?;
    let items = page.pointer("/properties/items/items");
    let cursor = page
        .pointer("/properties/next_cursor")
        .map(|cursor| shape(cursor, &format!("{at}/properties/next_cursor")));
    let required: Vec<&str> = page
        .get("required")
        .and_then(Value::as_array)
        .map(|names| names.iter().filter_map(Value::as_str).collect())
        .unwrap_or_default();
    let fields: Vec<&String> = page
        .get("properties")
        .and_then(Value::as_object)
        .map(|properties| properties.keys().collect())
        .unwrap_or_default();
    let is_cursor =
        matches!(cursor, Some(Ok(Shape::Nullable(ref text))) if matches!(**text, Shape::Text));
    let is_page = items.is_some_and(|items| without_words(items) == without_words(expected))
        && is_cursor
        && fields == ["items", "next_cursor"]
        && required.len() == 2
        && required.contains(&"items")
        && required.contains(&"next_cursor");
    if is_page {
        Ok(())
    } else {
        Err(Unread::at(
            at,
            format!(
                "is no object of `items`, each the schema `{item}`, and `next_cursor`, a text or null"
            ),
        ))
    }
}

/// `value` without the keywords of [`WORDS`], at every depth.
fn without_words(value: &Value) -> Value {
    match value {
        Value::Object(map) => Value::Object(
            map.iter()
                .filter(|(key, _)| !WORDS.contains(&key.as_str()))
                .map(|(key, value)| (key.clone(), without_words(value)))
                .collect(),
        ),
        Value::Array(values) => Value::Array(values.iter().map(without_words).collect()),
        other => other.clone(),
    }
}

/// Reads the shape of the schema at `at`.
///
/// # Errors
///
/// Fails on a schema of a form that [`Shape`] doesn't name, and on a keyword that is none of
/// what the form takes, [`BOUNDS`] and [`WORDS`].
pub fn shape(schema: &Value, at: &str) -> Result<Shape, Unread> {
    if without_words(schema) == serde_json::json!({}) {
        return Ok(Shape::Any);
    }
    if let Some(target) = schema.get("$ref") {
        known(schema, &["$ref"], at)?;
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
            let kinds: Vec<&str> = kinds.iter().filter_map(Value::as_str).collect();
            match kinds.as_slice() {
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
    let format = schema.get("format").and_then(Value::as_str);
    match kind {
        "string" => {
            known(schema, &["type", "enum", "format"], at)?;
            if let Some(values) = schema.get("enum") {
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
            let unsigned = schema
                .get("minimum")
                .and_then(Value::as_i64)
                .is_some_and(|least| least >= 0);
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
        (None, Some(Value::Object(_))) => {
            let values = more.map_or(Ok(Shape::Text), |values| {
                shape(values, &format!("{at}/additionalProperties"))
            })?;
            Ok(Shape::Map(Box::new(values)))
        }
        (properties, None | Some(Value::Bool(false))) => {
            let required: Vec<&str> = schema
                .get("required")
                .and_then(Value::as_array)
                .map(|names| names.iter().filter_map(Value::as_str).collect())
                .unwrap_or_default();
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
            "is an object of `properties` and `additionalProperties`, or of `additionalProperties: true`",
        )),
    }
}

/// The name and the schema that the reference `member`, at `at`, names in `schemas`.
fn referenced<'a>(
    schemas: &'a Map<String, Value>,
    member: &Value,
    at: &str,
) -> Result<(&'a str, &'a Value), Unread> {
    member
        .get("$ref")
        .and_then(Value::as_str)
        .and_then(|target| target.strip_prefix(SCHEMAS))
        .and_then(|name| schemas.get_key_value(name))
        .map(|(name, schema)| (name.as_str(), schema))
        .ok_or_else(|| Unread::at(at, "refers to no schema of `components.schemas`"))
}

/// The object at `at`.
pub fn object<'a>(value: Option<&'a Value>, at: &str) -> Result<&'a Map<String, Value>, Unread> {
    value
        .and_then(Value::as_object)
        .ok_or_else(|| Unread::at(at, "is no object"))
}

/// Fails where `schema`, at `at`, holds a keyword that is none of `form`, [`BOUNDS`] and
/// [`WORDS`].
fn known(schema: &Value, form: &[&str], at: &str) -> Result<(), Unread> {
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
