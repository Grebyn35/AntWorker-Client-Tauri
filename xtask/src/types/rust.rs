//! What `just contract` makes of the copy of the contract for the shell, into [`DIR`] (ARCH-04).

mod held;
mod names;
mod objects;
mod paths;
pub mod requests;
mod tags;
mod texts;

use super::held::{Held, Sides};
use super::model::{Field, Integer, Named, Schema, Shape};
use super::{Model, Unread, pascal};

/// The directory of the shell's types.
pub const DIR: &str = "src-tauri/src/contract/";

/// What every type and every field of a schema derives.
pub const DERIVE: &str = "#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]";

/// What a type that holds a [`Held::Secret`] derives: no `PartialEq`, since the shell compares no
/// secret, but in the time that SEC-13 asks.
const DERIVE_SECRET: &str = "#[derive(Debug, Clone, Serialize, Deserialize)]";

/// What an enum of texts, and a type of one text, number or flag, derives.
const DERIVE_PLAIN: &str = "#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]";

/// The attribute of a field that its object requires, and that may be `null`: serde would take
/// an `Option` that is absent as `None`, which `required` refuses.
pub const PRESENT: &str = "#[serde(deserialize_with = \"Option::deserialize\")]";

/// The attribute of a field that its object doesn't require, and that may be `null`: absent or
/// `null`, it is `None`, and `None` is written as no field.
pub const ABSENT: &str = "#[serde(default, skip_serializing_if = \"Option::is_none\")]";

/// The attributes of a field that its object doesn't require, and that may not be `null`: absent,
/// it is `None`, which is written as no field, and `null` is no value of it, which serde would
/// take as `None` without `some`.
pub const ABSENT_NOT_NULL: &str = "#[serde(default, deserialize_with = \"super::some\")]\n    #[serde(skip_serializing_if = \"Option::is_none\")]";

/// The files of [`DIR`], each with its text.
///
/// # Errors
///
/// Fails where [`Sides::of`] fails, and on a schema or an operation that no type of Rust is made
/// from here: a name that two types of `schemas.rs` would take, a member of a union that another
/// schema, an operation or a frame names, or of two unions of other tags ([`tags::tag_of`]), a
/// member of a union that gives its tag no one value, a value of an enum that names no variant, two values of one enum that name one variant,
/// a schema of one value of an inline enum or object, a field that the shell alone holds and that
/// a request's body requires, a secret that is no text or list of texts, a field that no field of
/// Rust can be named ([`names::field`]), a request's body whose type holds an inline enum or
/// object, and an answer whose schema is no schema of the copy and no page of one.
pub fn files(model: &Model) -> Result<Vec<(String, String)>, Unread> {
    let sides = Sides::of(model)?;
    Ok(vec![
        (format!("{DIR}mod.rs"), texts::MOD.to_owned()),
        (format!("{DIR}objects.rs"), objects::OBJECTS.to_owned()),
        (format!("{DIR}schemas.rs"), schemas(model, &sides)?),
        (format!("{DIR}frames.rs"), paths::frames(&model.frames)),
        (
            format!("{DIR}operations.rs"),
            paths::operations(&model.operations),
        ),
        (
            format!("{DIR}requests.rs"),
            requests::file(&model.operations, &sides)?,
        ),
    ])
}

/// The types of `mod.rs` that a file of the types imports where it names them.
pub const SUPPORT: [&str; 7] = [
    "Fields",
    "Json",
    "NonNegative32",
    "NonNegative64",
    "Secret",
    "Time",
    "Uuid",
];

/// The start of `schemas.rs`, after its imports.
const LIST: &str = "/// A page of a list: each schema of the copy whose name starts with `List_`, of the schema that
/// the rest of its name names.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct List<T> {
    /// `items`.
    pub items: Vec<T>,
    /// `next_cursor`.
    #[serde(deserialize_with = \"Option::deserialize\")]
    pub next_cursor: Option<String>,
}
";

