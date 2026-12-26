//! The tests of the types of the requests that the window sends, and of the fields that the
//! shell alone holds.

use super::{assert_unread, assert_unread_of, forms, made_of, with_body};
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
        "use serde::{Deserialize, Serialize};\n\nuse super::{Time, Uuid, from_json, schemas};",
        "    /// `DELETE /v1/members/{id}`.\n    #[serde(rename = \"DELETE /v1/members/{id}\")]\n    DeleteV1MembersId {\n        /// The parameters of its path.\n        #[serde(deserialize_with = \"super::object\")]\n        path: DeleteV1MembersIdPath,\n        /// The `etag` that its header `If-Match` carries.\n        #[serde(default, deserialize_with = \"super::some\")]\n        #[serde(skip_serializing_if = \"Option::is_none\")]\n        if_match: Option<String>,\n    },",
        "    GetV1Members {\n        /// The parameters of its query.\n        #[serde(default, deserialize_with = \"super::some\")]\n        #[serde(skip_serializing_if = \"Option::is_none\")]\n        query: Option<GetV1MembersQuery>,\n    },",
        "    PostV1Workspaces {\n        /// Its body.\n        #[serde(deserialize_with = \"super::object\")]\n        body: schemas::SignIn,\n    },",
        "pub struct DeleteV1MembersIdPath {\n    /// `id`.\n    pub id: schemas::MemberId,\n}",
        "    #[serde(default, deserialize_with = \"super::some\")]\n    #[serde(skip_serializing_if = \"Option::is_none\")]\n    pub ids: Option<Vec<Uuid>>,",
        "    pub from: Option<Time>,",
        "    pub role: Option<schemas::Role>,",
        "    /// `schemas::List<schemas::Member>`.\n    ListMember(schemas::List<schemas::Member>),",
        "const ANSWERS: [(&str, u16, Reader); 3] = [\n    (\"DELETE /v1/members/{id}\", 204, none),\n    (\"GET /v1/members\", 200, list_member),\n    (\"POST /v1/workspaces\", 201, given),\n];",
        "fn list_member(body: &[u8]) -> serde_json::Result<AnswerBody> {\n    from_json(body).map(AnswerBody::ListMember)\n}",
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

