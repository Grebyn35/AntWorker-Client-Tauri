//! A request that the stand-in API takes, and the checks of a request and of a reply against the
//! copy of the contract (TEST-04).

use std::io::{BufRead, BufReader, Read};
use std::net::TcpStream;

use serde_json::Value;

use super::Reply;
use super::copy::{self, conforms, decoded, followed};

/// A request that the stand-in took: its method, its path, the pairs of its query, its headers,
/// each by its name in small letters, and its body.
#[derive(Debug, Clone)]
pub struct Received {
    /// Its method, as `GET`.
    pub method: String,
    /// Its path, as it was sent, without its query.
    pub path: String,
    /// The name and the value of each pair of its query, in the order in which they came.
    pub query: Vec<(String, String)>,
    /// The name and the value of each pair of its query as they were sent, before they are
    /// decoded.
    pub sent_query: Vec<(String, String)>,
    /// The name, in small letters, and the value of each of its headers.
    pub headers: Vec<(String, String)>,
    /// Its body.
    pub body: Vec<u8>,
}

impl Received {
    /// The value of the header `name`, where the request has one.
    #[must_use]
    pub fn header(&self, name: &str) -> Option<&str> {
        let name = name.to_ascii_lowercase();
        self.headers
            .iter()
            .find(|(known, _)| *known == name)
            .map(|(_, value)| value.as_str())
    }

    /// The values of the list `name` of its query, as the `style` `form` without `explode` writes
    /// them: the value of its pair as it was sent, split at each comma, each part decoded. `None`
    /// where the query has no pair of that name.
    ///
    /// # Panics
    ///
    /// Panics where a part can't be decoded.
    #[must_use]
    pub fn list(&self, name: &str) -> Option<Vec<String>> {
        let (_, sent) = self.sent_query.iter().find(|(known, _)| known == name)?;
        Some(
            sent.split(',')
                .map(|part| decoded(part, true).expect("a part of the list is decoded"))
                .collect(),
        )
    }

    /// The body, as JSON.
    ///
    /// # Panics
    ///
    /// Panics where the body is no JSON.
    #[must_use]
    pub fn json(&self) -> Value {
        serde_json::from_slice(&self.body).expect("the request's body is JSON")
    }
}

/// Reads a request of HTTP/1.1 from `stream`, its head alone where `head_alone` says so of what the head
/// holds: `None` where the stream ends or fails before the line
/// feed of the empty line that ends its headers, or before the last byte of the body that its
/// `Content-Length` gives, where a line of its head is no UTF-8, where its first line holds no
/// method and target, where a header holds no `:`, where a name or a value of its query holds a
/// `%` without two digits of hexadecimal after it, or is no UTF-8 once decoded, and where its
/// `Content-Length` is no number.
pub fn read(
    stream: &mut TcpStream,
    head_alone: impl FnOnce(&Received) -> bool,
) -> Option<Received> {
    let mut reader = BufReader::new(stream);
    let mut line = String::new();
    reader.read_line(&mut line).ok()?;
    let mut parts = line.split_whitespace();
    let method = parts.next()?.to_owned();
    let target = parts.next()?;
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    let sent_query: Vec<(String, String)> = query
        .split('&')
        .filter(|pair| !pair.is_empty())
        .map(|pair| {
            let (name, value) = pair.split_once('=').unwrap_or((pair, ""));
            (name.to_owned(), value.to_owned())
        })
        .collect();
    let query = sent_query
        .iter()
        .map(|(name, value)| Some((decoded(name, true)?, decoded(value, true)?)))
        .collect::<Option<Vec<_>>>()?;
    let mut headers = Vec::new();
    loop {
        let mut header = String::new();
        reader.read_line(&mut header).ok()?;
        // The stream's end gives an empty line, and a line that it cuts off has no line feed.
        let header = header.strip_suffix('\n')?.trim_end();
        if header.is_empty() {
            break;
        }
        let (name, value) = header.split_once(':')?;
        headers.push((name.trim().to_ascii_lowercase(), value.trim().to_owned()));
    }
    let length = headers
        .iter()
        .find(|(name, _)| name == "content-length")
        .map_or(Some(0), |(_, value)| value.parse::<usize>().ok())?;
    let mut received = Received {
        method,
        path: path.to_owned(),
        query,
        sent_query,
        headers,
        body: Vec::new(),
    };
    if !head_alone(&received) {
        received.body.resize(length, 0);
        reader.read_exact(&mut received.body).ok()?;
    }
    Some(received)
}

