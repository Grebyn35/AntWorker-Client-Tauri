//! What the shell's types write of a field that the shell alone holds (SEC-01, SEC-02).

use super::{ABSENT, ABSENT_NOT_NULL, PRESENT};
use crate::types::Unread;
use crate::types::held::Held;
use crate::types::model::{Field, Shape};

/// The attribute of a field of a request's body that the shell alone holds: what the window gives
/// for it is read as `None`, which a type that refuses a field that it doesn't name would refuse
/// otherwise, as serde does a field that it skips.
const PASSED_OVER: &str = "#[serde(default, deserialize_with = \"super::passed_over\")]";

/// The attributes of `field`, whose shape is `nullable`, each on a line of its own. A field that
/// the window's types hold reads and writes as its object requires it, and as it may be `null`.
/// A secret in an answer is read so, and never written: the shell gives the window no secret
/// (SEC-02). A secret, or a field of the device, in the body of a request is read as `None`
/// through `passed_over`, whatever the window gives for it, so the window can't give it, and a
/// secret there is written through `expose`.
///
/// # Errors
///
/// Fails on a field of a request that the shell alone holds and that the request requires.
pub fn attributes(
    field: &Field,
    nullable: bool,
    held: Held,
    request: bool,
    at: &str,
) -> Result<String, Unread> {
    let line = |attribute: &str| format!("    {attribute}\n");
    let read = match (field.required, nullable) {
        (true, false) => String::new(),
        (true, true) => line(PRESENT),
        (false, true) => line(ABSENT),
        (false, false) => line(ABSENT_NOT_NULL),
    };
    match (held, request) {
        (Held::Window, _) => Ok(read),
        (Held::Secret | Held::Device, true) if field.required => Err(Unread::at(
            at,
            format!(
                "requires `{}`, which the shell alone holds, in a request's body",
                field.name
            ),
        )),
        (Held::Secret, true) => Ok(line(PASSED_OVER)
            + &line("#[serde(serialize_with = \"super::expose\")]")
            + &line("#[serde(skip_serializing_if = \"Option::is_none\")]")),
        (Held::Device, true) => {
            Ok(line(PASSED_OVER) + &line("#[serde(skip_serializing_if = \"Option::is_none\")]"))
        }
        (Held::Secret | Held::Device, false) => {
            let read = read
                .replace(", skip_serializing_if = \"Option::is_none\"", "")
                .replace(
                    "    #[serde(skip_serializing_if = \"Option::is_none\")]\n",
                    "",
                );
            Ok(read + &line("#[serde(skip_serializing)]"))
        }
    }
}

/// The type of Rust of a secret whose shape is `shape`: a text, or a list of texts.
///
/// # Errors
///
/// Fails on a secret of any other shape.
pub fn secret_kind(shape: &Shape, at: &str) -> Result<String, Unread> {
    match shape {
        Shape::Text => Ok("Secret".to_owned()),
        Shape::Array(items) if matches!(**items, Shape::Text) => Ok("Vec<Secret>".to_owned()),
        _ => Err(Unread::at(
            at,
            "holds a secret that is no text or list of texts",
        )),
    }
}
