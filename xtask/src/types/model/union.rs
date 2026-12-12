//! A union of the copy: a schema of `oneOf` whose members are references alone, to objects that
//! each give one of their fields another one value (ARCH-04).

use serde_json::{Map, Value};

use super::{Schema, Unread, known, one_value, referenced};

/// Reads the `oneOf` at `at`, whose members are each a reference to an object.
///
/// # Errors
///
/// Fails on a member that holds a key beside its `$ref` that [`known`] doesn't take, that refers
/// to no schema of `components.schemas` ([`referenced`]), or to one that `read` of [`super`]
/// fails on or that is no object, and where no field that each member requires has another one
/// value in each.
pub fn union(schemas: &Map<String, Value>, members: &[Value], at: &str) -> Result<Schema, Unread> {
    let mut read = Vec::new();
    for (index, member) in members.iter().enumerate() {
        let member_at = format!("{at}/oneOf/{index}");
        known(member, &["$ref"], &member_at)?;
        let (name, target) = referenced(schemas, member, &member_at)?;
        let Schema::Object(fields) =
            super::read(schemas, target, &format!("/components/schemas/{name}"))?
        else {
            return Err(Unread::at(&member_at, "refers to no object"));
        };
        read.push((name, fields));
    }
    let tags: Vec<&str> = read.first().map_or_else(Vec::new, |(_, fields)| {
        fields
            .iter()
            .filter(|field| field.required && one_value(&field.shape).is_some())
            .map(|field| field.name.as_str())
            .collect()
    });
    let tag = tags.into_iter().find(|tag| {
        let mut values: Vec<&str> = read
            .iter()
            .filter_map(|(_, fields)| fields.iter().find(|field| field.name == *tag))
            .filter(|field| field.required)
            .filter_map(|field| one_value(&field.shape))
            .collect();
        let all = values.len() == read.len();
        values.sort_unstable();
        values.dedup();
        all && values.len() == read.len()
    });
    let Some(tag) = tag else {
        return Err(Unread::at(
            at,
            "has no field that each member requires with another one value",
        ));
    };
    Ok(Schema::Union {
        tag: tag.to_owned(),
        members: read.into_iter().map(|(name, _)| name.to_owned()).collect(),
    })
}
