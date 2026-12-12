//! The texts of the shell's types that are the same for every copy of the contract.

/// The text of `mod.rs`: the module's documents, and what the types of every copy read with.
pub const MOD: &str = r#"//! The types that `just contract` makes from the copy of the contract, `contract/openapi.json`
//! (ARCH-04). No hand edits them: `just contract` writes them again, and `just check-repository`
//! fails where they are not what it makes of the copy.

use std::collections::BTreeMap;
use std::fmt;
use std::marker::PhantomData;

use serde::de::{Error, IgnoredAny, MapAccess, SeqAccess, Visitor};
use serde::{Deserialize, Deserializer, Serialize, Serializer};
use serde_json::Value;
use time::OffsetDateTime;
use zeroize::Zeroizing;

pub mod frames;
mod objects;
pub mod operations;
pub mod requests;
pub mod schemas;

pub(crate) use objects::{FromObject, from_json};
use objects::{object, union};

/// A secret: a session's token or a device token, which a field of the copy's `access_token`,
/// `refresh_token`, `device_token` or `device_tokens` holds (SEC-01). It prints as `Secret`, and
/// clears its memory when it is dropped. It has no `Serialize`: of the types that `just contract`
/// makes, only that of a request's body writes one, through `expose`, and none writes one into
/// what the shell gives the window (SEC-02). The shell's own code writes it through
/// [`Secret::text`].
#[derive(Clone)]
pub struct Secret(Zeroizing<String>);

impl Secret {
    /// The secret's text, which the shell writes into a request that it sends the API, and into
    /// the system's store of secrets.
    #[must_use]
    pub fn text(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for Secret {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("Secret")
    }
}

impl<'de> Deserialize<'de> for Secret {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        String::deserialize(deserializer).map(|text| Self(Zeroizing::new(text)))
    }
}

/// Writes `secrets`, a field of the body of a request that the shell sends the API.
fn expose<S: Serializer, T: Exposed>(secrets: &T, serializer: S) -> Result<S::Ok, S::Error> {
    secrets.write(serializer)
}

/// What [`expose`] writes: a secret where there is one, or a list of them.
trait Exposed {
    /// Writes the texts of the secrets to `serializer`.
    fn write<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error>;
}

impl Exposed for Option<Secret> {
    fn write<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        match self {
            Some(secret) => serializer.serialize_str(secret.text()),
            None => serializer.serialize_none(),
        }
    }
}

impl Exposed for Option<Vec<Secret>> {
    fn write<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        match self {
            Some(secrets) => serializer.collect_seq(secrets.iter().map(Secret::text)),
            None => serializer.serialize_none(),
        }
    }
}

/// A time of the `format` `date-time`, written as RFC 3339 writes it, where it is no schema's
/// whole value, as a parameter of a query.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(transparent)]
pub struct Time(#[serde(with = "time::serde::rfc3339")] pub OffsetDateTime);

/// An integer of the `format` `int32` whose `minimum` is 0 or more: from 0 to `i32::MAX`, as the
/// format bounds it, where a `u32` would read past it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize)]
#[serde(transparent)]
pub struct NonNegative32(pub u32);

impl<'de> Deserialize<'de> for NonNegative32 {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let value = i32::deserialize(deserializer)?;
        u32::try_from(value)
            .map(Self)
            .map_err(|_| D::Error::custom("an integer less than 0"))
    }
}

/// An integer of the `format` `int64`, or of no `format`, whose `minimum` is 0 or more: from 0 to
/// `i64::MAX`, as the format bounds it, where a `u64` would read past it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize)]
#[serde(transparent)]
pub struct NonNegative64(pub u64);

impl<'de> Deserialize<'de> for NonNegative64 {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let value = i64::deserialize(deserializer)?;
        u64::try_from(value)
            .map(Self)
            .map_err(|_| D::Error::custom("an integer less than 0"))
    }
}

/// A text of the `format` `uuid`, which reads only the form that RFC 9562 gives a UUID's text: 32
/// hexadecimal digits in groups of 8, 4, 4, 4 and 12, apart by hyphens. `uuid::Uuid` reads the
/// forms without the hyphens, in braces and after `urn:uuid:` too.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize)]
#[serde(transparent)]
pub struct Uuid(pub uuid::Uuid);

