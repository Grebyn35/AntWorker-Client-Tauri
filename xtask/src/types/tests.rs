use std::fs;

mod forms;
mod passed;
mod requests;
mod typed;
mod walked;

use super::{RUST_DIR, TYPESCRIPT_DIR, check, files_of, run};
use crate::check_contract::CONTRACT;
use crate::fixture::{Tree, assert_failures};

/// A contract of each form that the types are made from, with the operations and the frames that
/// the plan of [`Tree::repository`] and its list of what the client leaves unused hold.
const FORMS: &str = r##"{
  "openapi": "3.1.0",
  "paths": {
    "/v1/members": {
      "get": {
        "x-access": "workspace",
        "x-permission": "members.read",
        "parameters": [
          { "in": "query", "name": "cursor", "schema": { "type": "string" } },
          { "explode": false, "in": "query", "name": "ids", "schema": { "items": { "format": "uuid", "type": "string" }, "type": "array" }, "style": "form" },
          { "in": "query", "name": "from", "schema": { "format": "date-time", "type": "string" } },
          { "in": "query", "name": "role", "schema": { "$ref": "#/components/schemas/Role" } },
          { "in": "header", "name": "traceparent", "schema": { "type": "string" } }
        ],
        "responses": {
          "200": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/List_Member" } } } },
          "404": { "content": { "application/problem+json": { "schema": { "allOf": [
            { "$ref": "#/components/schemas/Problem" },
            { "properties": { "code": { "enum": ["request.not_found"], "type": "string" } }, "type": "object" }
          ] } } } }
        }
      }
    },
    "/v1/members/{id}": {
      "delete": {
        "x-access": "workspace",
        "x-permission": "members.remove",
        "parameters": [
          { "in": "path", "name": "id", "required": true, "schema": { "$ref": "#/components/schemas/MemberId" } },
          { "in": "header", "name": "If-Match", "schema": { "type": "string" } }
        ],
        "responses": {
          "204": { "description": "Removed." },
          "403": { "content": { "application/problem+json": { "schema": { "allOf": [
            { "$ref": "#/components/schemas/Problem" },
            { "properties": { "code": { "enum": ["request.forbidden", "members.rank"], "type": "string" } }, "type": "object" }
          ] } } } }
        }
      }
    },
    "/v1/workspaces": {
      "get": {
        "x-access": "user",
        "responses": { "200": { "content": { "image/png": {}, "image/webp": {} } } }
      },
      "post": {
        "x-access": "user",
        "parameters": [
          { "in": "header", "name": "Idempotency-Key", "schema": { "type": "string" } }
        ],
        "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/SignIn" } } }, "required": true },
        "responses": {
          "201": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Given" } } } },
          "500": { "$ref": "#/components/responses/Internal" }
        }
      }
    }
  },
  "components": {
    "responses": {
      "Internal": { "content": { "application/problem+json": { "schema": { "allOf": [
        { "$ref": "#/components/schemas/Problem" },
        { "properties": { "code": { "enum": ["request.internal_error"], "type": "string" } }, "type": "object" }
      ] } } } }
    },
    "schemas": {
      "Added": { "allOf": [
        { "$ref": "#/components/schemas/Base" },
        { "properties": { "action": { "enum": ["thing.added"], "type": "string" } }, "type": "object" }
      ] },
      "Base": {
        "properties": { "action": { "type": "string" }, "at": { "$ref": "#/components/schemas/Timestamp" } },
        "required": ["action", "at"],
        "type": "object"
      },
      "Entry": { "description": "An entry.", "oneOf": [{ "$ref": "#/components/schemas/Added" }, { "$ref": "#/components/schemas/Removed" }] },
      "Frame": { "oneOf": [{ "$ref": "#/components/schemas/JoinedFrame" }, { "$ref": "#/components/schemas/LeftFrame" }] },
      "Given": {
        "properties": {
          "access_token": { "type": "string" },
          "device_tokens": { "items": { "type": "string" }, "type": "array" },
          "user_id": { "$ref": "#/components/schemas/MemberId" }
        },
        "required": ["user_id", "device_tokens"],
        "type": "object"
      },
      "Joined": { "properties": { "user_id": { "$ref": "#/components/schemas/MemberId" } }, "required": ["user_id"], "type": "object" },
      "JoinedFrame": {
        "properties": {
          "data": {
            "contentMediaType": "application/json",
            "contentSchema": {
              "properties": { "data": { "$ref": "#/components/schemas/Joined" }, "trace_id": { "type": ["string", "null"] } },
              "required": ["data", "trace_id"],
              "type": "object"
            },
            "type": "string"
          },
          "event": { "enum": ["member.joined"], "type": "string" },
          "id": { "format": "uuid", "type": "string" }
        },
        "required": ["event", "data", "id"],
        "type": "object",
        "x-event": "member.joined"
      },
      "LeftFrame": {
        "properties": {
          "data": {
            "contentMediaType": "application/json",
            "contentSchema": {
              "properties": { "data": { "$ref": "#/components/schemas/Joined" }, "trace_id": { "type": ["string", "null"] } },
              "required": ["data", "trace_id"],
              "type": "object"
            },
            "type": "string"
          },
          "event": { "enum": ["member.left"], "type": "string" }
        },
        "required": ["event", "data"],
        "type": "object",
        "x-event": "member.left"
      },
      "List_Member": {
        "properties": {
          "items": { "items": MEMBER, "type": "array" },
          "next_cursor": { "description": "The next page's.", "type": ["string", "null"] }
        },
        "required": ["items", "next_cursor"],
        "type": "object"
      },
      "Member": MEMBER,
      "MemberId": { "format": "uuid", "type": "string" },
      "Problem": {
        "properties": { "code": { "type": "string" }, "status": { "format": "int32", "minimum": 0, "type": "integer" } },
        "required": ["code", "status"],
        "type": "object"
      },
      "Removed": { "allOf": [
        { "$ref": "#/components/schemas/Base" },
        { "properties": { "action": { "enum": ["thing.removed"], "type": "string" } }, "type": "object" }
      ] },
      "Role": { "enum": ["owner", "member"], "type": "string" },
      "SignIn": {
        "properties": {
          "device_id": { "type": ["string", "null"] },
          "device_token": { "type": "string" },
          "email": { "type": "string" }
        },
        "required": ["email"],
        "type": "object"
      },
      "Timestamp": { "format": "date-time", "type": "string" }
    }
  }
}
"##;

