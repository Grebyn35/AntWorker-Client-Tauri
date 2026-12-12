//! What several readers of the copy read (ARCH-04): of a schema, its `required` and the schema of
//! `components.schemas` that its `$ref` names, which the readers of [`super`] read, and an object,
//! which [`object`] reads of any value of the copy that a reader takes as one, such as `paths`,
//! an operation, an answer or a `content`.

use serde_json::{Map, Value};

use super::{SCHEMAS, Unread};

/// The names that the `required` of the schema at `at` lists, and none where it has no
/// `required`.
///
/// # Errors
///
/// Fails where its `required` is no list of texts.
pub fn required<'a>(schema: &'a Value, at: &str) -> Result<Vec<&'a str>, Unread> {
    match schema.get("required") {
        None => Ok(Vec::new()),
        Some(names) => names
            .as_array()
            .and_then(|names| names.iter().map(Value::as_str).collect())
            .ok_or_else(|| Unread::at(at, "has a `required` that is no list of texts")),
    }
}

/// The name and the schema that the reference `member`, at `at`, names in `schemas`.
///
/// # Errors
///
/// Fails where the `$ref` of `member` names no schema of `schemas`.
pub fn referenced<'a>(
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
///
/// # Errors
///
/// Fails where there is no value, or it is no object.
pub fn object<'a>(value: Option<&'a Value>, at: &str) -> Result<&'a Map<String, Value>, Unread> {
    value
        .and_then(Value::as_object)
        .ok_or_else(|| Unread::at(at, "is no object"))
}
