//! The address and the method of a request that the sender sends (SHELL-020, SEC-17).

use std::net::IpAddr;

use serde_json::Value;
use tauri::Url;
use url::form_urlencoded;

use super::unanswered::Unanswered;
use crate::contract::operations::{Method, Operation};
use crate::shell::failure::FailureKind;

/// The address of the request of `operation` whose parts are `parts`: `address`, the path of
/// `operation` with each parameter of the path in its place, each written by `url`'s writer of a
/// part of a path, and after the query that `address` holds, where it holds one, the pairs of
/// [`query`] (SEC-17).
///
/// # Errors
///
/// Fails, with the kind [`Unanswered::Address`], where `address` can hold no path, as one of
/// `data:` can't.
pub fn url(address: &Url, operation: &Operation, parts: &Value) -> Result<Url, FailureKind> {
    let mut url = address.clone();
    let mut segments = url
        .path_segments_mut()
        .map_err(|()| FailureKind::of(&Unanswered::Address))?;
    segments.pop_if_empty();
    for segment in operation.path.trim_start_matches('/').split('/') {
        match segment.strip_prefix('{').and_then(|s| s.strip_suffix('}')) {
            Some(name) => segments.push(&text(&parts["path"][name])),
            None => segments.push(segment),
        };
    }
    drop(segments);
    if let Some(pairs) = query(parts) {
        let query = match url.query() {
            Some(held) if !held.is_empty() => format!("{held}&{pairs}"),
            _ => pairs,
        };
        url.set_query(Some(&query));
    }
    Ok(url)
}

/// The pairs of the parameters of `parts`' query that have a value, apart by `&`: each the
/// parameter's name, `=`, and its value's text, each written by the writer of
/// `application/x-www-form-urlencoded`, which writes a comma as `%2C`, and for a list the text of
/// each of its values, each so written, apart by commas, as a query's parameter of the `style`
/// `form` without `explode` takes them. `None` where no parameter has a value.
fn query(parts: &Value) -> Option<String> {
    let written = |text: &str| form_urlencoded::byte_serialize(text.as_bytes()).collect::<String>();
    let pairs: Vec<String> = parts
        .get("query")
        .and_then(Value::as_object)?
        .iter()
        .filter(|(_, value)| !value.is_null())
        .map(|(name, value)| {
            let value = match value {
                Value::Array(values) => values
                    .iter()
                    .map(|value| written(&text(value)))
                    .collect::<Vec<_>>()
                    .join(","),
                other => written(&text(other)),
            };
            format!("{}={value}", written(name))
        })
        .collect();
    (!pairs.is_empty()).then(|| pairs.join("&"))
}

/// `value`, the value of a parameter or of one of a list's values, as its text: a text as it is,
/// and any other value as JSON writes it, as a number.
fn text(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        other => other.to_string(),
    }
}

/// The method of HTTP of `method`.
pub const fn method(method: Method) -> reqwest::Method {
    match method {
        Method::Get => reqwest::Method::GET,
        Method::Post => reqwest::Method::POST,
        Method::Put => reqwest::Method::PUT,
        Method::Patch => reqwest::Method::PATCH,
        Method::Delete => reqwest::Method::DELETE,
    }
}

/// Whether `address` names a loopback address: `localhost`, or an address of IP that the system
/// keeps on the device.
pub fn is_loopback(address: &Url) -> bool {
    let host = address.host_str().unwrap_or_default();
    let ip = host.trim_start_matches('[').trim_end_matches(']');
    host == "localhost" || ip.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback())
}
