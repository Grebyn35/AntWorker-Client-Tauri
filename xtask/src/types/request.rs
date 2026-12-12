//! The parameters of an operation's request and its body, in the forms that the types are made
//! from (ARCH-04). [`parameters`] and [`body`] fail on each form that they don't name.

use serde_json::Value;

use super::held::SECRETS;
use super::model::{self, Shape};
use super::paths::{BODIES, Body, Parameter, Place};
use super::{Unread, answers, keys};

/// The keys of a parameter that the types read, `in`, `name`, `required`, `schema`, `style` and
/// `explode`, and the one that they pass over, its words for humans, `description`.
const PARAMETER: [&str; 7] = [
    "in",
    "name",
    "required",
    "schema",
    "description",
    "style",
    "explode",
];

/// Reads the parameters of `operation`, at `at`, an operation on `path`: each of `parameters`
/// that stands in the path, the query or a header, with the shape of its schema, each key in the
/// JSON type that [`keys`] reads. A parameter of the path is required, and the path names each in
/// braces. A parameter that is an array stands in the query, with the `style` `form` and
/// `explode` false, which writes its values apart by commas, and a parameter that is no array has
/// neither. No parameter of the path or the query is named as one of [`SECRETS`], which the
/// window's request would hold.
///
/// # Errors
///
/// Fails where `parameters` is no list; on a parameter that is no object, holds a key that is
/// none of [`PARAMETER`], has no `name`, has a key of another JSON type than [`keys`] reads, or
/// stands in none of the path, the query and a header; on one of another form than this says;
/// where [`model::shape`] fails on its schema; and where the path names a parameter that the
/// operation has none of.
pub fn parameters(operation: &Value, path: &str, at: &str) -> Result<Vec<Parameter>, Unread> {
    let Some(listed) = operation.get("parameters") else {
        return Ok(Vec::new());
    };
    let listed = listed
        .as_array()
        .ok_or_else(|| Unread::at(&format!("{at}/parameters"), "is no list"))?;
    let mut read = Vec::new();
    for (index, parameter) in listed.iter().enumerate() {
        let parameter_at = format!("{at}/parameters/{index}");
        let unread = |what: &str| Unread::at(&parameter_at, what);
        if let Some(key) = parameter
            .as_object()
            .ok_or_else(|| unread("is no object"))?
            .keys()
            .find(|key| !PARAMETER.contains(&key.as_str()))
        {
            return Err(unread(&format!(
                "holds `{key}`, which no type is made from"
            )));
        }
        let name =
            keys::text(parameter, "name", &parameter_at)?.ok_or_else(|| unread("has no `name`"))?;
        let place = match keys::text(parameter, "in", &parameter_at)? {
            Some("path") => Place::Path,
            Some("query") => Place::Query,
            Some("header") => Place::Header,
            _ => return Err(unread("is in none of the path, the query and a header")),
        };
        if place != Place::Header && SECRETS.contains(&name) {
            return Err(unread(
                "is a parameter named as a secret, which the window's request would hold",
            ));
        }
        let required = keys::boolean(parameter, "required", &parameter_at)?.unwrap_or(false);
        let shape = model::shape(
            parameter.get("schema").unwrap_or(&Value::Null),
            &format!("{parameter_at}/schema"),
        )?;
        let styled = (
            keys::text(parameter, "style", &parameter_at)?,
            keys::boolean(parameter, "explode", &parameter_at)?,
        );
        let is_array = matches!(shape, Shape::Array(_));
        match (place, is_array, styled) {
            (Place::Query, true, (Some("form"), Some(false))) | (_, false, (None, None)) => {}
            _ => {
                return Err(unread(
                    "is no array of the query of the `style` `form` without `explode`, and has either",
                ));
            }
        }
        if place == Place::Path && (!required || !path.contains(&format!("{{{name}}}"))) {
            return Err(unread(
                "is a parameter of the path that it requires and names in braces, and isn't",
            ));
        }
        read.push(Parameter {
            name: name.to_owned(),
            place,
            shape,
            required,
        });
    }
    let named = path
        .split('{')
        .skip(1)
        .filter_map(|part| part.split_once('}'));
    match named.map(|(name, _)| name).find(|name| {
        !read
            .iter()
            .any(|p| p.place == Place::Path && p.name == *name)
    }) {
        Some(name) => Err(Unread::at(
            at,
            format!("names `{name}` in its path, and has no parameter of the path of that name"),
        )),
        None => Ok(read),
    }
}

/// Reads the body of the request of `operation`, at `at`, or none where it has no `requestBody`:
/// a `requestBody` that the operation requires, of one or more media types, each of no key but
/// those of [`answers::MEDIA`], the schema of each of [`BODIES`] that [`model::shape`] reads. It
/// passes over the schema of each other media type, and the body's words for humans, its
/// `description`.
///
/// # Errors
///
/// Fails where `requestBody` is no object, holds a key but `content`, `required` and
/// `description`, or has no `required` of `true`; where it has no `content`, or one that is no
/// object or names no media type; on a media type of it that is no object, or holds a key that is
/// none of [`answers::MEDIA`] ([`answers::media_types`]); and on one of [`BODIES`] that has no
/// `schema`, or one that [`model::shape`] fails on.
pub fn body(operation: &Value, at: &str) -> Result<Option<Body>, Unread> {
    let Some(body) = operation.get("requestBody") else {
        return Ok(None);
    };
    let body_at = format!("{at}/requestBody");
    let unread = |what: &str| Unread::at(&body_at, what);
    if let Some(key) = body
        .as_object()
        .ok_or_else(|| unread("is no object"))?
        .keys()
        .find(|key| !["content", "required", "description"].contains(&key.as_str()))
    {
        return Err(unread(&format!(
            "holds `{key}`, which no type is made from"
        )));
    }
    if body.get("required") != Some(&Value::Bool(true)) {
        return Err(unread("is a body that the operation doesn't require"));
    }
    let content_at = format!("{body_at}/content");
    let content = model::object(body.get("content"), &content_at)?;
    if content.is_empty() {
        return Err(unread("has a `content` of no media type"));
    }
    answers::media_types(content, &content_at)?;
    let mut json = None;
    for (kind, media) in content {
        if BODIES.contains(&kind.as_str()) {
            let schema_at = format!("{body_at}/content/{}/schema", kind.replace('/', "~1"));
            let shape = model::shape(media.get("schema").unwrap_or(&Value::Null), &schema_at)?;
            json = Some((kind.clone(), shape));
        }
    }
    Ok(Some(Body {
        media: content.keys().cloned().collect(),
        json: json.filter(|_| content.len() == 1),
    }))
}