/// A type that a field's shape needs, which has no schema of its own, named for the object and
/// the field that it stands in.
enum Inline<'a> {
    Enum(String, &'a [String]),
    Object(String, &'a [Field]),
}

/// The text of `schemas.rs`.
fn schemas(model: &Model, sides: &Sides) -> Result<String, Unread> {
    let mut body = String::from(LIST);
    let mut names = vec!["List".to_owned()];
    for named in &model.schemas {
        let at = format!("/components/schemas/{}", named.name);
        let doc = format!("The schema `{}`.", named.name);
        let tag = tags::tag_of(model, &named.name, &at)?;
        let mut inline = Vec::new();
        body.push('\n');
        match &named.schema {
            Schema::Object(_) if sides.holds_any(named) => {
                scalar(
                    &mut body,
                    &named.name,
                    &doc,
                    &Shape::Map(Box::new(Shape::Any)),
                    &at,
                )?;
            }
            Schema::Object(fields) => {
                let item = Item {
                    name: &named.name,
                    owner: &named.name,
                    doc: &doc,
                    at: &at,
                    prefix: "",
                    closed: named.closed && sides.is_request(&named.name),
                };
                object(&mut body, &item, fields, tag, &mut inline, sides)?;
            }
            Schema::Enum(values) => enumeration(&mut body, &named.name, &doc, values, &at)?,
            Schema::Union { tag, members } => union(&mut body, model, named, tag, members, &at)?,
            Schema::Scalar(shape) => scalar(&mut body, &named.name, &doc, shape, &at)?,
        }
        names.push(named.name.clone());
        while let Some(next) = inline.pop() {
            body.push('\n');
            match next {
                Inline::Enum(name, values) => {
                    let doc = format!(
                        "A value of the field of `{}` that the name names.",
                        named.name
                    );
                    enumeration(&mut body, &name, &doc, values, &at)?;
                    names.push(name);
                }
                Inline::Object(name, fields) => {
                    let doc = format!(
                        "An object of the field of `{}` that the name names.",
                        named.name
                    );
                    let item = Item {
                        name: &name,
                        owner: &named.name,
                        doc: &doc,
                        at: &at,
                        prefix: "",
                        closed: false,
                    };
                    object(&mut body, &item, fields, None, &mut inline, sides)?;
                    names.push(name);
                }
            }
        }
    }
    let mut sorted = names.clone();
    sorted.sort_unstable();
    if let Some(twice) = sorted.windows(2).find(|pair| pair[0] == pair[1]) {
        return Err(Unread::at(
            "/components/schemas",
            format!("gives two types the name `{}`", twice[0]),
        ));
    }
    let mut text = String::from(
        "//! The schemas of the copy of the contract, as `just contract` makes them (ARCH-04). Each type
//! and each field names the schema or the field that it is made from, which the copy says the
//! meaning of.

",
    );
    text.push_str(&imports(&body));
    text.push_str(&body);
    Ok(text)
}

/// Whether `body` names the type `name`: holds it with no letter, digit or `_` on either side.
fn names_type(body: &str, name: &str) -> bool {
    let word = |c: char| c.is_ascii_alphanumeric() || c == '_';
    body.match_indices(name)
        .any(|(at, _)| !body[..at].ends_with(word) && !body[at + name.len()..].starts_with(word))
}

/// The imports of a file of the types, whose items are `body`: each that a type of `body` names,
/// of serde's, `time`'s and those of `mod.rs`.
fn imports(body: &str) -> String {
    let mut text = String::from("use serde::{Deserialize, Serialize};\n");
    if body.contains("OffsetDateTime") {
        text.push_str("use time::OffsetDateTime;\n");
    }
    let support: Vec<&str> = SUPPORT
        .into_iter()
        .filter(|name| names_type(body, name))
        .collect();
    match support.as_slice() {
        [] => {}
        [one] => text.push_str(&format!("\nuse super::{one};\n")),
        more => text.push_str(&format!("\nuse super::{{{}}};\n", more.join(", "))),
    }
    text.push('\n');
    text
}

/// A type that is written: its name, the schema whose fields it holds, as [`Sides::held`] reads
/// them, its doc comment, and where the schema that it is made from stands in the copy.
struct Item<'a> {
    name: &'a str,
    owner: &'a str,
    doc: &'a str,
    at: &'a str,
    /// What the name of a schema of the copy, and of `List`, start with in the file, as
    /// `schemas::`, or nothing in the file of the schemas.
    prefix: &'a str,
    /// Whether the type refuses a field that it doesn't name: the type of a closed schema
    /// ([`super::model::Named::closed`]) that the body of a request reaches and no answer does,
    /// and the type of the parameters of a request's path or query.
    closed: bool,
}

