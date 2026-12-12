//! The references of the copy to its schemas: each names a schema of `components.schemas`, and
//! none names a frame or `Frame` but where the copy lists the frames, in `Frame`'s `oneOf` and
//! in the `x-itemSchema` of a stream's media type (ARCH-04).

use serde_json::Value;

use super::Unread;
use super::model::SCHEMAS;

/// Fails on each `$ref` of the copy `contract` to a schema, `#/components/schemas/<name>`, that
/// names no schema of `components.schemas`, or names a frame, a schema of an `x-event`, or
/// `Frame`, but in `Frame`'s `oneOf` and in an `x-itemSchema`. The task reads no other `$ref` to
/// a schema, and fails where it reads one that it doesn't take, as each reader says.
pub fn check(contract: &Value) -> Result<(), Unread> {
    walk(contract, contract, "")
}

/// Checks each `$ref` in `value`, at `at`, as [`check`] says.
fn walk(contract: &Value, value: &Value, at: &str) -> Result<(), Unread> {
    match value {
        Value::Object(map) => {
            let target = map.get("$ref").and_then(Value::as_str);
            if let Some(name) = target.and_then(|target| target.strip_prefix(SCHEMAS)) {
                let schema = contract
                    .pointer("/components/schemas")
                    .and_then(|schemas| schemas.get(name));
                let is_frame =
                    name == "Frame" || schema.is_some_and(|schema| schema.get("x-event").is_some());
                let lists_frames = at.starts_with("/components/schemas/Frame/oneOf/")
                    || at.ends_with("/x-itemSchema");
                if schema.is_none() || (is_frame && !lists_frames) {
                    return Err(Unread::at(
                        at,
                        "refers to no schema of `components.schemas`, or to a frame",
                    ));
                }
            }
            for (key, inner) in map {
                let key = key.replace('~', "~0").replace('/', "~1");
                walk(contract, inner, &format!("{at}/{key}"))?;
            }
        }
        Value::Array(values) => {
            for (index, inner) in values.iter().enumerate() {
                walk(contract, inner, &format!("{at}/{index}"))?;
            }
        }
        _ => {}
    }
    Ok(())
}
