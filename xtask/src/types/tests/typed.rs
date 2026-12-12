//! The tests of the keys that the task reads in a JSON type of their own, of the forms that stand
//! beside a key that the task reads, of each `$ref` to a schema, of the unions, the parameters and
//! the pages that no type is made from, and of the `allOf`s that the task reads and those that it
//! fails on.

use super::{
    NO_PAGE, assert_unread, assert_unread_everywhere, assert_unread_of, made_of, with_body,
};
use crate::types::{RUST_DIR, TYPESCRIPT_DIR};

#[test]
fn arch_04_a_key_of_another_type_or_beside_a_form_that_does_not_take_it_fails() {
    let to = "refers to no schema of `components.schemas`, or to a frame";
    let cases = [
        (
            r##""MemberId": { "format": "uuid""##,
            r##""MemberId": { "format": 5"##,
            "/components/schemas/MemberId has a `format` that is no text",
        ),
        (
            r##""Role": { "enum": ["owner", "member"], "type": "string" }"##,
            r##""Role": { "enum": ["owner", "member"], "format": "uuid", "type": "string" }"##,
            "/components/schemas/Role holds `format` beside an `enum`, which no type is made from",
        ),
        (
            r##""status": { "format": "int32", "minimum": 0,"##,
            r##""status": { "format": "int32", "minimum": "0","##,
            "/components/schemas/Problem/properties/status has a `minimum` that is no integer",
        ),
        (
            r##""at": { "$ref": "#/components/schemas/Timestamp" }"##,
            r##""at": { "$ref": "#/components/schemas/Timestamp", "minimum": 0 }"##,
            "/components/schemas/Base/properties/at holds `minimum` beside a `$ref` or a `oneOf`, which no type is made from",
        ),
        (
            r##"{ "in": "query", "name": "cursor", "schema": { "type": "string" } }"##,
            r##"{ "in": "query", "name": "cursor", "schema": { "type": "string" }, "style": 5 }"##,
            "/paths/~1v1~1members/get/parameters/0 has a `style` that is no text",
        ),
        (
            r##""404": { "content":"##,
            r##""404": { "headers": 5, "content":"##,
            "/paths/~1v1~1members/get/responses/404/headers is no object",
        ),
        (
            r##""404": { "content":"##,
            r##""404": { "headers": { "Retry-After": { "schema": {}, "required": true } }, "content":"##,
            "/paths/~1v1~1members/get/responses/404/headers/Retry-After holds `required`, which no type is made from",
        ),
        (
            r##""at": { "$ref": "#/components/schemas/Timestamp" }"##,
            r##""at": { "$ref": "#/components/schemas/Timestamps" }"##,
            &format!("/components/schemas/Base/properties/at {to}"),
        ),
        (
            r##""at": { "$ref": "#/components/schemas/Timestamp" }"##,
            r##""at": { "$ref": "#/components/schemas/JoinedFrame" }"##,
            &format!("/components/schemas/Base/properties/at {to}"),
        ),
        (
            r##""at": { "$ref": "#/components/schemas/Timestamp" }"##,
            r##""at": { "$ref": "#/components/schemas/Frame" }"##,
            &format!("/components/schemas/Base/properties/at {to}"),
        ),
        (
            r##""requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/SignIn" } } }, "required": true }"##,
            r##""requestBody": { "content": {}, "required": true }"##,
            "/paths/~1v1~1workspaces/post/requestBody has a `content` of no media type",
        ),
        (
            r##""Timestamp": {"##,
            r##""Foo_Bar": { "type": "string" }, "Timestamp": {"##,
            "/components/schemas/Foo_Bar is no name of the form `Member` or `List_Member`",
        ),
        (
            r##"{ "in": "query", "name": "cursor","##,
            r##"{ "in": "query", "name": "access_token","##,
            "/paths/~1v1~1members/get/parameters/0 is a parameter named as a secret, which the window's request would hold",
        ),
    ];
    assert_unread(&cases);
}

#[test]
fn arch_04_a_minimum_beside_a_one_of_fails() {
    assert_unread_everywhere(&[(
        r##""left_at": { "oneOf""##,
        r##""left_at": { "minimum": 0, "oneOf""##,
        "/components/schemas/Member/properties/left_at holds `minimum` beside a `$ref` or a `oneOf`, which no type is made from",
    )]);
}