/// Writes the struct `item` of `fields`, but the field `tag` that tells the members of a union
/// apart, which the union reads, with serde's `deny_unknown_fields` where `item` is closed. A
/// field that the shell alone holds ([`Sides::held`]) is written as [`held::attributes`] says.
///
/// # Errors
///
/// Fails on a field that it writes whose name no field of Rust can be ([`names::field`]); on one
/// of [`super::held::SECRETS`] of another shape than a text or a list of texts, or one of them or
/// `null` ([`held::secret_kind`]); and on one of [`super::held::SECRETS`] or
/// [`super::held::DEVICE`] that is required, where the body of a request reaches `item`'s `owner`
/// and no answer does ([`held::attributes`]).
fn object<'a>(
    out: &mut String,
    item: &Item<'_>,
    fields: &'a [Field],
    tag: Option<&str>,
    inline: &mut Vec<Inline<'a>>,
    sides: &Sides,
) -> Result<(), Unread> {
    let Item {
        name,
        owner,
        doc,
        at,
        prefix,
        closed,
    } = *item;
    let fields: Vec<&Field> = fields
        .iter()
        .filter(|field| Some(field.name.as_str()) != tag)
        .collect();
    let deny = if closed {
        "#[serde(deny_unknown_fields)]\n"
    } else {
        ""
    };
    if fields.is_empty() {
        out.push_str(&format!(
            "/// {doc}\n{DERIVE}\n{deny}pub struct {name} {{}}\n"
        ));
        return Ok(());
    }
    let mut body = String::new();
    let mut secret = false;
    for field in fields {
        let (nullable, inner) = match &field.shape {
            Shape::Nullable(inner) => (true, &**inner),
            other => (false, other),
        };
        let held = sides.held(owner, &field.name);
        let kind = if held == Held::Secret {
            secret = true;
            held::secret_kind(inner, at)?
        } else {
            let inline_name = format!("{name}{}", pascal(&field.name));
            kind(inner, prefix, &inline_name, inline)
        };
        let ident = names::field(&field.name, at)?;
        let request = sides.is_request(owner);
        let attributes = held::attributes(field, nullable, held, request, at)?;
        let kind = if field.required && !nullable {
            kind
        } else {
            format!("Option<{kind}>")
        };
        body.push_str(&format!(
            "    /// `{}`.\n{attributes}    pub {ident}: {kind},\n",
            field.name
        ));
    }
    let derive = if secret { DERIVE_SECRET } else { DERIVE };
    out.push_str(&format!(
        "/// {doc}\n{derive}\n{deny}pub struct {name} {{\n{body}}}\n"
    ));
    Ok(())
}

/// The type of Rust of `shape`, which names `inline` the inline types that it needs, and starts
/// the name of a schema of the copy, and of `List`, with `prefix`.
fn kind<'a>(
    shape: &'a Shape,
    prefix: &str,
    inline_name: &str,
    inline: &mut Vec<Inline<'a>>,
) -> String {
    match shape {
        Shape::Schema(name) => format!("{prefix}{name}"),
        Shape::List(name) => format!("{prefix}List<{prefix}{name}>"),
        Shape::Text => "String".to_owned(),
        Shape::Uuid => "Uuid".to_owned(),
        Shape::Time => "Time".to_owned(),
        Shape::Integer(integer) => integer_kind(*integer).to_owned(),
        Shape::Boolean => "bool".to_owned(),
        Shape::Enum(values) => {
            inline.push(Inline::Enum(inline_name.to_owned(), values));
            inline_name.to_owned()
        }
        Shape::Array(items) => format!("Vec<{}>", kind(items, prefix, inline_name, inline)),
        Shape::Map(values) => format!("Fields<{}>", kind(values, prefix, inline_name, inline)),
        Shape::Object(fields) => {
            inline.push(Inline::Object(inline_name.to_owned(), fields));
            inline_name.to_owned()
        }
        Shape::Nullable(inner) => format!("Option<{}>", kind(inner, prefix, inline_name, inline)),
        Shape::Any => "Json".to_owned(),
    }
}

/// The type of Rust of an integer.
const fn integer_kind(integer: Integer) -> &'static str {
    match integer {
        Integer::I32 => "i32",
        Integer::U32 => "NonNegative32",
        Integer::I64 => "i64",
        Integer::U64 => "NonNegative64",
    }
}

/// Writes the enum `name` of `values`, each a variant named by [`pascal`].
///
/// # Errors
///
/// Fails where [`variants`] fails on `values`.
fn enumeration(
    out: &mut String,
    name: &str,
    doc: &str,
    values: &[String],
    at: &str,
) -> Result<(), Unread> {
    out.push_str(&format!("/// {doc}\n{DERIVE_PLAIN}\npub enum {name} {{\n"));
    for (variant, value) in variants(values, at)? {
        out.push_str(&format!(
            "    /// `{value}`.\n    #[serde(rename = \"{value}\")]\n    {variant},\n"
        ));
    }
    out.push_str("}\n");
    Ok(())
}

