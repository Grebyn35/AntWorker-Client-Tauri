//! The pages of a list of the copy of the contract, which the types read as `List` of the schema
//! of their items (ARCH-04).

use serde_json::{Map, Value};

use super::{Shape, Unread, known, required, shape, without_words};

/// Checks that the page of a list `List_<item>`, at `at`, is an object of `items`, an array of
/// the schema `item` as it stands in `components.schemas`, and of `next_cursor`, a text or
/// `null`, both required, and of no keyword but `type`, `properties`, `required` and those that
/// [`known`] passes over, with an `items` of no keyword but `type` and `items` and those: the copy
/// writes a page's items out, where it would refer to `item`.
///
/// # Errors
///
/// Fails on a page of another form, and where its `required` is no list of texts.
pub fn page(
    schemas: &Map<String, Value>,
    item: &str,
    page: &Value,
    at: &str,
) -> Result<(), Unread> {
    let expected = schemas
        .get(item)
        .ok_or_else(|| Unread::at(at, format!("is a page of `{item}`, which is no schema")))?;
    let list = page.pointer("/properties/items");
    let is_list = list.is_some_and(|list| {
        known(list, &["type", "items"], at).is_ok()
            && list.get("type") == Some(&Value::from("array"))
    });
    let items = list.and_then(|list| list.get("items"));
    let cursor = page
        .pointer("/properties/next_cursor")
        .map(|cursor| shape(cursor, &format!("{at}/properties/next_cursor")));
    let required = required(page, at)?;
    let fields: Vec<&String> = page
        .get("properties")
        .and_then(Value::as_object)
        .map(|properties| properties.keys().collect())
        .unwrap_or_default();
    let is_cursor =
        matches!(cursor, Some(Ok(Shape::Nullable(ref text))) if matches!(**text, Shape::Text));
    let is_page = known(page, &["type", "properties", "required"], at).is_ok()
        && page.get("type") == Some(&Value::from("object"))
        && is_list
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
