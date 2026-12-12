//! The answers of an operation, in the forms that the types are made from (ARCH-04). [`read`]
//! fails on each form that it doesn't name.

use serde_json::{Map, Value};

use super::Unread;
use super::model::{self, SCHEMAS, Shape};
use super::paths::{JSON, Success};

/// The keys of an answer that the types read, `content` and `headers`, and the one that they pass
/// over, its words for humans, `description`.
const ANSWER: [&str; 3] = ["content", "headers", "description"];

/// The keys of a media type of a body that the types read, `schema`, and the one that they pass
/// over, `x-itemSchema`, the schema of each event of a stream, whose frames
/// [`super::paths::frames`] reads of `Frame`. Of an answer under 400, [`read`] reads the `schema`
/// of [`JSON`], of one of 400 or more that of `application/problem+json` ([`problem`]), and of a
/// request's body, [`super::request::body`] reads that of each of [`super::paths::BODIES`]: each
/// passes over the `schema` of each other media type, whose body no type reads.
pub const MEDIA: [&str; 2] = ["schema", "x-itemSchema"];

/// The header of an answer that the shell gives the window (SHELL-020), as an answer's `headers`
/// name it, in small letters or not. The types read each other header of an answer as
/// [`headers`] says, and pass over its `schema`.
pub const ETAG: &str = "etag";

/// Where each answer of `components.responses` stands in the copy, before its name.
const RESPONSES: &str = "/components/responses/";

/// Reads each answer of `components.responses`, at its place, as [`read`] reads an answer of 400
/// or more where its `content` holds `application/problem+json`, which [`problem`] then takes as
/// its one media type, and as one under 400 otherwise, so that one that no operation refers to is
/// read too.
///
/// # Errors
///
/// Fails where `components.responses` is no object, and on each of its answers that is no object,
/// holds a key that is none of [`ANSWER`], or that [`headers`], [`problem`] or [`media`] fails on.
pub fn components(contract: &Value) -> Result<(), Unread> {
    let Some(answers) = contract.pointer("/components/responses") else {
        return Ok(());
    };
    for (name, answer) in model::object(Some(answers), "/components/responses")? {
        let at = format!("{RESPONSES}{name}");
        known(answer, &ANSWER, &at)?;
        let is_problem = answer
            .pointer("/content/application~1problem+json")
            .is_some();
        headers(answer, &at)?;
        if is_problem {
            problem(answer, &at)?;
        } else {
            media(answer, &at)?;
        }
    }
    Ok(())
}

/// The answers of an operation: those that are no problem, and the codes of its problems, each
/// with its status.
pub struct Answers {
    pub successes: Vec<Success>,
    pub refusals: Vec<(u16, String)>,
}

/// The answers of `operation`, at `at`, of `contract`: each answer of a status under 400 as a
/// success, with the media types of its body, the schema of each of which that is [`JSON`]
/// [`model::shape`] reads, and whether it documents [`ETAG`], and each of 400 or more as the codes
/// that its problem's `allOf` gives, as the `enum` of `code` beside a reference to `Problem`,
/// each with its status. An answer may be a reference to one of `components.responses`, of no
/// other key, which it reads at that answer's own place, and holds no key but those of
/// [`ANSWER`], each media type of its body none but those of [`MEDIA`], and its `headers` none
/// but in the form that [`headers`] reads.
///
/// # Errors
///
/// Fails where `responses` is no object; on an answer of no status from 100 to 599; on a
/// reference that holds another key than `$ref`, or refers to no answer of
/// `components.responses`; on an answer, or the answer that a reference names, that is no object
/// or holds a key that is none of [`ANSWER`]; and where [`headers`], [`media`] or [`problem`]
/// fails on it.
pub fn read(contract: &Value, operation: &Value, at: &str) -> Result<Answers, Unread> {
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
        let (answer, answer_at) = match answer.get("$ref") {
            Some(target) => {
                known(answer, &["$ref"], &answer_at)?;
                let at = target
                    .as_str()
                    .and_then(|target| target.strip_prefix("#/components/responses/"))
                    .map(|name| format!("{RESPONSES}{name}"));
                let found = at.and_then(|at| contract.pointer(&at).map(|found| (found, at)));
                found.ok_or_else(|| {
                    Unread::at(&answer_at, "refers to no answer of `components.responses`")
                })?
            }
            None => (answer, answer_at),
        };
        known(answer, &ANSWER, &answer_at)?;
        if code < 400 {
            let (media, json) = media(answer, &answer_at)?;
            successes.push(Success {
                status: code,
                media,
                json,
                etag: headers(answer, &answer_at)?,
            });
        } else {
            headers(answer, &answer_at)?;
            refusals.extend(
                problem(answer, &answer_at)?
                    .into_iter()
                    .map(|refused| (code, refused)),
            );
        }
    }
    Ok(Answers {
        successes,
        refusals,
    })
}

