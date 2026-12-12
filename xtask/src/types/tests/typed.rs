//! The tests of the keys that the task reads in a JSON type of their own, of the forms that stand
//! beside a key that the task reads, of each `$ref` to a schema, and of the unions, the parameters
//! and the pages that no type is made from.

use super::{NO_PAGE, assert_unread, assert_unread_everywhere, forms, made_of};
use crate::types::RUST_DIR;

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

#[test]
fn arch_04_a_request_whose_all_of_has_a_closed_member_refuses_a_field_that_it_does_not_name() {
    let closed_part = r##""properties": { "name": { "type": "string" } }, "additionalProperties": false, "type": "object""##;
    for member in [
        format!("{{ {closed_part} }}"),
        r##"{ "$ref": "#/components/schemas/ClosedPart" }"##.to_owned(),
    ] {
        let schemas = format!(
            r##""Closed": {{ "allOf": [{member}, {{ "properties": {{ "role": {{ "type": "string" }} }}, "type": "object" }}] }},
      "ClosedPart": {{ {closed_part} }},
      "Timestamp": {{"##
        );
        let contract = forms()
            .replacen(r##""Timestamp": {"##, &schemas, 1)
            .replacen(
                r##""schema": { "$ref": "#/components/schemas/SignIn" }"##,
                r##""schema": { "$ref": "#/components/schemas/Closed" }"##,
                1,
            );
        let made = made_of(&contract, &format!("{RUST_DIR}schemas.rs"));
        let expected = "#[serde(deny_unknown_fields)]\npub struct Closed {";
        assert!(made.contains(expected), "{member}\n\n{made}");
    }
}
