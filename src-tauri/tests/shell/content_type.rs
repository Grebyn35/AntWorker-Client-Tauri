//! An answer that gives its `Content-Type` twice, which a field of one value can't be, or whose
//! `Content-Type` holds a character past `~` (SHELL-023).

use serde_json::json;
use test_support::{Reply, problem_body};

use crate::support::{CHANGE_ROLE, REMOVE, USER, change_role, member, refused, remove, started};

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

#[test]
fn shell_023_an_answer_whose_content_type_holds_a_character_past_the_tilde_is_undocumented() {
    let started = started();
    let mut ended = Vec::new();

    for (status, media, body) in [
        (200, "application/json; charset=\u{e9}", member()),
        (
            400,
            "application/problem+json; x=\u{e9}",
            problem_body(400, "request.invalid_body"),
        ),
    ] {
        let body = body.to_string().into_bytes();
        started
            .api
            .reply(CHANGE_ROLE, Reply::undocumented(status, media, body));
        ended.push(started.send(change_role("admin")));
    }
    started.api.reply(
        REMOVE,
        Reply::undocumented(204, "text/plain; x=\u{e9}", Vec::new()),
    );
    ended.push(started.send(remove(USER)));

    assert_eq!(ended, vec![Err(json!({ "kind": "undocumented" })); 3]);
}
