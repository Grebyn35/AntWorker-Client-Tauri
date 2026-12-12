//! The copy of the contract, as the stand-in API reads it to check what passes through it
//! (TEST-04): an operation by its method and its path, and whether a value is one that a schema of
//! the copy describes. It reads the copy itself, apart from the types that `just contract` makes,
//! which are the code under test's (TEST-03).

use std::sync::OnceLock;

use serde_json::{Map, Value};

use super::formats::{check_format, pattern};

/// The copy of the contract, from the repository's root.
const COPY: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../contract/openapi.json");

/// The keywords of a schema that [`conforms`] reads.
const READ: [&str; 18] = [
    "$ref",
    "type",
    "properties",
    "required",
    "additionalProperties",
    "propertyNames",
    "items",
    "minItems",
    "maxItems",
    "enum",
    "oneOf",
    "allOf",
    "format",
    "pattern",
    "minimum",
    "maximum",
    "minLength",
    "maxLength",
];

/// The keywords of a schema that [`conforms`] passes over, which say nothing of a value: the words
/// for humans and the marks of the contract.
const PASSED_OVER: [&str; 4] = ["description", "default", "x-audit-action", "x-event"];

/// The copy, read once.
///
/// # Panics
///
/// Panics where the copy can't be read, or is no JSON.
pub fn copy() -> &'static Value {
    static COPY_READ: OnceLock<Value> = OnceLock::new();
    COPY_READ.get_or_init(|| {
        let text = std::fs::read_to_string(COPY).expect("the copy of the contract is read");
        serde_json::from_str(&text).expect("the copy of the contract is JSON")
    })
}

/// The name, in small letters, of each header that an operation of the copy takes as a parameter,
/// once each, read once.
pub fn header_parameters() -> &'static [String] {
    static NAMES: OnceLock<Vec<String>> = OnceLock::new();
    NAMES.get_or_init(|| {
        let mut names: Vec<String> = copy()
            .get("paths")
            .and_then(Value::as_object)
            .into_iter()
            .flat_map(|paths| paths.values())
            .filter_map(Value::as_object)
            .flat_map(|item| item.values())
            .filter_map(|operation| operation.get("parameters").and_then(Value::as_array))
            .flatten()
            .map(followed)
            .filter(|parameter| parameter.get("in").and_then(Value::as_str) == Some("header"))
            .filter_map(|parameter| parameter.get("name").and_then(Value::as_str))
            .map(str::to_ascii_lowercase)
            .collect();
        names.sort();
        names.dedup();
        names
    })
}

/// An operation of the copy: its name, as `GET /v1/capabilities`, and what the copy says of it.
pub struct Operation {
    pub name: String,
    pub value: &'static Value,
}

/// The operation of the copy that a request of `method` to `path`, without its query, sends, with
/// the value of each parameter of the path, by its name, as it stands in `path`.
pub fn operation(method: &str, path: &str) -> Option<(Operation, Map<String, Value>)> {
    let paths = copy().get("paths")?.as_object()?;
    for (template, item) in paths {
        let Some(value) = item.get(method.to_ascii_lowercase()) else {
            continue;
        };
        let Some(parameters) = matched(template, path) else {
            continue;
        };
        let operation = Operation {
            name: format!("{method} {template}"),
            value,
        };
        return Some((operation, parameters));
    }
    None
}

/// The value of each parameter of `template` in `path`, where `path` is `template` with a
/// segment in the place of each parameter.
fn matched(template: &str, path: &str) -> Option<Map<String, Value>> {
    let templates: Vec<&str> = template.split('/').collect();
    let segments: Vec<&str> = path.split('/').collect();
    if templates.len() != segments.len() {
        return None;
    }
    let mut parameters = Map::new();
    for (part, segment) in templates.iter().zip(&segments) {
        match part.strip_prefix('{').and_then(|p| p.strip_suffix('}')) {
            Some(name) => {
                parameters.insert(name.to_owned(), Value::from(decoded(segment, false)?));
            }
            None if part == segment => {}
            None => return None,
        }
    }
    Some(parameters)
}