#[test]
fn arch_04_a_member_of_two_unions_of_other_tags_fails() {
    let schemas = r##""Both": { "oneOf": [{ "$ref": "#/components/schemas/KindA" }, { "$ref": "#/components/schemas/KindB" }] },
      "Either": { "oneOf": [{ "$ref": "#/components/schemas/KindA" }, { "$ref": "#/components/schemas/KindC" }] },
      "KindA": { "properties": { "kind": { "enum": ["a"], "type": "string" }, "sort": { "enum": ["x"], "type": "string" } }, "required": ["kind", "sort"], "type": "object" },
      "KindB": { "properties": { "kind": { "enum": ["b"], "type": "string" }, "sort": { "enum": ["x"], "type": "string" } }, "required": ["kind", "sort"], "type": "object" },
      "KindC": { "properties": { "kind": { "enum": ["a"], "type": "string" }, "sort": { "enum": ["y"], "type": "string" } }, "required": ["kind", "sort"], "type": "object" },
      "Timestamp": {"##;
    assert_unread(&[(
        r##""Timestamp": {"##,
        schemas,
        "/components/schemas/KindA is a member of unions of two tags, `kind` and `sort`",
    )]);
}

#[test]
fn arch_04_a_page_whose_items_lack_a_property_named_as_a_keyword_fails() {
    assert_unread(&[(
        "\"Member\": {\n        \"additionalProperties\": false,\n        \"properties\": {",
        "\"Member\": {\n        \"additionalProperties\": false,\n        \"properties\": {\n          \"default\": { \"type\": \"string\" },",
        NO_PAGE,
    )]);
}

/// A schema of an object of any field, `details`, and two texts, `kind` and `name`, which the
/// `allOf`s of [`joint`] take as a member.
const PART: &str = r##"{ "properties": { "details": { "additionalProperties": {}, "type": "object" }, "kind": { "type": "string" }, "name": { "type": "string" } }, "required": ["name"], "type": "object" }"##;

/// A member of an `allOf` that refers to the schema `Part`, [`PART`].
const TO_PART: &str = r##"{ "$ref": "#/components/schemas/Part" }"##;

/// [`super::forms`] with the schemas `Part`, [`PART`], and `Joint`, an `allOf` of `members`, which is
/// the body of the request of `POST /v1/workspaces`.
fn joint(members: &str) -> String {
    with_body(
        &format!(r##""Joint": {{ "allOf": [{members}] }}, "Part": {PART}, "##),
        "Joint",
    )
}

#[test]
fn arch_04_an_all_of_of_a_closed_member_or_of_a_field_that_a_later_member_does_not_narrow_fails() {
    let closed = "takes no field that it doesn't name, or refers to a schema that takes none, which no type of an `allOf` is made from";
    let other =
        "another shape than an earlier member, and narrows it in no way that a type is made from";
    for (members, expected) in [
        (
            format!(
                r##"{TO_PART}, {{ "additionalProperties": false, "properties": {{ "role": {{ "type": "string" }} }}, "type": "object" }}"##
            ),
            format!("/components/schemas/Joint/allOf/1 {closed}"),
        ),
        (
            format!(r##"{{ "$ref": "#/components/schemas/Member" }}, {TO_PART}"##),
            format!("/components/schemas/Joint/allOf/0 {closed}"),
        ),
        (
            format!(
                r##"{{ "properties": {{ "name": {{ "enum": ["a"], "type": "string" }} }}, "type": "object" }}, {TO_PART}"##
            ),
            format!("/components/schemas/Joint/allOf/1 gives `name` {other}"),
        ),
        (
            format!(
                r##"{TO_PART}, {{ "properties": {{ "details": {{ "$ref": "#/components/schemas/Timestamp" }} }}, "type": "object" }}"##
            ),
            format!("/components/schemas/Joint/allOf/1 gives `details` {other}"),
        ),
    ] {
        assert_unread_of(&joint(&members), &expected);
    }
}

#[test]
fn arch_04_an_all_of_of_open_members_reads_each_field_in_its_later_members_shape() {
    let contract = joint(&format!(
        r##"{TO_PART}, {{ "properties": {{ "details": {{ "$ref": "#/components/schemas/Joined" }}, "kind": {{ "enum": ["a"], "type": "string" }}, "name": {{ "type": "string" }}, "role": {{ "type": "string" }} }}, "required": ["role"], "type": "object" }}"##
    ));
    let schemas = made_of(&contract, &format!("{RUST_DIR}schemas.rs"));
    let absent = "#[serde(default, deserialize_with = \"super::some\")]\n    #[serde(skip_serializing_if = \"Option::is_none\")]";
    let expected = format!(
        "/// The schema `Joint`.\n#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]\npub struct Joint {{\n    /// `details`.\n    {absent}\n    pub details: Option<Joined>,\n    /// `kind`.\n    {absent}\n    pub kind: Option<JointKind>,\n    /// `name`.\n    pub name: String,\n    /// `role`.\n    pub role: String,\n}}"
    );
    assert!(schemas.contains(&expected), "{expected}\n\n{schemas}");
    let window = made_of(&contract, &format!("{TYPESCRIPT_DIR}schemas.ts"));
    let expected = "export interface Joint {\n  details?: Joined;\n  kind?: 'a';\n  name: string;\n  role: string;\n}";
    assert!(window.contains(expected), "{expected}\n\n{window}");
}
