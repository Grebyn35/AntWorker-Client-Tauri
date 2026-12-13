//! The tests of the forms that the task reads of each object that it walks: a response of
//! `components` that no answer refers to, a key beside a `$ref`, a page's list, a frame's `data`,
//! a `required` and a `type` of what is no text, and a parameter's `required`.

use super::{NO_PAGE, assert_unread};

#[test]
fn arch_04_a_form_of_an_object_that_the_task_walks_and_does_not_read_fails() {
    let frame = "/components/schemas/JoinedFrame is no frame of `event`, `data` of the `contentMediaType` `application/json` and a `contentSchema` of `data` and `trace_id`, and `id`";
    let cases = [
        (
            r##""responses": {
      "Internal":"##,
            r##""responses": {
      "Unused": { "content": { "application/problem+json": { "schema": { "allOf": [
        { "$ref": "#/components/schemas/Problem" },
        { "properties": { "code": { "enum": ["request.gone"], "type": "string" } }, "type": "object" }
      ] } } }, "links": {} },
      "Internal":"##,
            "/components/responses/Unused holds `links`, which no type is made from",
        ),
        (
            r##"{ "$ref": "#/components/schemas/JoinedFrame" }"##,
            r##"{ "$ref": "#/components/schemas/JoinedFrame", "x-more": 1 }"##,
            "/components/schemas/Frame/oneOf/0 holds `x-more`, which no type is made from",
        ),
        (
            r##"{ "$ref": "#/components/schemas/Base" },"##,
            r##"{ "$ref": "#/components/schemas/Base", "x-more": 1 },"##,
            "/components/schemas/Added/allOf/0 holds `x-more`, which no type is made from",
        ),
        (
            "\n      }, \"type\": \"array\" }",
            "\n      }, \"type\": \"array\", \"uniqueItems\": true }",
            NO_PAGE,
        ),
        (
            "\n      }, \"type\": \"array\" }",
            "\n      }, \"type\": \"object\" }",
            NO_PAGE,
        ),
        (
            r##""type": "string"
          },
          "event": { "enum": ["member.joined"]"##,
            r##""type": "integer"
          },
          "event": { "enum": ["member.joined"]"##,
            frame,
        ),
        (
            r##""contentMediaType": "application/json","##,
            r##""contentMediaType": "text/plain","##,
            frame,
        ),
        (
            r##""required": ["action", "at"],"##,
            r##""required": "action","##,
            "/components/schemas/Base has a `required` that is no list of texts",
        ),
        (
            r##""required": ["action", "at"],"##,
            r##""required": ["action", "at", 7],"##,
            "/components/schemas/Base has a `required` that is no list of texts",
        ),
        (
            r##""device_id": { "type": ["string", "null"] }"##,
            r##""device_id": { "type": ["string", "null", 7] }"##,
            "/components/schemas/SignIn/properties/device_id has a `type` of other than one type and `null`",
        ),
        (
            r##"{ "in": "path", "name": "id", "required": true,"##,
            r##"{ "in": "path", "name": "id", "required": "yes","##,
            "/paths/~1v1~1members~1{id}/delete/parameters/0 has a `required` that is no boolean",
        ),
    ];
    assert_unread(&cases);
}

/// A form that the task reads through a `$ref` fails at its own place, as the answer that
/// `forms.rs` gives `links` through a reference fails at `components.responses`.
#[test]
fn arch_04_a_form_that_the_task_reads_through_a_ref_fails_at_its_own_place() {
    let cases = [(
        r##""Base": {
        "properties""##,
        r##""Base": { "x-bad": 1,
        "properties""##,
        "/components/schemas/Base holds `x-bad`, which no type is made from",
    )];
    assert_unread(&cases);
}

#[test]
fn arch_04_a_member_of_a_union_that_an_operation_or_a_frame_names_fails() {
    let named = "/components/schemas/Added is a member of a union, and another schema, an operation or a frame names it";
    let cases = [
        (
            r##""schema": { "$ref": "#/components/schemas/SignIn" }"##,
            r##""schema": { "$ref": "#/components/schemas/Added" }"##,
            named,
        ),
        (
            r##""schema": { "$ref": "#/components/schemas/Given" }"##,
            r##""schema": { "$ref": "#/components/schemas/Added" }"##,
            named,
        ),
        (
            r##""properties": { "data": { "$ref": "#/components/schemas/Joined" }"##,
            r##""properties": { "data": { "$ref": "#/components/schemas/Added" }"##,
            named,
        ),
    ];
    assert_unread(&cases);
}
