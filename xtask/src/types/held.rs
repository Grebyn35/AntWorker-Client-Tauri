//! The fields that the shell alone holds (SEC-01, SEC-02): which side of a request each schema is
//! on, and what each field of it is to the window.

use std::collections::BTreeSet;

use super::model::{Named, Schema, Shape};
use super::{Model, Unread};

/// The fields that hold a secret, the session's tokens and the device tokens, by their names.
/// Their type in the shell is `Secret`, which of the shell's types only that of a request's body
/// writes, and the window's types lack them.
pub const SECRETS: [&str; 4] = [
    "access_token",
    "refresh_token",
    "device_token",
    "device_tokens",
];

/// The end of the name of a field that says when a token expires, and holds none.
const EXPIRES: &str = "_expires_at";

/// Whether the field `name` of an answer or a frame is named as a token that [`SECRETS`] lacks: its
/// name holds `token`, and doesn't end with [`EXPIRES`]. The window's types would hold it (SEC-02).
fn is_unlisted_token(name: &str) -> bool {
    name.contains("token") && !name.ends_with(EXPIRES) && !SECRETS.contains(&name)
}

/// The fields of a request's body that the sender adds, by their names: the installation's ID and
/// the device's name. The window's request lacks them.
pub const DEVICE: [&str; 2] = ["device_id", "device_name"];

/// What a field is to the window.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Held {
    /// A field that the window's types hold.
    Window,
    /// A field of [`SECRETS`].
    Secret,
    /// A field of [`DEVICE`] in a request's body.
    Device,
}

/// The schemas that the body of a request reaches, and those that a success's body or a frame
/// reaches, each by its name, at any depth.
pub struct Sides {
    requests: BTreeSet<String>,
    answers: BTreeSet<String>,
}

impl Sides {
    /// The sides of the schemas of `model`.
    ///
    /// # Errors
    ///
    /// Fails on a schema that both a request's body and an answer reach, and that holds a field
    /// of [`SECRETS`] or [`DEVICE`], which would be the window's on one side and not on the
    /// other, that is closed ([`super::model::Named::closed`]), whose type refuses a field more
    /// in a request and passes over one in an answer (ARCH-07), or that names no field and takes
    /// any ([`takes_any`]), whose type holds each field in a request ([`Sides::holds_any`]) and
    /// none in an answer. Fails, too, on a schema that an answer reaches and that names a token
    /// that [`SECRETS`] lacks ([`is_unlisted_token`]).
    pub fn of(model: &Model) -> Result<Self, Unread> {
        let mut requests = BTreeSet::new();
        let mut answers = BTreeSet::new();
        for operation in &model.operations {
            if let Some((_, shape)) = operation.body.as_ref().and_then(|body| body.json.as_ref()) {
                reach(model, shape, &mut requests);
            }
            for shape in operation.successes.iter().filter_map(|s| s.json.as_ref()) {
                reach(model, shape, &mut answers);
            }
        }
        for frame in &model.frames {
            reach(model, &Shape::Schema(frame.payload.clone()), &mut answers);
        }
        for named in &model.schemas {
            if !answers.contains(&named.name) {
                continue;
            }
            if let Schema::Object(fields) = &named.schema
                && let Some(field) = fields.iter().find(|field| is_unlisted_token(&field.name))
            {
                return Err(Unread::at(
                    &format!("/components/schemas/{}", named.name),
                    format!(
                        "holds `{}`, named as a token, which the window would get: the shell alone holds the fields of `SECRETS` in `xtask/src/types/held.rs` (SEC-02)",
                        field.name
                    ),
                ));
            }
            if !requests.contains(&named.name) {
                continue;
            }
            let held = matches!(&named.schema, Schema::Object(fields) if fields.iter().any(|field| {
                SECRETS.contains(&field.name.as_str()) || DEVICE.contains(&field.name.as_str())
            }));
            let why = if held {
                "holds a field that the shell alone holds"
            } else if named.closed {
                "takes no field that it doesn't name, which one type can't hold for both"
            } else if takes_any(named) {
                "names no field and takes any, which one type can't hold for both"
            } else {
                continue;
            };
            return Err(Unread::at(
                &format!("/components/schemas/{}", named.name),
                format!("is a request's body and an answer's, and {why}"),
            ));
        }
        Ok(Self { requests, answers })
    }

    /// What the field `field` of the schema `schema` is to the window.
    pub fn held(&self, schema: &str, field: &str) -> Held {
        if SECRETS.contains(&field) {
            Held::Secret
        } else if DEVICE.contains(&field) && self.is_request(schema) {
            Held::Device
        } else {
            Held::Window
        }
    }

    /// Whether the body of a request reaches the schema `schema`, and no answer does.
    pub fn is_request(&self, schema: &str) -> bool {
        self.requests.contains(schema) && !self.answers.contains(schema)
    }

    /// Whether the type of `named` holds each field that the window gives, as JSON: a schema
    /// that names no field and takes any ([`takes_any`]), which the body of a request reaches
    /// and no answer does (SHELL-020). The type of such a schema that an answer reaches holds no
    /// field (ARCH-07).
    pub fn holds_any(&self, named: &Named) -> bool {
        takes_any(named) && self.is_request(&named.name)
    }
}

/// Whether `named` is an object that names no field and takes any, as `{"type": "object"}` is:
/// one of no `properties` that isn't closed ([`super::model::Named::closed`]).
fn takes_any(named: &Named) -> bool {
    matches!(&named.schema, Schema::Object(fields) if fields.is_empty()) && !named.closed
}

/// Adds to `reached` each schema of `model` that `shape` names, at any depth.
fn reach(model: &Model, shape: &Shape, reached: &mut BTreeSet<String>) {
    match shape {
        Shape::Schema(name) | Shape::List(name) => {
            if reached.insert(name.clone())
                && let Some(named) = model.schemas.iter().find(|named| named.name == *name)
            {
                match &named.schema {
                    Schema::Object(fields) => {
                        for field in fields {
                            reach(model, &field.shape, reached);
                        }
                    }
                    Schema::Union { members, .. } => {
                        for member in members {
                            reach(model, &Shape::Schema(member.clone()), reached);
                        }
                    }
                    Schema::Scalar(inner) => reach(model, inner, reached),
                    Schema::Enum(_) => {}
                }
            }
        }
        Shape::Array(inner) | Shape::Map(inner) | Shape::Nullable(inner) => {
            reach(model, inner, reached);
        }
        Shape::Object(fields) => {
            for field in fields {
                reach(model, &field.shape, reached);
            }
        }
        Shape::Text
        | Shape::Uuid
        | Shape::Time
        | Shape::Integer(_)
        | Shape::Boolean
        | Shape::Enum(_)
        | Shape::Any => {}
    }
}
