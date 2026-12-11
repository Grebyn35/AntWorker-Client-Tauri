//! The tests of the types of the requests that the window sends, and of the fields that the
//! shell alone holds.

use super::{assert_unread, forms, made_of};
use crate::types::{RUST_DIR, TYPESCRIPT_DIR};

#[test]
fn arch_04_each_form_of_a_request_that_the_task_does_not_read_fails() {
    let cases = [
        (
            r##"{ "in": "header", "name": "traceparent""##,
            r##"{ "in": "cookie", "name": "traceparent""##,
            "/paths/~1v1~1members/get/parameters/4 is in none of the path, the query and a header",
        ),
        (
            r##"{ "explode": false, "in": "query", "name": "ids""##,
            r##"{ "in": "query", "name": "ids""##,
            "/paths/~1v1~1members/get/parameters/1 is no array of the query of the `style` `form` without `explode`, and has either",
        ),
        (
            r##"{ "in": "path", "name": "id", "required": true,"##,
            r##"{ "in": "query", "name": "id", "required": true,"##,
            "/paths/~1v1~1members~1{id}/delete names `id` in its path, and has no parameter of the path of that name",
        ),
        (
            r##"{ "in": "header", "name": "If-Match""##,
            r##"{ "in": "header", "name": "Range""##,
            "/paths/~1v1~1members~1{id}/delete takes the header `Range`, which the window's request doesn't hold",
        ),
        (
            r##"} } }, "required": true },"##,
            r##"} } } },"##,
            "/paths/~1v1~1workspaces/post/requestBody is a body that the operation doesn't require",
        ),
        (
            r##""required": ["email"],"##,
            r##""required": ["email", "device_id"],"##,
            "/components/schemas/SignIn requires `device_id`, which the shell alone holds, in a request's body",
        ),
        (
            r##""schema": { "$ref": "#/components/schemas/SignIn" }"##,
            r##""schema": { "$ref": "#/components/schemas/Given" }"##,
            "/components/schemas/Given is a request's body and an answer's, and holds a field that the shell alone holds",
        ),
        (
            r##""access_token": { "type": "string" }"##,
            r##""access_token": { "type": "integer" }"##,
            "/components/schemas/Given holds a secret that is no text or list of texts",
        ),
    ];
    assert_unread(&cases);
}

#[test]
fn arch_04_the_shells_requests_read_each_form() {
    let requests = made_of(&forms(), &format!("{RUST_DIR}requests.rs"));
    for expected in [
        "use uuid::Uuid;\n\nuse super::{Time, schemas};",
        "    /// `DELETE /v1/members/{id}`.\n    #[serde(rename = \"DELETE /v1/members/{id}\")]\n    DeleteV1MembersId {\n        /// The parameters of its path.\n        path: DeleteV1MembersIdPath,\n        /// The `etag` that its header `If-Match` carries.\n        #[serde(default, deserialize_with = \"super::some\")]\n        #[serde(skip_serializing_if = \"Option::is_none\")]\n        if_match: Option<String>,\n    },",
        "    GetV1Members {\n        /// The parameters of its query.\n        #[serde(default, deserialize_with = \"super::some\")]\n        #[serde(skip_serializing_if = \"Option::is_none\")]\n        query: Option<GetV1MembersQuery>,\n    },",
        "    PostV1Workspaces {\n        /// Its body.\n        body: schemas::SignIn,\n    },",
        "pub struct DeleteV1MembersIdPath {\n    /// `id`.\n    pub id: schemas::MemberId,\n}",
        "    #[serde(default, deserialize_with = \"super::some\")]\n    #[serde(skip_serializing_if = \"Option::is_none\")]\n    pub ids: Option<Vec<Uuid>>,",
        "    pub from: Option<Time>,",
        "    pub role: Option<schemas::Role>,",
        "    /// `schemas::List<schemas::Member>`.\n    ListMember(schemas::List<schemas::Member>),",
        "const ANSWERS: [(&str, u16, Reader); 3] = [\n    (\"DELETE /v1/members/{id}\", 204, none),\n    (\"GET /v1/members\", 200, list_member),\n    (\"POST /v1/workspaces\", 201, given),\n];",
        "fn list_member(body: &[u8]) -> serde_json::Result<AnswerBody> {\n    json(body).map(AnswerBody::ListMember)\n}",
    ] {
        assert!(requests.contains(expected), "{expected}\n\n{requests}");
    }
    assert!(!requests.contains("GetV1Workspaces"), "{requests}");
    assert!(!requests.contains("traceparent"), "{requests}");
}