/// `text` with each `%` and its two digits of hexadecimal as the byte that they stand for, and,
/// where `plus` says so, as in a query, each `+` as a space, where the bytes are UTF-8.
pub fn decoded(text: &str, plus: bool) -> Option<String> {
    let mut bytes = Vec::new();
    let mut rest = text.bytes();
    while let Some(byte) = rest.next() {
        if byte == b'%' {
            let high = char::from(rest.next()?).to_digit(16)?;
            let low = char::from(rest.next()?).to_digit(16)?;
            bytes.push(u8::try_from(high * 16 + low).ok()?);
        } else if plus && byte == b'+' {
            bytes.push(b' ');
        } else {
            bytes.push(byte);
        }
    }
    String::from_utf8(bytes).ok()
}

/// What `reference`, a `$ref` of the copy, refers to.
pub fn resolved(reference: &str) -> Option<&'static Value> {
    copy().pointer(reference.strip_prefix('#')?)
}

/// `value` where it is a `$ref` of the copy, what it refers to, and otherwise `value`.
pub fn followed(value: &'static Value) -> &'static Value {
    match value.get("$ref").and_then(Value::as_str) {
        Some(reference) => resolved(reference).unwrap_or(value),
        None => value,
    }
}

/// Checks `value` against `schema`, a schema of the copy, at `at`, a JSON Pointer of the value,
/// by the keywords of [`READ`], and gives what doesn't hold.
///
/// # Errors
///
/// Fails, with where and why, where a keyword of `schema` doesn't hold of `value`, where `schema`
/// holds a keyword of neither [`READ`] nor [`PASSED_OVER`], and where it holds a `format` or a
/// `pattern` that the stand-in doesn't read ([`check_format`], [`pattern`]).
pub fn conforms(schema: &Value, value: &Value, at: &str) -> Result<(), String> {
    let Some(keywords) = schema.as_object() else {
        return Err(format!("{at}: the copy's schema is no object"));
    };
    if let Some(key) = keywords
        .keys()
        .find(|key| !READ.contains(&key.as_str()) && !PASSED_OVER.contains(&key.as_str()))
    {
        return Err(format!(
            "{at}: the copy's schema holds `{key}`, which the stand-in doesn't read"
        ));
    }
    if let Some(reference) = schema.get("$ref").and_then(Value::as_str) {
        let target =
            resolved(reference).ok_or_else(|| format!("{at}: no schema of {reference}"))?;
        conforms(target, value, at)?;
    }
    if let Some(kinds) = schema.get("type") {
        let kinds: Vec<&str> = match kinds {
            Value::String(kind) => vec![kind.as_str()],
            Value::Array(kinds) => kinds.iter().filter_map(Value::as_str).collect(),
            _ => Vec::new(),
        };
        if !kinds.iter().any(|kind| is_of(value, kind)) {
            return Err(format!("{at}: {value} is of none of the types {kinds:?}"));
        }
    }
    if let Some(values) = schema.get("enum").and_then(Value::as_array)
        && !values.contains(value)
    {
        return Err(format!("{at}: {value} is none of {values:?}"));
    }
    if let Some(named) = schema.get("format").and_then(Value::as_str) {
        check_format(named, value).map_err(|why| format!("{at}: {why}"))?;
    }
    bounds(schema, value, at)?;
    object(schema, value, at)?;
    list(schema, value, at)?;
    if let Some(members) = schema.get("allOf").and_then(Value::as_array) {
        for member in members {
            conforms(member, value, at)?;
        }
    }
    if let Some(members) = schema.get("oneOf").and_then(Value::as_array) {
        let held = members
            .iter()
            .filter(|member| conforms(member, value, at).is_ok())
            .count();
        if held != 1 {
            return Err(format!(
                "{at}: {value} is of {held} of the `oneOf`'s schemas, not one"
            ));
        }
    }
    Ok(())
}

/// Whether `value` is of the type `kind` of JSON Schema.
fn is_of(value: &Value, kind: &str) -> bool {
    match kind {
        "string" => value.is_string(),
        "integer" => value.is_i64() || value.is_u64(),
        "number" => value.is_number(),
        "boolean" => value.is_boolean(),
        "array" => value.is_array(),
        "object" => value.is_object(),
        "null" => value.is_null(),
        _ => false,
    }
}

/// Checks the `minimum` and `maximum` of `schema` against `value`, where it is a number, and its
/// `minLength`, `maxLength` and `pattern`, where it is a text, at `at`.
fn bounds(schema: &Value, value: &Value, at: &str) -> Result<(), String> {
    if let Some(number) = value.as_f64() {
        let least = schema.get("minimum").and_then(Value::as_f64);
        let most = schema.get("maximum").and_then(Value::as_f64);
        if least.is_some_and(|least| number < least) || most.is_some_and(|most| number > most) {
            return Err(format!("{at}: {number} is out of its bounds"));
        }
    }
    let Some(text) = value.as_str() else {
        return Ok(());
    };
    let length = u64::try_from(text.chars().count()).unwrap_or(u64::MAX);
    let least = schema.get("minLength").and_then(Value::as_u64);
    let most = schema.get("maxLength").and_then(Value::as_u64);
    if least.is_some_and(|least| length < least) || most.is_some_and(|most| length > most) {
        return Err(format!(
            "{at}: a text of {length} characters is out of its bounds"
        ));
    }
    if let Some(written) = schema.get("pattern").and_then(Value::as_str)
        && !pattern(written)
            .map_err(|why| format!("{at}: {why}"))?
            .is_match(text)
    {
        return Err(format!(
            "{at}: {text:?} doesn't match the pattern {written:?}"
        ));
    }
    Ok(())
}

/// Checks the `properties`, the `required`, the `additionalProperties` and the `propertyNames`
/// of `schema` against `value`, where it is an object, at `at`.
fn object(schema: &Value, value: &Value, at: &str) -> Result<(), String> {
    let Some(fields) = value.as_object() else {
        return Ok(());
    };
    let properties = schema.get("properties").and_then(Value::as_object);
    for name in schema
        .get("required")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        if let Some(name) = name.as_str()
            && !fields.contains_key(name)
        {
            return Err(format!("{at}: lacks `{name}`, which the copy requires"));
        }
    }
    for (name, field) in fields {
        let at = format!("{at}/{name}");
        if let Some(names) = schema.get("propertyNames") {
            conforms(
                names,
                &Value::from(name.as_str()),
                &format!("{at}, its name"),
            )?;
        }
        match (
            properties.and_then(|p| p.get(name)),
            schema.get("additionalProperties"),
        ) {
            (Some(property), _) => conforms(property, field, &at)?,
            (None, Some(Value::Bool(false))) => {
                return Err(format!("{at}: is a field that the copy doesn't name"));
            }
            (None, Some(more @ Value::Object(_))) => conforms(more, field, &at)?,
            (None, _) => {}
        }
    }
    Ok(())
}

/// Checks the `minItems`, the `maxItems` and the `items` of `schema` against `value`, where it is
/// a list, at `at`.
fn list(schema: &Value, value: &Value, at: &str) -> Result<(), String> {
    let Some(values) = value.as_array() else {
        return Ok(());
    };
    let count = u64::try_from(values.len()).unwrap_or(u64::MAX);
    let least = schema.get("minItems").and_then(Value::as_u64);
    let most = schema.get("maxItems").and_then(Value::as_u64);
    if least.is_some_and(|least| count < least) || most.is_some_and(|most| count > most) {
        return Err(format!(
            "{at}: a list of {count} items is out of its bounds"
        ));
    }
    if let Some(items) = schema.get("items") {
        for (index, item) in values.iter().enumerate() {
            conforms(items, item, &format!("{at}/{index}"))?;
        }
    }
    Ok(())
}
