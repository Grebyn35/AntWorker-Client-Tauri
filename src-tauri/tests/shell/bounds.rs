//! An integer of an answer that the format of its schema bounds: a problem's `status`, of the
//! `format` `int32` and a `minimum` of 0, and an export's `size_bytes`, of the `format` `int64`
//! and a `minimum` of 0, which an answer gives at and past each bound (SHELL-023).

use serde_json::{Value, json};
use test_support::{Reply, problem_body};

use crate::support::{CHANGE_ROLE, change_role, started};

const EXPORT: &str = "GET /v1/users/me/exports/{export_id}";

/// An export's ID.
const EXPORT_ID: &str = "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f";

/// An export that is ready, whose archive holds `size_bytes` bytes.
fn export(size_bytes: &Value) -> Value {
    let time = "2026-12-11T10:00:00Z";
    json!({
        "id": EXPORT_ID,
        "state": "ready",
        "created_at": time,
        "expires_at": time,
        "ready_at": time,
        "size_bytes": size_bytes,
    })
}

#[test]
fn shell_023_an_integer_past_the_bound_of_its_format_is_undocumented() {
    let started = started();
    let mut ended = Vec::new();
    let mut exported = Vec::new();

    for status in [
        json!(2_147_483_647_i64),
        json!(2_147_483_648_i64),
        json!(-1),
    ] {
        let mut problem = problem_body(400, "request.invalid_body");
        problem["status"] = status;
        started.api.reply(
            CHANGE_ROLE,
            Reply::undocumented(
                400,
                "application/problem+json",
                problem.to_string().into_bytes(),
            ),
        );
        ended.push(
            started
                .send(change_role("admin"))
                .map_err(|failure| failure["kind"].clone()),
        );
    }
    let request = json!({ "operation": EXPORT, "path": { "export_id": EXPORT_ID } });
    for size_bytes in [
        json!(9_223_372_036_854_775_807_i64),
        json!(9_223_372_036_854_775_808_u64),
        json!(-1),
    ] {
        started.api.reply(
            EXPORT,
            Reply::undocumented(
                200,
                "application/json",
                export(&size_bytes).to_string().into_bytes(),
            ),
        );
        exported.push(
            started
                .send(request.clone())
                .map(|answer| answer["body"]["size_bytes"].clone())
                .map_err(|failure| failure["kind"].clone()),
        );
    }

    assert_eq!(
        ended,
        [
            Err(json!("refusal")),
            Err(json!("undocumented")),
            Err(json!("undocumented"))
        ]
    );
    assert_eq!(
        exported,
        [
            Ok(json!(9_223_372_036_854_775_807_i64)),
            Err(json!("undocumented")),
            Err(json!("undocumented"))
        ]
    );
}
