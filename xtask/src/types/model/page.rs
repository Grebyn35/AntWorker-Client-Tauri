//! The pages of a list of the copy of the contract, which the types read as `List` of the schema
//! of their items (ARCH-04).

use serde_json::{Map, Value};

use super::{Shape, Unread, known, shape, without_words};

/// Checks that the page of a list `List_<item>`, at `at`, is an object of `items`, an array of
/// the schema `item` as it stands in `components.schemas`, and of `next_cursor`, a text or
/// `null`, both required, and of no keyword but `type`, `properties`, `required` and those that
/// [`known`] passes over: the copy writes a page's items out, where it would refer to `item`.
pub fn page(
    schemas: &Map<String, Value>,
    item: &str,
    page: &Value,
    at: &str,
) -> Result<(), Unread> {
    let expected = schemas
        .get(item)
        .ok_or_else(|| Unread::at(at, format!("is a page of `{item}`, which is no schema")))?;
    let items = page.pointer("/properties/items/items");
    let cursor = page
        .pointer("/properties/next_cursor")
        .map(|cursor| shape(cursor, &format!("{at}/properties/next_cursor")));
    let required: Vec<&str> = page
        .get("required")
        .and_then(Value::as_array)
        .map(|names| names.iter().filter_map(Value::as_str).collect())
        .unwrap_or_default();
    let fields: Vec<&String> = page
        .get("properties")
        .and_then(Value::as_object)
        .map(|properties| properties.keys().collect())
        .unwrap_or_default();
    let is_cursor =
        matches!(cursor, Some(Ok(Shape::Nullable(ref text))) if matches!(**text, Shape::Text));
    let is_page = known(page, &["type", "properties", "required"], at).is_ok()
        && page.get("type") == Some(&Value::from("object"))
        && items.is_some_and(|items| without_words(items) == without_words(expected))
        && is_cursor
        && fields == ["items", "next_cursor"]
        && required.len() == 2
        && required.contains(&"items")
        && required.contains(&"next_cursor");
    if is_page {
        Ok(())
    } else {
        Err(Unread::at(
            at,
            format!(
                "is no object of `items`, each the schema `{item}`, and `next_cursor`, a text or null"
            ),
        ))
    }
}