/// The name of the operation of the copy that `received` sends.
///
/// # Errors
///
/// Fails, with why, where `received` is none that the copy takes: no operation of the copy, a
/// parameter of the path, a pair of the query, or a body that the operation's schemas don't
/// describe, a query's name that it has no parameter of, a header that it lacks or doesn't take
/// as [`headers`] says, a body where it takes none, and none or one of another media type where
/// it takes one.
pub fn check(received: &Received) -> Result<String, String> {
    let path = &received.path;
    let (operation, path_values) = copy::operation(&received.method, path)
        .ok_or_else(|| format!("{} {path} is no operation of the copy", received.method))?;
    let name = &operation.name;
    let parameters: Vec<&Value> = operation
        .value
        .get("parameters")
        .and_then(Value::as_array)
        .map(|listed| listed.iter().map(followed).collect())
        .unwrap_or_default();
    let parameter = |place: &str, wanted: &str| {
        parameters.iter().copied().find(|p| {
            p.get("in").and_then(Value::as_str) == Some(place)
                && p.get("name").and_then(Value::as_str) == Some(wanted)
        })
    };
    for (key, value) in &path_values {
        let schema = parameter("path", key).and_then(|p| p.get("schema"));
        let schema = schema.ok_or_else(|| format!("{name}: no parameter `{key}` of the path"))?;
        conforms(schema, value, &format!("{name} path {key}"))?;
    }
    for ((key, value), (_, sent)) in received.query.iter().zip(&received.sent_query) {
        let schema = parameter("query", key).and_then(|p| p.get("schema"));
        let schema = schema.ok_or_else(|| format!("{name}: no parameter `{key}` of the query"))?;
        let value = query_value(schema, value, sent)
            .ok_or_else(|| format!("{name}: a part of the list `{key}` that can't be decoded"))?;
        conforms(schema, &value, &format!("{name} query {key}"))?;
    }
    headers(name, &parameters, received)?;
    body(name, operation.value, received)?;
    Ok(name.clone())
}

/// Checks the headers of `received`, a request of the operation `name`, whose parameters the copy
/// gives as `parameters`: each header of the request that an operation of the copy takes as a
/// parameter ([`copy::header_parameters`]) is one that this operation takes, and its value is what
/// the parameter's schema describes, and each header that the operation requires is there. A
/// header's name is read in either case.
///
/// # Errors
///
/// Fails, with why, on the first header that breaks one of those.
fn headers(name: &str, parameters: &[&Value], received: &Received) -> Result<(), String> {
    let of = |header: &str| {
        parameters.iter().copied().find(|parameter| {
            parameter.get("in").and_then(Value::as_str) == Some("header")
                && parameter
                    .get("name")
                    .and_then(Value::as_str)
                    .is_some_and(|named| named.eq_ignore_ascii_case(header))
        })
    };
    for (header, value) in &received.headers {
        if !copy::header_parameters().contains(header) {
            continue;
        }
        let schema = of(header)
            .and_then(|parameter| parameter.get("schema"))
            .ok_or_else(|| format!("{name}: a header `{header}`, which it doesn't take"))?;
        conforms(
            schema,
            &Value::from(value.as_str()),
            &format!("{name} header {header}"),
        )?;
    }
    for parameter in parameters {
        let required = parameter.get("required").and_then(Value::as_bool) == Some(true);
        if let Some(header) = parameter
            .get("name")
            .and_then(Value::as_str)
            .filter(|_| required && parameter.get("in").and_then(Value::as_str) == Some("header"))
            && received.header(header).is_none()
        {
            return Err(format!(
                "{name}: lacks the header `{header}`, which the copy requires"
            ));
        }
    }
    Ok(())
}

/// Checks the body of `received`, a request of the operation `name`, which the copy says
/// `operation` of: JSON that the schema of its media type describes, or any bytes where that is of
/// the `format` `binary`, as a file's.
fn body(name: &str, operation: &Value, received: &Received) -> Result<(), String> {
    let Some(content) = operation
        .pointer("/requestBody/content")
        .and_then(Value::as_object)
    else {
        return if received.body.is_empty() {
            Ok(())
        } else {
            Err(format!("{name}: a body, where the operation takes none"))
        };
    };
    let media = received.header("content-type").unwrap_or_default();
    let schema = content
        .get(media)
        .and_then(|media| media.get("schema"))
        .ok_or_else(|| format!("{name}: a body of `{media}`, of no media type that it takes"))?;
    if is_binary(schema) {
        return Ok(());
    }
    let value: Value = serde_json::from_slice(&received.body)
        .map_err(|error| format!("{name}: a body that is no JSON: {error}"))?;
    conforms(schema, &value, &format!("{name} body"))
}