/// Each of `values` with the name of its variant, by [`pascal`].
///
/// # Errors
///
/// Fails where a value gives no name, or two give one.
pub fn variants<'a>(values: &'a [String], at: &str) -> Result<Vec<(String, &'a str)>, Unread> {
    let mut named: Vec<(String, &str)> = Vec::new();
    for value in values {
        let variant = pascal(value);
        if !variant.starts_with(|c: char| c.is_ascii_uppercase()) {
            return Err(Unread::at(
                at,
                format!("has the value `{value}`, which names no variant"),
            ));
        }
        if named.iter().any(|(known, _)| *known == variant) {
            return Err(Unread::at(
                at,
                format!("has two values that name the variant `{variant}`"),
            ));
        }
        named.push((variant, value));
    }
    Ok(named)
}

/// Writes the union `named`, whose `members` the one value of their field `tag` tells apart.
fn union(
    out: &mut String,
    model: &Model,
    named: &Named,
    tag: &str,
    members: &[String],
    at: &str,
) -> Result<(), Unread> {
    let values: Vec<String> = members
        .iter()
        .map(|member| {
            model
                .schemas
                .iter()
                .find(|named| named.name == *member)
                .and_then(|named| match &named.schema {
                    Schema::Object(fields) => fields.iter().find(|field| field.name == tag),
                    _ => None,
                })
                .and_then(|field| super::model::one_value(&field.shape))
                .map(str::to_owned)
                .ok_or_else(|| {
                    Unread::at(
                        at,
                        format!("has the member `{member}`, of no one value of `{tag}`"),
                    )
                })
        })
        .collect::<Result<_, _>>()?;
    let name = &named.name;
    out.push_str(&format!(
        "/// The schema `{name}`, by the value of its field `{tag}`. It is read from an object alone\n/// (`union` of `objects.rs`), and each member through `object`, where serde reads a union from a\n/// list too.\n{DERIVE}\n#[serde(remote = \"Self\", tag = \"{tag}\")]\npub enum {name} {{\n"
    ));
    for ((variant, value), member) in variants(&values, at)?.into_iter().zip(members) {
        out.push_str(&format!(
            "    /// `{value}`.\n    #[serde(rename = \"{value}\")]\n    #[serde(deserialize_with = \"super::object\")]\n    {variant}({member}),\n"
        ));
    }
    out.push_str(&format!("}}\n{}", UNION_IMPLS.replace("NAME", name)));
    Ok(())
}

/// What a union writes after its enum, with its name for `NAME`: the `Deserialize` and the
/// `Serialize` that serde's `remote = "Self"` leaves to it, of which the first reads the union
/// from an object alone, and the second writes it as serde would.
const UNION_IMPLS: &str = "
impl<'de> Deserialize<'de> for NAME {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        super::union(deserializer, Self::deserialize)
    }
}

impl Serialize for NAME {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        Self::serialize(self, serializer)
    }
}
";

/// Writes the type `name` of one value of `shape`.
fn scalar(out: &mut String, name: &str, doc: &str, shape: &Shape, at: &str) -> Result<(), Unread> {
    let (derive, inner) = match shape {
        Shape::Time => (
            DERIVE,
            "#[serde(with = \"time::serde::rfc3339\")] pub OffsetDateTime".to_owned(),
        ),
        Shape::Text | Shape::Uuid | Shape::Integer(_) | Shape::Boolean => (
            DERIVE_PLAIN,
            format!("pub {}", kind(shape, "", name, &mut Vec::new())),
        ),
        Shape::Schema(_)
        | Shape::List(_)
        | Shape::Array(_)
        | Shape::Map(_)
        | Shape::Nullable(_)
        | Shape::Any => {
            let mut inline = Vec::new();
            let kind = kind(shape, "", name, &mut inline);
            if !inline.is_empty() {
                return Err(Unread::at(at, "is a value of an inline enum or object"));
            }
            (DERIVE, format!("pub {kind}"))
        }
        Shape::Enum(_) | Shape::Object(_) => return Err(Unread::at(at, "is no scalar")),
    };
    out.push_str(&format!(
        "/// {doc}\n{derive}\n#[serde(transparent)]\npub struct {name}({inner});\n"
    ));
    Ok(())
}
