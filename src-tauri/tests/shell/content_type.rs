//! An answer that gives its `Content-Type` twice, which a field of one value can't be (SHELL-023).

use serde_json::json;
use test_support::Reply;

use crate::support::{CHANGE_ROLE, change_role, member, refused, started};

#[test]
fn shell_023_an_answer_that_gives_its_content_type_twice_is_undocumented() {
    let started = started();
    let mut ended = Vec::new();

    for (reply, media) in [
        (Reply::json(200, &member()), "application/json"),
        (
            refused(400, "request.invalid_body"),
            "application/problem+json",
        ),
    ] {
        started
            .api
            .reply(CHANGE_ROLE, reply.header("Content-Type", media));
        ended.push(started.send(change_role("admin")));
    }

    assert_eq!(ended, vec![Err(json!({ "kind": "undocumented" })); 2]);
}