impl Uuid {
    /// The UUID of `text`, where it is of that form.
    #[must_use]
    pub fn of(text: &str) -> Option<Self> {
        if text.len() == 36 {
            uuid::Uuid::try_parse(text).ok().map(Self)
        } else {
            None
        }
    }
}

impl<'de> Deserialize<'de> for Uuid {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        Self::of(&text).ok_or_else(|| D::Error::custom("a UUID in another form than RFC 9562's"))
    }
}

/// A value of any form, the schema `{}` of the copy. It refuses an object that names a field
/// twice, at any depth, of which `serde_json::Value` would keep the last value.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(transparent)]
pub struct Json(pub Value);

impl<'de> Deserialize<'de> for Json {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        deserializer.deserialize_any(JsonVisitor).map(Self)
    }
}

/// Reads a [`Json`].
struct JsonVisitor;

impl<'de> Visitor<'de> for JsonVisitor {
    type Value = Value;

    fn expecting(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("a JSON value")
    }

    fn visit_bool<E>(self, value: bool) -> Result<Value, E> {
        Ok(Value::Bool(value))
    }

    fn visit_i64<E>(self, value: i64) -> Result<Value, E> {
        Ok(Value::from(value))
    }

    fn visit_u64<E>(self, value: u64) -> Result<Value, E> {
        Ok(Value::from(value))
    }

    fn visit_f64<E>(self, value: f64) -> Result<Value, E> {
        Ok(Value::from(value))
    }

    fn visit_str<E>(self, value: &str) -> Result<Value, E> {
        Ok(Value::from(value))
    }

    fn visit_unit<E>(self) -> Result<Value, E> {
        Ok(Value::Null)
    }

    fn visit_seq<A: SeqAccess<'de>>(self, mut seq: A) -> Result<Value, A::Error> {
        let mut values = Vec::new();
        while let Some(Json(value)) = seq.next_element()? {
            values.push(value);
        }
        Ok(Value::Array(values))
    }

    fn visit_map<A: MapAccess<'de>>(self, map: A) -> Result<Value, A::Error> {
        let fields: BTreeMap<String, Json> = unique(map)?;
        Ok(Value::Object(
            fields
                .into_iter()
                .map(|(name, Json(value))| (name, value))
                .collect(),
        ))
    }
}

/// An object whose fields' names are any text, each with a value of `T`: a schema of
/// `additionalProperties` of the copy. It refuses an object that names a field twice, of which a
/// map would keep the last value.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(transparent)]
pub struct Fields<T>(pub BTreeMap<String, T>);

impl<'de, T: Deserialize<'de>> Deserialize<'de> for Fields<T> {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        deserializer
            .deserialize_map(FieldsVisitor(PhantomData))
            .map(Self)
    }
}

/// Reads a [`Fields`].
struct FieldsVisitor<T>(PhantomData<T>);

impl<'de, T: Deserialize<'de>> Visitor<'de> for FieldsVisitor<T> {
    type Value = BTreeMap<String, T>;

    fn expecting(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("an object")
    }

    fn visit_map<A: MapAccess<'de>>(self, map: A) -> Result<Self::Value, A::Error> {
        unique(map)
    }
}

/// Each field of `map`, by its name.
///
/// # Errors
///
/// Fails where `map` names a field twice, and where a value isn't one of `T`.
fn unique<'de, A: MapAccess<'de>, T: Deserialize<'de>>(
    mut map: A,
) -> Result<BTreeMap<String, T>, A::Error> {
    let mut fields = BTreeMap::new();
    while let Some(name) = map.next_key::<String>()? {
        if fields.contains_key(&name) {
            return Err(A::Error::custom(format_args!("duplicate field `{name}`")));
        }
        let value = map.next_value()?;
        fields.insert(name, value);
    }
    Ok(fields)
}

/// Reads a field that its object doesn't require, and that may not be `null`, as `Some` of its
/// value, read as [`object`] reads one: the field's `#[serde(default)]` makes it `None` where it
/// is absent.
fn some<'de, D, T>(deserializer: D) -> Result<Option<T>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    object(deserializer).map(Some)
}

/// Reads a field of a request's body that the shell alone holds as `None`, whatever the window
/// gives for it: the shell writes its own (SEC-02).
fn passed_over<'de, D, T>(deserializer: D) -> Result<Option<T>, D::Error>
where
    D: Deserializer<'de>,
{
    IgnoredAny::deserialize(deserializer).map(|_| None)
}
"#;
