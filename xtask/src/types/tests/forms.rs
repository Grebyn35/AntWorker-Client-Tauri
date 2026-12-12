//! The tests of the keys of an operation and of an answer that the task reads, passes over or
//! fails on, of an answer's `ETag`, and of the names and the UUIDs of the shell's types.

use super::{assert_unread, files_of, forms, made_of};
use crate::check_contract::CONTRACT;
use crate::types::{RUST_DIR, TYPESCRIPT_DIR};

/// The answer 201 of `POST /v1/workspaces` in [`forms`], which documents no header.
const GIVEN: &str = r##""201": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Given" } } } }"##;

/// [`GIVEN`] with the headers `Date` and `ETag`.
const GIVEN_WITH_ETAG: &str = r##""201": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Given" } } }, "description": "Made.", "headers": { "date": { "schema": { "type": "string" } }, "ETag": { "description": "Its version.", "schema": { "type": "string" } } } }"##;

#[test]
fn arch_04_the_types_hold_the_etag_of_each_answer_that_documents_one() {
    let contract = forms().replacen(GIVEN, GIVEN_WITH_ETAG, 1);
    assert_ne!(contract, forms());
    let operations = made_of(&contract, &format!("{RUST_DIR}operations.rs"));
    for expected in [
        "        successes: &[201],\n        media: &[(201, \"application/json\")],\n        etags: &[201],\n",
        "        successes: &[204],\n        media: &[],\n        etags: &[],\n",
    ] {
        assert!(operations.contains(expected), "{expected}\n\n{operations}");
    }
    let requests = made_of(&contract, &format!("{TYPESCRIPT_DIR}requests.ts"));
    for expected in [
        "export interface PostV1Workspaces201 {\n  operation: 'POST /v1/workspaces';\n  status: 201;\n  body: schemas.Given;\n  etag?: string;\n}",
        "export interface DeleteV1MembersId204 {\n  operation: 'DELETE /v1/members/{id}';\n  status: 204;\n  body: null;\n}",
    ] {
        assert!(requests.contains(expected), "{expected}\n\n{requests}");
    }
}

#[test]
fn arch_04_each_key_of_an_operation_or_an_answer_that_the_task_does_not_read_fails() {
    let cases = [
        (
            r##""openapi": "3.1.0","##,
            r##""openapi": "3.1.0", "info": {}, "webhooks": {},"##,
            "/ holds `webhooks`, which no type is made from",
        ),
        (
            r##""components": {"##,
            r##""components": { "securitySchemes": {}, "headers": {},"##,
            "/components holds `headers`, which no type is made from",
        ),
        (
            r##""x-permission": "members.read","##,
            r##""x-permission": "members.read", "operationId": "members", "summary": "S.", "description": "D.", "tags": ["members"], "security": [], "deprecated": true,"##,
            "/paths/~1v1~1members/get holds `deprecated`, which no type is made from",
        ),
        (
            GIVEN,
            r##""201": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Given" } } }, "links": {} }"##,
            "/paths/~1v1~1workspaces/post/responses/201 holds `links`, which no type is made from",
        ),
        (
            r##""204": { "description": "Removed." }"##,
            r##""204": { "$ref": "#/components/responses/Internal", "summary": "S." }"##,
            "/paths/~1v1~1members~1{id}/delete/responses/204 holds `summary`, which no type is made from",
        ),
        (
            r##""schema": { "$ref": "#/components/schemas/Given" } } }"##,
            r##""schema": { "$ref": "#/components/schemas/Given" }, "example": {} } }"##,
            "/paths/~1v1~1workspaces/post/responses/201/content/application~1json holds `example`, which no type is made from",
        ),
        (
            r##""schema": { "$ref": "#/components/schemas/SignIn" } } }"##,
            r##""schema": { "$ref": "#/components/schemas/SignIn" }, "encoding": {} } }"##,
            "/paths/~1v1~1workspaces/post/requestBody/content/application~1json holds `encoding`, which no type is made from",
        ),
        (
            r##""request.internal_error"], "type": "string" } }, "type": "object" }
      ] } } } }"##,
            r##""request.internal_error"], "type": "string" } }, "type": "object" }
      ] } } }, "links": {} }"##,
            "/paths/~1v1~1workspaces/post/responses/500 holds `links`, which no type is made from",
        ),
        (
            GIVEN,
            r##""201": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Given" } } }, "headers": { "ETag": { "schema": { "type": "integer" } } } }"##,
            "/paths/~1v1~1workspaces/post/responses/201/headers/ETag is no header of a text",
        ),
        (
            GIVEN,
            r##""201": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Given" } } }, "headers": { "ETag": { "required": true, "schema": { "type": "string" } } } }"##,
            "/paths/~1v1~1workspaces/post/responses/201/headers/ETag is no header of a text",
        ),
    ];
    assert_unread(&cases);
}

