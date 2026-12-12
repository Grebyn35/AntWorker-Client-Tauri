//! An answer that gives its `Content-Type` twice, which a field of one value can't be, or whose
//! `Content-Type` holds a byte that is no ASCII (SHELL-023), and one whose `Content-Type` or
//! `ETag` holds DEL, a head that the shell's reader of HTTP doesn't take (SHELL-024).

use serde_json::{Value, json};
use test_support::{Reply, problem_body};

use crate::support::{
    CHANGE_ROLE, MEMBERS, REMOVE, USER, answer, change_role, member, members, page, refused,
    remove, started,
};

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
fn shell_023_an_answer_whose_content_type_holds_a_byte_that_is_no_ascii_is_undocumented() {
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

/// Shows that an answer of 200 that `with_del` makes of a body, whose head holds DEL, is no
/// answer: a request of [`CHANGE_ROLE`], of `PATCH` with no `Idempotency-Key`, ends with its one
/// try, and one of [`MEMBERS`], of `GET`, is tried again, and gets the answer of its second try
/// (SHELL-036). Each try with DEL is the line `request.unanswered` (SHELL-026).
fn assert_no_answer(with_del: impl Fn(&Value) -> Reply) {
    let started = started();
    started.api.replies(
        CHANGE_ROLE,
        vec![with_del(&member()), Reply::json(200, &member())],
    );
    started
        .api
        .replies(MEMBERS, vec![with_del(&page()), Reply::json(200, &page())]);

    let changed = started.send(change_role("admin"));

    assert_eq!(changed, Err(json!({ "kind": "no_answer" })));
    assert_eq!(started.api.requests().len(), 1);
    let (listed, _) = started.send_through_waits(members(), 1);

    assert_eq!(listed, answer(MEMBERS, 200, &page()));
    assert_eq!(started.api.requests().len(), 3);
    let lines = started.wait_for_lines("request.unanswered", 2);
    for (line, operation) in lines.iter().zip([CHANGE_ROLE, MEMBERS]) {
        assert_eq!(line["level"], "warn");
        assert_eq!(line["operation"], operation);
        assert_eq!(line["try"], "1");
        assert_eq!(line["kind"], "Request");
    }
}

#[test]
fn shell_024_an_answer_whose_content_type_holds_del_is_no_answer() {
    assert_no_answer(|body| {
        Reply::undocumented(
            200,
            "application/json; x=\u{7f}",
            body.to_string().into_bytes(),
        )
    });
}

#[test]
fn shell_024_an_answer_whose_etag_holds_del_is_no_answer() {
    assert_no_answer(|body| Reply::json(200, body).header("ETag", "\"8\u{7f}\""));
}