/// Fails where `value`, at `at`, is no object, or holds a key that is none of `keys`.
pub fn known(value: &Value, keys: &[&str], at: &str) -> Result<(), Unread> {
    match model::object(Some(value), at)?
        .keys()
        .find(|key| !keys.contains(&key.as_str()))
    {
        Some(key) => Err(Unread::at(
            at,
            format!("holds `{key}`, which no type is made from"),
        )),
        None => Ok(()),
    }
}

/// Fails on each media type of `content`, at `at`, that is no object, or holds a key that is none
/// of [`MEDIA`].
pub fn media_types(content: &Map<String, Value>, at: &str) -> Result<(), Unread> {
    for (kind, media) in content {
        known(media, &MEDIA, &format!("{at}/{}", kind.replace('/', "~1")))?;
    }
    Ok(())
}

/// Reads the `headers` of the answer at `at`, an object of headers, each of no key but `schema`
/// and `description`, and gives whether it documents the header [`ETAG`], which is a text: a
/// header of a `schema` that [`model::shape`] reads as a text.
///
/// # Errors
///
/// Fails where its `headers` is no object, on a header that is no object or holds a key but
/// `schema` and `description`, and on an `ETag` that is no header of a text.
fn headers(answer: &Value, at: &str) -> Result<bool, Unread> {
    let Some(headers) = answer.get("headers") else {
        return Ok(false);
    };
    let headers_at = format!("{at}/headers");
    let mut etag = false;
    for (name, header) in model::object(Some(headers), &headers_at)? {
        let header_at = format!("{headers_at}/{name}");
        if !name.eq_ignore_ascii_case(ETAG) {
            known(header, &["schema", "description"], &header_at)?;
            continue;
        }
        let is_text = known(header, &["schema", "description"], &header_at).is_ok()
            && header
                .get("schema")
                .is_some_and(|schema| matches!(model::shape(schema, &header_at), Ok(Shape::Text)));
        if !is_text {
            return Err(Unread::at(&header_at, "is no header of a text"));
        }
        etag = true;
    }
    Ok(etag)
}

/// The media types of the body of the answer at `at`, which is no problem, and where its one
/// media type is [`JSON`], the shape of its schema.
///
/// # Errors
///
/// Fails where its `content` is no object, or names no media type, where [`media_types`] fails on
/// it, and where [`model::shape`] fails on the schema of [`JSON`].
fn media(answer: &Value, at: &str) -> Result<(Vec<String>, Option<Shape>), Unread> {
    let Some(content) = answer.get("content") else {
        return Ok((Vec::new(), None));
    };
    let content_at = format!("{at}/content");
    let content = model::object(Some(content), &content_at)?;
    if content.is_empty() {
        return Err(Unread::at(at, "has a `content` of no media type"));
    }
    media_types(content, &content_at)?;
    let mut json = None;
    if let Some(schema) = content.get(JSON) {
        let schema_at = format!("{at}/content/application~1json/schema");
        json = Some(model::shape(
            schema.get("schema").unwrap_or(&Value::Null),
            &schema_at,
        )?);
    }
    Ok((
        content.keys().cloned().collect(),
        json.filter(|_| content.len() == 1),
    ))
}

/// The codes of the problem that the answer at `at` gives: its one media type is
/// `application/problem+json`, whose schema is an `allOf` of a reference to `Problem` and an
/// object whose one field is `code`, a text of an `enum` ([`is_code`]), and of no other key but
/// a `description`.
///
/// # Errors
///
/// Fails on a problem of another form, and where [`media_types`] fails on its `content`.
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
    media_types(content, &format!("{at}/content"))?;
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
    let is_schema = known(schema, &["allOf", "description"], at).is_ok();
    let codes = match members.as_slice() {
        [first, second] if is_schema && *first == problem && is_code(second) => {
            second.pointer("/properties/code/enum")
        }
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

/// Whether `member`, the second member of a problem's `allOf`, is an object of one field, `code`,
/// a text of an `enum`, each of no other key but a `description`.
fn is_code(member: &Value) -> bool {
    let words = |value: &Value, keys: &[&str]| known(value, keys, "").is_ok();
    let code = member.pointer("/properties/code");
    words(member, &["type", "properties", "description"])
        && member.get("type") == Some(&Value::from("object"))
        && member
            .get("properties")
            .and_then(Value::as_object)
            .is_some_and(|fields| fields.len() == 1)
        && code.is_some_and(|code| {
            words(code, &["type", "enum", "description"])
                && code.get("type") == Some(&Value::from("string"))
        })
}