/// [`forms`] with an upload to a member's files, whose request takes the headers of the sender's.
fn with_an_upload() -> String {
    forms().replacen(
        r##""/v1/workspaces": {"##,
        r##""/v1/members/{id}/files": {
      "post": {
        "x-access": "workspace",
        "x-permission": "members.read",
        "parameters": [
          { "in": "path", "name": "id", "required": true, "schema": { "$ref": "#/components/schemas/MemberId" } },
          { "in": "query", "name": "role", "schema": { "$ref": "#/components/schemas/Role" } },
          { "in": "header", "name": "Content-Disposition", "required": true, "schema": { "type": "string" } },
          { "in": "header", "name": "Idempotency-Key", "schema": { "type": "string" } }
        ],
        "requestBody": { "content": { "application/octet-stream": {} }, "required": true },
        "responses": { "201": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Given" } } } } }
      }
    },
    "/v1/workspaces": {"##,
        1,
    )
}

#[test]
fn arch_04_an_upload_is_a_request_of_its_own_kind_with_no_body_in_both_halves() {
    let contract = with_an_upload();
    assert_ne!(contract, forms());
    let shell = made_of(&contract, &format!("{RUST_DIR}requests.rs"));
    for expected in [
        "pub enum UploadRequest {\n    /// `POST /v1/members/{id}/files`.\n    #[serde(rename = \"POST /v1/members/{id}/files\")]\n    PostV1MembersIdFiles {\n        /// The parameters of its path.\n        #[serde(deserialize_with = \"super::object\")]\n        path: PostV1MembersIdFilesPath,\n        /// The parameters of its query.\n        #[serde(default, deserialize_with = \"super::some\")]\n        #[serde(skip_serializing_if = \"Option::is_none\")]\n        query: Option<PostV1MembersIdFilesQuery>,\n    },\n}",
        "    (\"POST /v1/members/{id}/files\", 201, given),",
    ] {
        assert!(shell.contains(expected), "{expected}\n\n{shell}");
    }
    let operations = made_of(&contract, &format!("{RUST_DIR}operations.rs"));
    let named = "        idempotency_key: true,\n        content_disposition: true,\n        download: false,\n        body: &[\"application/octet-stream\"],";
    assert!(operations.contains(named), "{operations}");
    let window = made_of(&contract, &format!("{TYPESCRIPT_DIR}requests.ts"));
    for expected in [
        "export interface PostV1MembersIdFiles {\n  operation: 'POST /v1/members/{id}/files';\n  path: PostV1MembersIdFilesPath;\n  query?: PostV1MembersIdFilesQuery;\n}",
        "export type UploadRequest = PostV1MembersIdFiles;",
        "export type OperationRequest = DeleteV1MembersId | GetV1Members | PostV1Workspaces;",
        "export interface PostV1MembersIdFiles201 {",
    ] {
        assert!(window.contains(expected), "{expected}\n\n{window}");
    }
    let without = made_of(&forms(), &format!("{TYPESCRIPT_DIR}requests.ts"));
    assert!(
        without.contains("export type UploadRequest = never;"),
        "{without}"
    );
    let shells = made_of(&forms(), &format!("{RUST_DIR}requests.rs"));
    assert!(!shells.contains("UploadRequest"), "{shells}");
}

#[test]
fn arch_04_an_upload_that_takes_another_header_makes_no_types() {
    let other = with_an_upload().replacen(
        r##""name": "Idempotency-Key", "schema": { "type": "string" } }
        ],
        "requestBody": { "content": { "application/octet-stream""##,
        r##""name": "X-Other", "schema": { "type": "string" } }
        ],
        "requestBody": { "content": { "application/octet-stream""##,
        1,
    );
    assert_unread_of(
        &other,
        "/paths/~1v1~1members~1{id}~1files/post takes the header `X-Other`, which the window's request doesn't hold",
    );
}

/// [`forms`] with a download of a member's file, whose request takes the headers of the sender's and
/// the parameters that sign its address.
fn with_a_download() -> String {
    forms().replacen(
        r##""/v1/workspaces": {"##,
        r##""/v1/members/{id}/content": {
      "get": {
        "x-access": "workspace",
        "x-permission": "members.read",
        "parameters": [
          { "in": "path", "name": "id", "required": true, "schema": { "$ref": "#/components/schemas/MemberId" } },
          { "in": "header", "name": "Range", "schema": { "type": "string" } },
          { "in": "header", "name": "If-Range", "schema": { "type": "string" } },
          { "in": "query", "name": "expires", "schema": { "type": "integer", "format": "int64" } },
          { "in": "query", "name": "session", "schema": { "type": "string" } },
          { "in": "query", "name": "signature", "schema": { "type": "string" } }
        ],
        "responses": { "200": { "content": { "text/csv": {}, "text/plain": {} } } }
      }
    },
    "/v1/workspaces": {"##,
        1,
    )
}

#[test]
fn arch_04_a_download_is_a_request_of_its_own_kind_of_no_signed_address_and_no_answer_in_both_halves()
 {
    let contract = with_a_download();
    assert_ne!(contract, forms());
    let shell = made_of(&contract, &format!("{RUST_DIR}requests.rs"));
    let expected = "pub enum DownloadRequest {\n    /// `GET /v1/members/{id}/content`.\n    #[serde(rename = \"GET /v1/members/{id}/content\")]\n    GetV1MembersIdContent {\n        /// The parameters of its path.\n        #[serde(deserialize_with = \"super::object\")]\n        path: GetV1MembersIdContentPath,\n    },\n}";
    assert!(shell.contains(expected), "{expected}\n\n{shell}");
    assert!(
        !shell.contains("(\"GET /v1/members/{id}/content\""),
        "{shell}"
    );
    let operations = made_of(&contract, &format!("{RUST_DIR}operations.rs"));
    let entry = "        path: \"/v1/members/{id}/content\",\n        access: OperationAccess::Workspace,\n        idempotency_key: false,\n        content_disposition: false,\n        download: true,";
    assert!(operations.contains(entry), "{operations}");
    assert_eq!(operations.matches("        download: true,").count(), 1);
    let window = made_of(&contract, &format!("{TYPESCRIPT_DIR}requests.ts"));
    for expected in [
        "export interface GetV1MembersIdContent {\n  operation: 'GET /v1/members/{id}/content';\n  path: GetV1MembersIdContentPath;\n}",
        "export type DownloadRequest = GetV1MembersIdContent;",
    ] {
        assert!(window.contains(expected), "{expected}\n\n{window}");
    }
    let without = made_of(&forms(), &format!("{TYPESCRIPT_DIR}requests.ts"));
    assert!(
        without.contains("export type DownloadRequest = never;"),
        "{without}"
    );
}

#[test]
fn arch_04_bytes_that_anyone_may_read_or_that_come_whole_alone_make_no_download() {
    for (part, other) in [
        (
            r##""x-access": "workspace",
        "x-permission": "members.read",
        "parameters": [
          { "in": "path", "name": "id", "required": true, "schema": { "$ref": "#/components/schemas/MemberId" } },
          { "in": "header", "name": "Range""##,
            r##""x-access": "public",
        "parameters": [
          { "in": "path", "name": "id", "required": true, "schema": { "$ref": "#/components/schemas/MemberId" } },
          { "in": "header", "name": "Range""##,
        ),
        (r##""name": "Range""##, r##""name": "X-Other""##),
    ] {
        let contract = with_a_download().replacen(part, other, 1);
        assert_ne!(contract, with_a_download());
        let shell = made_of(&contract, &format!("{RUST_DIR}requests.rs"));
        assert!(!shell.contains("DownloadRequest"), "{shell}");
    }
}

#[test]
fn arch_04_a_download_that_takes_another_header_makes_no_types() {
    let other = with_a_download().replacen(r##""name": "If-Range""##, r##""name": "X-Other""##, 1);
    assert_unread_of(
        &other,
        "/paths/~1v1~1members~1{id}~1content/get takes the header `X-Other`, which the window's request doesn't hold",
    );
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
        "    /// `device_id`.\n    #[serde(default, deserialize_with = \"super::passed_over\")]\n    #[serde(skip_serializing_if = \"Option::is_none\")]\n    pub device_id: Option<String>,",
        "    /// `device_token`.\n    #[serde(default, deserialize_with = \"super::passed_over\")]\n    #[serde(serialize_with = \"super::expose\")]\n    #[serde(skip_serializing_if = \"Option::is_none\")]\n    pub device_token: Option<Secret>,",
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

#[test]
fn sec_02_an_answer_that_names_a_token_under_a_name_that_the_shell_isnt_told_of_makes_no_types() {
    let held = r##""access_token": { "type": "string" }"##;
    for name in ["stream_token", "tokens_of_a_link", "token_expires_at_hint"] {
        let with_it = format!("{held}, \"{name}\": {{ \"type\": \"string\" }}");
        let expected = format!(
            "/components/schemas/Given holds `{name}`, named as a token, which the window would get: the shell alone holds the fields of `SECRETS` in `xtask/src/types/held.rs` (SEC-02)"
        );
        assert_unread(&[(held, &with_it, &expected)]);
    }

    // What a frame carries is the window's as well.
    assert_unread(&[(
        r##""user_id": { "$ref": "#/components/schemas/MemberId" } }, "required": ["user_id"]"##,
        r##""user_id": { "$ref": "#/components/schemas/MemberId" }, "stream_token": { "type": "string" } }, "required": ["user_id"]"##,
        "/components/schemas/Joined holds `stream_token`, named as a token, which the window would get: the shell alone holds the fields of `SECRETS` in `xtask/src/types/held.rs` (SEC-02)",
    )]);

    // The time of a token's end is none.
    let with_its_end = forms().replacen(
        held,
        r##""access_token": { "type": "string" }, "access_token_expires_at": { "type": "string" }"##,
        1,
    );
    let window = made_of(&with_its_end, &format!("{TYPESCRIPT_DIR}schemas.ts"));
    assert!(
        window.contains("access_token_expires_at?: string;"),
        "{window}"
    );
}

#[test]
fn arch_04_a_request_refuses_a_field_that_its_closed_body_or_its_parameters_do_not_name() {
    let closed = forms().replacen(
        r##""required": ["email"],"##,
        r##""additionalProperties": false, "required": ["email"],"##,
        1,
    );
    let schemas = made_of(&closed, &format!("{RUST_DIR}schemas.rs"));
    for expected in [
        "#[derive(Debug, Clone, Serialize, Deserialize)]\n#[serde(deny_unknown_fields)]\npub struct SignIn {",
        "#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]\npub struct Member {",
        "#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct Given {",
    ] {
        assert!(schemas.contains(expected), "{expected}\n\n{schemas}");
    }
    let open = made_of(&forms(), &format!("{RUST_DIR}schemas.rs"));
    assert!(
        open.contains("#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct SignIn {"),
        "{open}"
    );
    let requests = made_of(&forms(), &format!("{RUST_DIR}requests.rs"));
    for expected in [
        "#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]\n#[serde(deny_unknown_fields)]\npub struct DeleteV1MembersIdPath {",
        "#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]\n#[serde(deny_unknown_fields)]\npub struct GetV1MembersQuery {",
    ] {
        assert!(requests.contains(expected), "{expected}\n\n{requests}");
    }
    let both = with_body("", "Joined").replacen(
        r##""Joined": { "properties""##,
        r##""Joined": { "additionalProperties": false, "properties""##,
        1,
    );
    assert_unread_of(
        &both,
        "/components/schemas/Joined is a request's body and an answer's, and takes no field that it doesn't name, which one type can't hold for both",
    );
}