#[test]
fn arch_04_a_field_named_by_a_word_of_rust_is_written_raw_where_it_can_be() {
    for (name, ident) in [
        ("fn", "r#fn"),
        ("in", "r#in"),
        ("as", "r#as"),
        ("for", "r#for"),
        ("gen", "r#gen"),
        ("union", "union"),
    ] {
        let contract = forms().replace(r##""note": {"##, &format!(r##""{name}": {{"##));
        let schemas = made_of(&contract, &format!("{RUST_DIR}schemas.rs"));
        let expected = format!(
            "    /// `{name}`.\n    #[serde(default, skip_serializing_if = \"Option::is_none\")]\n    pub {ident}: Option<String>,"
        );
        assert!(schemas.contains(&expected), "{expected}\n\n{schemas}");
    }
    for name in ["self", "Self", "super", "crate", "_", "a-b", "1a", ""] {
        let contract = forms().replace(r##""note": {"##, &format!(r##""{name}": {{"##));
        let failed = files_of(&contract).expect_err("the name is no field's");
        assert_eq!(
            failed.to_string(),
            format!(
                "{CONTRACT}: /components/schemas/Member has the field `{name}`, which no field of Rust can be named"
            )
        );
    }
}

#[test]
fn arch_04_a_uuid_is_read_in_the_form_of_rfc_9562_alone() {
    for file in ["schemas.rs", "requests.rs", "frames.rs"] {
        let text = made_of(&forms(), &format!("{RUST_DIR}{file}"));
        assert!(!text.contains("use uuid::Uuid;"), "{text}");
    }
    let module = made_of(&forms(), &format!("{RUST_DIR}mod.rs"));
    for expected in [
        "pub struct Uuid(pub uuid::Uuid);",
        "        if text.len() == 36 {\n            uuid::Uuid::try_parse(text).ok().map(Self)\n        } else {\n            None\n        }",
    ] {
        assert!(module.contains(expected), "{expected}\n\n{module}");
    }
}

/// [`forms`] with two schemas that name no field and take any, `Batch`, the body of the request
/// of `POST /v1/workspaces`, and `Nothing`, the body of its answer 201, and, where `both`, with
/// `Batch` as the body of that answer too.
fn any_objects(both: bool) -> String {
    let answer = if both { "Batch" } else { "Nothing" };
    forms()
        .replacen(
            r##""Timestamp": {"##,
            r##""Batch": { "description": "Any.", "type": "object" }, "Nothing": { "type": "object" }, "Timestamp": {"##,
            1,
        )
        .replacen(
            r##""schema": { "$ref": "#/components/schemas/SignIn" }"##,
            r##""schema": { "$ref": "#/components/schemas/Batch" }"##,
            1,
        )
        .replacen(
            r##""schema": { "$ref": "#/components/schemas/Given" }"##,
            &format!(r##""schema": {{ "$ref": "#/components/schemas/{answer}" }}"##),
            1,
        )
}

#[test]
fn arch_04_a_requests_object_of_no_field_that_takes_any_keeps_each_field_that_the_window_gives() {
    let contract = any_objects(false);
    let schemas = made_of(&contract, &format!("{RUST_DIR}schemas.rs"));
    for expected in [
        "/// The schema `Batch`.\n#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]\n#[serde(transparent)]\npub struct Batch(pub Fields<Json>);",
        "/// The schema `Nothing`.\n#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]\npub struct Nothing {}",
    ] {
        assert!(schemas.contains(expected), "{expected}\n\n{schemas}");
    }
    let window = made_of(&contract, &format!("{TYPESCRIPT_DIR}schemas.ts"));
    for expected in [
        "/** The schema `Batch`. */\nexport type Batch = Record<string, unknown>;",
        "/** The schema `Nothing`. */\nexport type Nothing = Record<string, never>;",
    ] {
        assert!(window.contains(expected), "{expected}\n\n{window}");
    }
    let failed = files_of(&any_objects(true)).expect_err("one type can't be both");
    assert_eq!(
        failed.to_string(),
        format!(
            "{CONTRACT}: /components/schemas/Batch is a request's body and an answer's, and names no field and takes any, which one type can't hold for both"
        )
    );
}
