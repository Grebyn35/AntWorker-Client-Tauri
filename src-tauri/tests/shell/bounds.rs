//! An integer of an answer that the format of its schema bounds: a problem's `status`, of the
//! `format` `int32` and a `minimum` of 0, which an answer gives at and past the bound (SHELL-023).

use serde_json::json;
use test_support::{Reply, TRACE_ID};

use crate::support::{CHANGE_ROLE, change_role, started};

#[test]
fn shell_023_an_integer_past_the_bound_of_its_format_is_undocumented() {
    let started = started();
    let mut ended = Vec::new();

    for status in [
        json!(2_147_483_647_i64),
        json!(2_147_483_648_i64),
        json!(-1),
    ] {
        let problem = json!({
            "type": "/problems/request.invalid_body",
            "title": "A title.",
            "status": status,
            "code": "request.invalid_body",
            "trace_id": TRACE_ID,
        });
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

    assert_eq!(
        ended,
        [
            Err(json!("refusal")),
            Err(json!("undocumented")),
            Err(json!("undocumented"))
        ]
    );
}