/// The schema `Member` of [`FORMS`], which its page of a list writes out again.
const MEMBER: &str = r##"{
        "additionalProperties": false,
        "properties": {
          "avatar_url": { "description": "Its picture.", "type": "string" },
          "counts": { "additionalProperties": { "minimum": 0, "type": "integer" }, "type": "object" },
          "details": { "additionalProperties": {}, "propertyNames": { "type": "string" }, "type": "object" },
          "id": { "$ref": "#/components/schemas/MemberId" },
          "kind": { "enum": ["a.b", "c"], "type": "string" },
          "left_at": { "oneOf": [{ "$ref": "#/components/schemas/Timestamp", "description": "When." }, { "type": "null" }] },
          "note": { "maxLength": 10, "type": ["string", "null"] },
          "role": { "$ref": "#/components/schemas/Role" },
          "type": { "type": "boolean" }
        },
        "required": ["id", "role", "left_at", "counts", "details", "kind", "type"],
        "type": "object"
      }"##;

/// [`FORMS`] with its schema `Member` written out where it stands.
fn forms() -> String {
    FORMS.replace("MEMBER", MEMBER)
}

/// [`forms`] with `schemas`, each written as `"Name": { ... }, `, before `Timestamp`, and with the
/// schema `body` as the body of the request of `POST /v1/workspaces`.
fn with_body(schemas: &str, body: &str) -> String {
    forms()
        .replacen(
            r##""Timestamp": {"##,
            &format!(r##"{schemas}"Timestamp": {{"##),
            1,
        )
        .replacen(
            r##""schema": { "$ref": "#/components/schemas/SignIn" }"##,
            &format!(r##""schema": {{ "$ref": "#/components/schemas/{body}" }}"##),
            1,
        )
}

/// [`Tree::repository`], whose copy of the contract is [`forms`], with the types that `contract`
/// makes of it.
fn made() -> Tree {
    let tree = Tree::repository();
    tree.write(CONTRACT, &forms());
    run(tree.root(), &[]).expect("the task makes the types");
    tree
}

/// The text of the file at `path` that the task makes of `contract`.
fn made_of(contract: &str, path: &str) -> String {
    let files = files_of(contract).expect("the types are made");
    let (_, text) = files
        .into_iter()
        .find(|(made, _)| made == path)
        .expect("the file is made");
    text
}

/// The failure of [`check`] on the file at `path`, which holds other than what the task makes.
fn other(path: &str) -> String {
    format!("{path}: is not what `just contract` makes of the copy of the contract (ARCH-04)")
}

#[test]
fn arch_04_the_types_that_the_task_writes_pass() {
    assert_failures(&check(made().root()), &[]);
}

#[test]
fn arch_04_a_type_that_a_hand_edited_and_a_file_that_is_missing_fail() {
    let tree = made();
    tree.replace(
        "src/contract/schemas.ts",
        "avatar_url?: string;",
        "avatar_url?: string | null;",
    )
    .remove("src-tauri/src/contract/frames.rs");
    assert_failures(
        &check(tree.root()),
        &[
            &other("src-tauri/src/contract/frames.rs"),
            &other("src/contract/schemas.ts"),
        ],
    );
}

#[test]
fn arch_04_a_file_that_the_task_does_not_make_fails() {
    let tree = made();
    tree.write("src-tauri/src/contract/extra.rs", "")
        .write("src/contract/more/types.ts", "")
        .write("src/contracts/types.ts", "");
    assert_failures(
        &check(tree.root()),
        &[
            "src-tauri/src/contract/extra.rs: is no file that `just contract` makes of the copy of the contract (ARCH-04)",
            "src/contract/more/types.ts: is no file that `just contract` makes of the copy of the contract (ARCH-04)",
        ],
    );
}

#[test]
fn arch_04_types_that_are_behind_the_copy_fail() {
    let tree = made();
    tree.replace(
        CONTRACT,
        r##"["owner", "member"]"##,
        r##"["owner", "admin", "member"]"##,
    );
    assert_failures(
        &check(tree.root()),
        &[
            &other("src-tauri/src/contract/schemas.rs"),
            &other("src/contract/schemas.ts"),
        ],
    );
}

#[test]
fn arch_04_the_task_takes_a_file_as_the_copy_once_it_makes_the_types_of_it() {
    let tree = Tree::repository();
    let unread = forms().replace(r##""format": "uuid""##, r##""format": "email""##);
    let newer = forms().replace(
        r##""request.forbidden", "members.rank""##,
        r##""request.forbidden""##,
    );
    tree.write("unread.json", &unread)
        .write("newer.json", &newer);
    let path = |name: &str| tree.root().join(name).to_string_lossy().into_owned();
    let before = fs::read_to_string(tree.root().join(CONTRACT)).expect("the copy is read");
    assert_eq!(
        run(tree.root(), &[path("unread.json")]),
        Err(format!(
            "{}: /components/schemas/MemberId is a text of the format `email`",
            path("unread.json")
        )),
    );
    assert_eq!(
        fs::read_to_string(tree.root().join(CONTRACT)).expect("the copy is read"),
        before
    );
    assert_eq!(run(tree.root(), &[path("newer.json")]), Ok(()));
    assert_eq!(
        fs::read_to_string(tree.root().join(CONTRACT)).expect("the copy is read"),
        newer
    );
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn arch_04_the_task_fails_with_what_the_check_of_the_coverage_finds() {
    let tree = Tree::repository();
    tree.write(CONTRACT, &forms())
        .replace("docs/plan.md", "`GET /v1/workspaces`", "");
    let failed = run(tree.root(), &[]).expect_err("the coverage fails");
    assert!(
        failed.contains("`check-contract` names what of the copy no area holds"),
        "{failed}"
    );
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn arch_04_each_form_that_the_task_does_not_read_fails() {
    let cases = [
        (
            r##""type": "boolean""##,
            r##""type": "boolean", "const": true"##,
            NO_PAGE,
        ),
        (
            r##""Role": { "enum""##,
            r##""Role": { "anyOf": [], "enum""##,
            "/components/schemas/Role holds `anyOf`, which no type is made from",
        ),
        (
            r##""type": ["string", "null"] } },"##,
            r##""type": ["string", "integer"] } },"##,
            "/components/schemas/JoinedFrame/properties/data/contentSchema/properties/trace_id has a `type` of other than one type and `null`",
        ),
        (
            r##""x-access": "user","##,
            r##""x-access": "anyone","##,
            "/paths/~1v1~1workspaces/get has an `x-access` of none of [\"public\", \"user\", \"workspace\", \"superadmin\"]",
        ),
        (
            r##""/v1/workspaces": {"##,
            r##""/v1/workspaces": { "parameters": [],"##,
            "/paths/~1v1~1workspaces holds `parameters`, which is no method",
        ),
        (
            r##""204": { "description": "Removed." }"##,
            r##""204": { "description": "Removed." }, "409": { "description": "Taken." }"##,
            "/paths/~1v1~1members~1{id}/delete/responses/409 is no problem of `allOf` a reference to `Problem` and a `code` of an `enum`",
        ),
        (
            r##""contentMediaType": "application/json",
            "contentSchema": {
              "properties": { "data": { "$ref": "#/components/schemas/Joined" }, "trace_id": { "type": ["string", "null"] } },
              "required": ["data", "trace_id"],
              "type": "object"
            },
            "type": "string"
          },
          "event": { "enum": ["member.left"]"##,
            r##""type": "string"
          },
          "event": { "enum": ["member.left"]"##,
            "/components/schemas/LeftFrame is no frame of `event`, `data` of the `contentMediaType` `application/json` and a `contentSchema` of `data` and `trace_id`, and `id`",
        ),
        (
            r##"{ "$ref": "#/components/schemas/Removed" }] }"##,
            r##"{ "$ref": "#/components/schemas/Added" }] }"##,
            "/components/schemas/Entry has no field that each member requires with another one value",
        ),
    ];
    assert_unread(&cases);
}

/// Why the page of `Member` in [`forms`] fails, where a case makes it no page that the task reads.
const NO_PAGE: &str = "/components/schemas/List_Member is no object of `items`, each the schema `Member`, and `next_cursor`, a text or null";

/// Asserts that the contract that each case makes of [`forms`], by replacing its first text with
/// its second once, fails the task with its third.
fn assert_unread(cases: &[(&str, &str, &str)]) {
    for (old, new, expected) in cases {
        assert_unread_of(&forms().replacen(old, new, 1), expected);
    }
}

/// Asserts that the contract that each case makes of [`forms`], by replacing each place of its
/// first text with its second, as of a form that the schema `Member` and its page both hold,
/// fails the task with its third.
fn assert_unread_everywhere(cases: &[(&str, &str, &str)]) {
    for (old, new, expected) in cases {
        assert_unread_of(&forms().replace(old, new), expected);
    }
}

/// Asserts that `contract`, which a case made of [`forms`], fails the task with `expected`.
fn assert_unread_of(contract: &str, expected: &str) {
    assert_ne!(contract, forms(), "{expected}");
    let failed = files_of(contract).expect_err("the form is not read");
    assert_eq!(failed.to_string(), format!("{CONTRACT}: {expected}"));
}

#[test]
fn arch_04_the_shells_types_read_each_form() {
    let schemas = made_of(&forms(), &format!("{RUST_DIR}schemas.rs"));
    for expected in [
        "use super::{Fields, Json, NonNegative32, NonNegative64, Secret, Uuid};",
        "    #[serde(default, deserialize_with = \"super::some\")]\n    #[serde(skip_serializing_if = \"Option::is_none\")]\n    pub avatar_url: Option<String>,",
        "    pub counts: Fields<NonNegative64>,",
        "    pub details: Fields<Json>,",
        "    pub kind: MemberKind,",
        "    #[serde(deserialize_with = \"Option::deserialize\")]\n    pub left_at: Option<Timestamp>,",
        "    #[serde(default, skip_serializing_if = \"Option::is_none\")]\n    pub note: Option<String>,",
        "    pub r#type: bool,",
        "pub enum MemberKind {\n    /// `a.b`.\n    #[serde(rename = \"a.b\")]\n    AB,",
        "pub struct Added {\n    /// `at`.\n    pub at: Timestamp,\n}",
        "#[serde(remote = \"Self\", tag = \"action\")]\npub enum Entry {\n    /// `thing.added`.\n    #[serde(rename = \"thing.added\")]\n    #[serde(deserialize_with = \"super::object\")]\n    ThingAdded(Added),",
        "impl<'de> Deserialize<'de> for Entry {\n    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {\n        super::union(deserializer, Self::deserialize)\n    }\n}",
        "#[serde(transparent)]\npub struct MemberId(pub Uuid);",
        "pub struct Timestamp(#[serde(with = \"time::serde::rfc3339\")] pub OffsetDateTime);",
    ] {
        assert!(schemas.contains(expected), "{expected}\n\n{schemas}");
    }
    assert!(!schemas.contains("List_Member"), "{schemas}");
    let frames = made_of(&forms(), &format!("{RUST_DIR}frames.rs"));
    for expected in [
        "    #[serde(rename = \"member.joined\")]\n    #[serde(deserialize_with = \"super::object\")]\n    MemberJoined(JoinedFrame),",
        "pub struct JoinedFrame {\n    /// `id`.\n    pub id: Uuid,\n    /// The `data` of its `data`.\n    pub data: schemas::Joined,",
        "pub struct LeftFrame {\n    /// The `data` of its `data`.",
    ] {
        assert!(frames.contains(expected), "{expected}\n\n{frames}");
    }
    let operations = made_of(&forms(), &format!("{RUST_DIR}operations.rs"));
    for expected in [
        "pub const OPERATIONS: [Operation; 4] = [",
        "        name: \"DELETE /v1/members/{id}\",\n        method: Method::Delete,\n        path: \"/v1/members/{id}\",\n        access: OperationAccess::Workspace,\n        idempotency_key: false,\n        content_disposition: false,\n        download: false,\n        body: &[],\n        successes: &[204],\n        media: &[],\n        etags: &[],\n        refusals: &[(403, \"request.forbidden\"), (403, \"members.rank\")],",
        "        media: &[(200, \"image/png\"), (200, \"image/webp\")],",
        "        idempotency_key: true,\n        content_disposition: false,\n        download: false,\n        body: &[\"application/json\"],\n        successes: &[201],",
        "        refusals: &[(500, \"request.internal_error\")],",
    ] {
        assert!(operations.contains(expected), "{expected}\n\n{operations}");
    }
}

#[test]
fn arch_04_the_windows_types_read_each_form() {
    let schemas = made_of(&forms(), &format!("{TYPESCRIPT_DIR}schemas.ts"));
    for expected in [
        "export interface Member {\n  avatar_url?: string;\n  counts: Record<string, number>;\n  details: Record<string, unknown>;\n  id: MemberId;\n  kind: 'a.b' | 'c';\n  left_at: Timestamp | null;\n  note?: string;\n  role: Role;\n  type: boolean;\n}",
        "export type Entry = Added | Removed;",
        "export interface Added {\n  action: 'thing.added';\n  at: Timestamp;\n}",
        "export type MemberId = string;",
        "export type Role = 'owner' | 'member';",
    ] {
        assert!(schemas.contains(expected), "{expected}\n\n{schemas}");
    }
    let frames = made_of(&forms(), &format!("{TYPESCRIPT_DIR}frames.ts"));
    for expected in [
        "export type Frame = JoinedFrame | LeftFrame;",
        "export interface JoinedFrame {\n  event: 'member.joined';\n  id: string;\n  data: schemas.Joined;\n  trace_id: string | null;\n}",
        "export interface LeftFrame {\n  event: 'member.left';\n  data: schemas.Joined;",
    ] {
        assert!(frames.contains(expected), "{expected}\n\n{frames}");
    }
    let operations = made_of(&forms(), &format!("{TYPESCRIPT_DIR}operations.ts"));
    for expected in [
        "export type Permission = 'members.read' | 'members.remove';",
        "  'GET /v1/members': {\n    access: 'workspace',\n    permission: 'members.read',\n    refusals: [[404, 'request.not_found']],\n  },",
        "  'DELETE /v1/members/{id}': {\n    access: 'workspace',\n    permission: 'members.remove',\n    refusals: [\n      [403, 'request.forbidden'],\n      [403, 'members.rank'],\n    ],\n  },",
        "  'GET /v1/workspaces': {\n    access: 'user',\n    permission: null,\n    refusals: [],\n  },",
        "  'POST /v1/workspaces': {\n    access: 'user',\n    permission: null,\n    refusals: [[500, 'request.internal_error']],\n  },",
    ] {
        assert!(operations.contains(expected), "{expected}\n\n{operations}");
    }
}
