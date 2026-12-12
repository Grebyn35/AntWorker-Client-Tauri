//! The value of a key of an object of the copy, in the JSON type that a reader takes it in, so that
//! a value of another type fails the task where it stands (ARCH-04).

use serde_json::Value;

use super::Unread;

/// The text of the key `key` of `value`, which stands at `at`, or `None` where it has no `key`.
///
/// # Errors
///
/// Fails where the value of `key` is no text.
pub fn text<'a>(value: &'a Value, key: &str, at: &str) -> Result<Option<&'a str>, Unread> {
    typed(value, key, at, "text", Value::as_str)
}

/// The integer of the key `key` of `value`, which stands at `at`, or `None` where it has no
/// `key`.
///
/// # Errors
///
/// Fails where the value of `key` is no integer that `i64` holds.
pub fn integer(value: &Value, key: &str, at: &str) -> Result<Option<i64>, Unread> {
    typed(value, key, at, "integer", Value::as_i64)
}

/// The flag of the key `key` of `value`, which stands at `at`, or `None` where it has no `key`.
///
/// # Errors
///
/// Fails where the value of `key` is no boolean.
pub fn boolean(value: &Value, key: &str, at: &str) -> Result<Option<bool>, Unread> {
    typed(value, key, at, "boolean", Value::as_bool)
}

/// The value of the key `key` of `value` that `read` reads, or `None` where it has no `key`.
///
/// # Errors
///
/// Fails, as no `kind`, where `read` reads none of the value of `key`.
fn typed<'a, T>(
    value: &'a Value,
    key: &str,
    at: &str,
    kind: &str,
    read: fn(&'a Value) -> Option<T>,
) -> Result<Option<T>, Unread> {
    value
        .get(key)
        .map(|found| {
            read(found).ok_or_else(|| Unread::at(at, format!("has a `{key}` that is no {kind}")))
        })
        .transpose()
}