#[test]
fn arch_04_the_windows_requests_read_each_form() {
    let requests = made_of(&forms(), &format!("{TYPESCRIPT_DIR}requests.ts"));
    for expected in [
        "export interface DeleteV1MembersIdPath {\n  id: schemas.MemberId;\n}",
        "export interface DeleteV1MembersId {\n  operation: 'DELETE /v1/members/{id}';\n  path: DeleteV1MembersIdPath;\n  if_match?: string;\n}",
        "export interface DeleteV1MembersId204 {\n  operation: 'DELETE /v1/members/{id}';\n  status: 204;\n  body: null;\n}",
        "export interface GetV1MembersQuery {\n  cursor?: string;\n  ids?: string[];\n  from?: string;\n  role?: schemas.Role;\n}",
        "export interface GetV1Members {\n  operation: 'GET /v1/members';\n  query?: GetV1MembersQuery;\n}",
        "export interface GetV1Members200 {\n  operation: 'GET /v1/members';\n  status: 200;\n  body: schemas.List<schemas.Member>;\n}",
        "export interface PostV1Workspaces {\n  operation: 'POST /v1/workspaces';\n  body: schemas.SignIn;\n}",
        "export type OperationRequest = DeleteV1MembersId | GetV1Members | PostV1Workspaces;",
        "export type OperationAnswer = DeleteV1MembersId204 | GetV1Members200 | PostV1Workspaces201;",
    ] {
        assert!(requests.contains(expected), "{expected}\n\n{requests}");
    }
    assert!(!requests.contains("GetV1Workspaces"), "{requests}");
}

#[test]
fn sec_01_a_secret_is_held_in_the_type_that_clears_its_memory() {
    let schemas = made_of(&forms(), &format!("{RUST_DIR}schemas.rs"));
    for expected in [
        "    pub access_token: Option<Secret>,",
        "    pub device_tokens: Vec<Secret>,",
        "    pub device_token: Option<Secret>,",
    ] {
        assert!(schemas.contains(expected), "{expected}\n\n{schemas}");
    }
    let module = made_of(&forms(), &format!("{RUST_DIR}mod.rs"));
    for expected in [
        "pub struct Secret(Zeroizing<String>);",
        "impl fmt::Debug for Secret {\n    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {\n        formatter.write_str(\"Secret\")\n    }\n}",
    ] {
        assert!(module.contains(expected), "{expected}\n\n{module}");
    }
    assert!(!module.contains("impl Serialize for Secret"), "{module}");
}

#[test]
fn sec_02_the_window_gets_no_secret_and_gives_no_field_of_the_device() {
    let schemas = made_of(&forms(), &format!("{RUST_DIR}schemas.rs"));
    for expected in [
        "#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct Given {\n    /// `access_token`.\n    #[serde(default, deserialize_with = \"super::some\")]\n    #[serde(skip_serializing)]\n    pub access_token: Option<Secret>,\n    /// `device_tokens`.\n    #[serde(skip_serializing)]\n    pub device_tokens: Vec<Secret>,",
        "    /// `device_id`.\n    #[serde(skip_deserializing)]\n    #[serde(skip_serializing_if = \"Option::is_none\")]\n    pub device_id: Option<String>,",
        "    /// `device_token`.\n    #[serde(skip_deserializing, serialize_with = \"super::expose\")]\n    #[serde(skip_serializing_if = \"Option::is_none\")]\n    pub device_token: Option<Secret>,",
    ] {
        assert!(schemas.contains(expected), "{expected}\n\n{schemas}");
    }
    let window = made_of(&forms(), &format!("{TYPESCRIPT_DIR}schemas.ts"));
    for expected in [
        "export interface Given {\n  user_id: MemberId;\n}",
        "export interface SignIn {\n  email: string;\n}",
    ] {
        assert!(window.contains(expected), "{expected}\n\n{window}");
    }
}
