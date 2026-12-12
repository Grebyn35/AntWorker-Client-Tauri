//! The tag of a member of a union of the copy, which the union reads, and which the shell's type
//! of the member leaves out.

use crate::types::model::{Schema, Shape};
use crate::types::{Model, Unread};

/// The field that tells the members of a union apart, where `name` is a member of one.
///
/// # Errors
///
/// Fails where `name` is a member of a union and another schema, an operation or a frame names
/// it, which would read it without its tag, and where it is a member of two unions of other
/// tags, of which its type would leave out both.
pub fn tag_of<'a>(model: &'a Model, name: &str, at: &str) -> Result<Option<&'a str>, Unread> {
    let mut tags = model
        .schemas
        .iter()
        .filter_map(|named| match &named.schema {
            Schema::Union { tag, members } if members.iter().any(|member| member == name) => {
                Some(tag.as_str())
            }
            _ => None,
        });
    let tag = tags.next();
    if let (Some(first), Some(other)) = (tag, tags.find(|other| Some(*other) != tag)) {
        return Err(Unread::at(
            at,
            format!("is a member of unions of two tags, `{first}` and `{other}`"),
        ));
    }
    let in_schemas = model.schemas.iter().any(|named| match &named.schema {
        Schema::Object(fields) => fields.iter().any(|field| names(&field.shape, name)),
        Schema::Scalar(shape) => names(shape, name),
        Schema::Enum(_) | Schema::Union { .. } => false,
    });
    let in_operations = model.operations.iter().any(|operation| {
        let body = operation.body.as_ref().and_then(|body| body.json.as_ref());
        operation.parameters.iter().any(|p| names(&p.shape, name))
            || body.is_some_and(|(_, shape)| names(shape, name))
            || operation
                .successes
                .iter()
                .any(|s| s.json.as_ref().is_some_and(|shape| names(shape, name)))
    });
    let in_frames = model.frames.iter().any(|frame| frame.payload == name);
    if tag.is_some() && (in_schemas || in_operations || in_frames) {
        return Err(Unread::at(
            at,
            "is a member of a union, and another schema, an operation or a frame names it",
        ));
    }
    Ok(tag)
}

/// Whether `shape` names the schema `name`, at any depth.
fn names(shape: &Shape, name: &str) -> bool {
    match shape {
        Shape::Schema(named) | Shape::List(named) => named == name,
        Shape::Array(inner) | Shape::Map(inner) | Shape::Nullable(inner) => names(inner, name),
        Shape::Object(fields) => fields.iter().any(|field| names(&field.shape, name)),
        Shape::Text
        | Shape::Uuid
        | Shape::Time
        | Shape::Integer(_)
        | Shape::Boolean
        | Shape::Enum(_)
        | Shape::Any => false,
    }
}