/// Whether `schema` describes bytes, by its `format` `binary`, which any bytes are.
fn is_binary(schema: &Value) -> bool {
    followed_schema(schema)
        .get("format")
        .and_then(Value::as_str)
        == Some("binary")
}

/// `text`, the decoded value of a query's parameter whose schema is `schema`, which the request
/// sent as `sent`, as the JSON that the schema describes: for an array, the parts of `sent`
/// between its commas, each decoded, as the `style` `form` without `explode` writes a list, a
/// number for an integer, and a text otherwise. `None` where a part of a list can't be decoded.
fn query_value(schema: &Value, text: &str, sent: &str) -> Option<Value> {
    let schema = followed_schema(schema);
    Some(match schema.get("type").and_then(Value::as_str) {
        Some("array") => Value::Array(
            sent.split(',')
                .map(|part| decoded(part, true).map(Value::from))
                .collect::<Option<_>>()?,
        ),
        Some("integer") => text
            .parse::<i64>()
            .map_or_else(|_| Value::from(text), Value::from),
        _ => Value::from(text),
    })
}

/// `schema`, or the schema that its `$ref` refers to.
fn followed_schema(schema: &Value) -> &Value {
    match schema
        .get("$ref")
        .and_then(Value::as_str)
        .and_then(copy::resolved)
    {
        Some(target) => target,
        None => schema,
    }
}

/// Checks `reply`, which a test sets for `operation`, against the copy: its status is one that
/// the copy documents for the operation, and its body is of a media type that the copy documents
/// for that status, and is what that media type's schema describes, or none where the copy
/// documents none. The body of a reply of [`Reply::events`] is the stream's frames, each of which
/// is checked as the test sends it, and a body whose schema is of the `format` `binary`, as one of
/// [`Reply::bytes`] is, is any bytes. A reply of [`Reply::undocumented`], [`Reply::silent`] or
/// [`Reply::closed`], and one that [`Reply::stalled_in_body`] or [`Reply::closed_in_body`] gives,
/// isn't checked.
///
/// # Panics
///
/// Panics where `reply` is none that the copy documents for `operation`.
pub fn check_reply(operation: &str, reply: &Reply) {
    if !reply.checked() {
        return;
    }
    let (method, path) = operation
        .split_once(' ')
        .expect("an operation is a method and a path");
    let documented = copy::copy()
        .get("paths")
        .and_then(|paths| paths.get(path))
        .and_then(|item| item.get(method.to_ascii_lowercase()))
        .and_then(|value| value.pointer(&format!("/responses/{}", reply.status)))
        .map(followed);
    let Some(documented) = documented else {
        panic!(
            "the copy documents no answer {} of {operation}",
            reply.status
        );
    };
    let content = documented.get("content").and_then(Value::as_object);
    let media = reply.media();
    match (content, media) {
        (None, None) if reply.body.is_empty() => {}
        // The stream's frames are checked as the test sends them ([`super::Events::frame`]).
        (Some(content), Some(media)) if reply.events.is_some() => assert!(
            content.contains_key(media),
            "the copy documents no stream of `{media}` for {operation}"
        ),
        (Some(content), Some(media)) => {
            let schema = content
                .get(media)
                .and_then(|media| media.get("schema"))
                .unwrap_or_else(|| {
                    panic!("the copy documents no body of `{media}` for {operation}")
                });
            if is_binary(schema) {
                return;
            }
            let value: Value = serde_json::from_slice(&reply.body).expect("a reply's body is JSON");
            if let Err(why) = conforms(schema, &value, &format!("{operation} {}", reply.status)) {
                panic!("the copy documents no such answer: {why}");
            }
        }
        _ => panic!(
            "the copy documents no such body of the answer {} of {operation}",
            reply.status
        ),
    }
}

impl Reply {
    /// Whether the stand-in checks the reply against the copy when a test sets it.
    fn checked(&self) -> bool {
        self.checked && !self.silent && !self.closed && self.cut.is_none()
    }

    /// The media type of the reply's body, where it has one.
    fn media(&self) -> Option<&str> {
        self.headers
            .iter()
            .find(|(name, _)| name == "Content-Type")
            .map(|(_, value)| value.as_str())
    }
}
