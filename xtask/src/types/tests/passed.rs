//! The tests of the forms of a problem's schema, a page, the frames, a map, a request's body and a
//! media type that is not JSON, which the task reads, passes over or fails on.

use super::{CONTRACT, assert_unread, files_of, forms};

/// The second member of the problem of the answer 404 of `GET /v1/members` in [`forms`].
const NOT_FOUND: &str = r##"{ "properties": { "code": { "enum": ["request.not_found"], "type": "string" } }, "type": "object" }"##;

/// Why the answer 404 of `GET /v1/members` in [`forms`] is no problem that the task reads.
const NO_PROBLEM: &str = "/paths/~1v1~1members/get/responses/404 is no problem of `allOf` a reference to `Problem` and a `code` of an `enum`";

#[test]
fn arch_04_a_problem_page_frame_or_body_of_a_form_that_the_task_does_not_read_fails() {
    let more = |old: &str, new: &str| NOT_FOUND.replacen(old, new, 1);
    let required = more(
        r##""type": "object" }"##,
        r##""required": ["code"], "type": "object" }"##,
    );
    let formatted = more(
        r##""type": "string""##,
        r##""format": "uuid", "type": "string""##,
    );
    let typed = more(r##""type": "object""##, r##""type": "string""##);
    let page = "/components/schemas/List_Member is no object of `items`, each the schema `Member`, and `next_cursor`, a text or null";
    let cases = [
        (NOT_FOUND, required.as_str(), NO_PROBLEM),
        (NOT_FOUND, formatted.as_str(), NO_PROBLEM),
        (NOT_FOUND, typed.as_str(), NO_PROBLEM),
        (
            r##""404": { "content": { "application/problem+json": { "schema": { "allOf": ["##,
            r##""404": { "content": { "application/problem+json": { "schema": { "type": "object", "allOf": ["##,
            NO_PROBLEM,
        ),
        (
            r##""next_cursor": { "description": "The next page's.", "type": ["string", "null"] }
        },"##,
            r##""next_cursor": { "description": "The next page's.", "type": ["string", "null"] }
        }, "additionalProperties": false,"##,
            page,
        ),
        (
            r##""required": ["items", "next_cursor"],
        "type": "object""##,
            r##""required": ["items", "next_cursor"],
        "type": "array""##,
            page,
        ),
        (
            r##""Frame": { "oneOf""##,
            r##""Frame": { "discriminator": {}, "oneOf""##,
            "/components/schemas/Frame holds `discriminator`, which no type is made from",
        ),
        (
            r##""schema": { "$ref": "#/components/schemas/SignIn" }"##,
            r##""schema": { "enum": ["a", "b"], "type": "string" }"##,
            "/paths/~1v1~1workspaces/post has a body whose type holds an inline enum or object, which no type is made from",
        ),
        (
            r##""schema": { "$ref": "#/components/schemas/SignIn" }"##,
            r##""schema": { "items": { "enum": ["a"], "type": "string" }, "type": "array" }"##,
            "/paths/~1v1~1workspaces/post has a body whose type holds an inline enum or object, which no type is made from",
        ),
    ];
    assert_unread(&cases);
}

#[test]
fn arch_04_a_map_that_requires_a_field_fails() {
    let contract = forms().replace(
        r##""counts": { "additionalProperties": { "minimum": 0, "type": "integer" }, "type": "object" }"##,
        r##""counts": { "additionalProperties": { "minimum": 0, "type": "integer" }, "required": ["a"], "type": "object" }"##,
    );
    assert_ne!(contract, forms());
    let failed = files_of(&contract).expect_err("the form is not read");
    assert_eq!(
        failed.to_string(),
        format!(
            "{CONTRACT}: /components/schemas/Member/properties/counts is an object of `additionalProperties` and `properties` or `required`, or of `additionalProperties: true`"
        )
    );
}

#[test]
fn arch_04_the_schema_of_a_media_type_that_is_not_json_is_passed_over() {
    let contract = forms().replacen(
        r##""image/png": {}"##,
        r##""image/png": { "schema": { "type": "string", "format": "binary", "x-anything": [] } }"##,
        1,
    );
    assert_ne!(contract, forms());
    assert!(files_of(&contract).is_ok());
}
