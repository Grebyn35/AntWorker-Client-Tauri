//! The requests that the window sends through the shell: what reaches the API, and what the
//! window gets of its answer.

use std::thread;
use std::time::Duration;

use serde_json::json;
use test_support::{Reply, TRACE_ID};

use crate::support::{
    CHANGE_ROLE, DEVICE_NAME, MEMBERS, OTHER_TRACE_ID, REMOVE, RESET, SIGN_IN, USER, WORKSPACE,
    change_role, member, members, page, reset, send_in, session, session_with, started,
    started_with_no_api, wait_for,
};

#[test]
fn shell_020_a_request_reaches_the_api_at_its_path_with_its_body_and_its_etag() {
    let started = started();
    started.api.reply(CHANGE_ROLE, Reply::json(200, &member()));

    let answer = started.send(change_role("admin"));

    assert_eq!(
        answer,
        Ok(json!({ "operation": CHANGE_ROLE, "status": 200, "body": member() }))
    );
    let requests = started.api.requests();
    assert_eq!(requests.len(), 1);
    let request = &requests[0];
    assert_eq!(request.method, "PATCH");
    assert_eq!(
        request.path,
        format!("/v1/workspaces/{WORKSPACE}/members/{USER}")
    );
    assert_eq!(
        request.header("content-type"),
        Some("application/merge-patch+json")
    );
    assert_eq!(request.header("if-match"), Some("\"7\""));
    assert_eq!(request.json(), json!({ "role": "admin" }));
}

#[test]
fn shell_020_a_query_holds_each_parameter_that_has_a_value() {
    let started = started();
    started.api.reply(MEMBERS, Reply::json(200, &page()));

    let answer = started.send(json!({
        "operation": MEMBERS,
        "path": { "workspace_id": WORKSPACE },
        "query": { "limit": 2, "search": "Ada & Lovelace/1", "role": "admin" },
    }));

    assert_eq!(
        answer,
        Ok(json!({ "operation": MEMBERS, "status": 200, "body": page() }))
    );
    let requests = started.api.requests();
    assert_eq!(
        requests[0].query,
        [
            ("limit".to_owned(), "2".to_owned()),
            ("role".to_owned(), "admin".to_owned()),
            ("search".to_owned(), "Ada & Lovelace/1".to_owned()),
        ]
    );
    assert_eq!(requests[0].body, b"");
}

#[test]
fn shell_020_an_answer_with_no_body_is_null_to_the_window() {
    let started = started();
    started.api.reply(REMOVE, Reply::empty(204));

    let answer = started.send(json!({
        "operation": REMOVE,
        "path": { "workspace_id": WORKSPACE, "user_id": USER },
    }));

    assert_eq!(
        answer,
        Ok(json!({ "operation": REMOVE, "status": 204, "body": null }))
    );
    assert_eq!(started.api.requests()[0].method, "DELETE");
}

#[test]
fn shell_021_a_request_that_is_no_request_of_the_copys_is_refused_and_sends_nothing() {
    let started = started();
    started.api.reply(CHANGE_ROLE, Reply::json(200, &member()));
    let mut extra = change_role("admin");
    extra["extra"] = json!(true);
    let mut no_body = change_role("admin");
    no_body
        .as_object_mut()
        .map(|request| request.remove("body"));

    for request in [
        json!({ "operation": "GET /v1/nothing" }),
        json!({ "operation": "GET /v1/users/me/events" }),
        change_role("king"),
        json!({ "operation": CHANGE_ROLE, "path": { "workspace_id": "w", "user_id": USER }, "body": { "role": "admin" } }),
        extra,
        no_body,
    ] {
        assert!(started.send(request.clone()).is_err(), "{request}");
    }

    assert!(started.api.requests().is_empty());
}

#[test]
fn shell_022_a_problem_is_a_refusal_with_its_code_its_trace_its_fields_and_its_wait() {
    let started = started();
    let errors = json!({ "errors": [
        { "field": "/role", "code": "too_high", "message": "Too high." },
        { "field": "/user_id", "code": "unknown", "message": "Unknown." },
    ] });
    started.api.reply(
        CHANGE_ROLE,
        Reply::problem(400, "request.invalid_fields", &errors),
    );

    let refused = started.send(change_role("admin"));

    assert_eq!(
        refused,
        Err(json!({
            "kind": "refusal",
            "status": 400,
            "code": "request.invalid_fields",
            "trace_id": TRACE_ID,
            "errors": [
                { "field": "/role", "code": "too_high" },
                { "field": "/user_id", "code": "unknown" },
            ],
        }))
    );
    started.api.reply(
        CHANGE_ROLE,
        Reply::problem(429, "request.rate_limited", &json!({})).header("Retry-After", "30"),
    );

    let waited = started.send(change_role("admin"));

    assert_eq!(
        waited,
        Err(json!({
            "kind": "refusal",
            "status": 429,
            "code": "request.rate_limited",
            "trace_id": TRACE_ID,
            "retry_after": 30,
        }))
    );
}

#[test]
fn shell_022_a_problem_of_399_or_of_json_which_the_copy_doesnt_document_is_no_refusal() {
    let started = started();
    let problem = |status: u16| {
        json!({
            "type": "/problems/request.invalid_fields",
            "title": "T",
            "status": status,
            "code": "request.invalid_fields",
            "trace_id": TRACE_ID,
        })
        .to_string()
        .into_bytes()
    };
    let cases = [(399, "application/problem+json"), (400, "application/json")];
    let mut answers = Vec::new();

    for (status, media) in cases {
        started.api.reply(
            CHANGE_ROLE,
            Reply::undocumented(status, media, problem(status)),
        );
        answers.push(started.send(change_role("admin")));
    }

    assert_eq!(answers, vec![Err(json!({ "kind": "undocumented" })); 2]);
}

#[test]
fn shell_022_a_refusal_holds_the_answers_status_and_the_problems_trace_where_the_problem_names_others_which_the_copy_doesnt_document()
 {
    let started = started();
    let others = json!({ "status": 422, "trace_id": OTHER_TRACE_ID });
    started.api.reply(
        CHANGE_ROLE,
        Reply::problem(400, "request.invalid_fields", &others),
    );

    let refused = started.send(change_role("admin"));

    assert_eq!(
        refused,
        Err(json!({
            "kind": "refusal",
            "status": 400,
            "code": "request.invalid_fields",
            "trace_id": OTHER_TRACE_ID,
        }))
    );
}

#[test]
fn shell_023_an_answer_that_the_copy_doesnt_document_is_undocumented() {
    let started = started();
    let json = "application/json";
    let other_role = r#"{"items":[{"user_id":"0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d","name":"Ada","email":"a@b","role":5,"joined_at":"2026-12-01T10:00:00Z"}],"next_cursor":null}"#;
    let null_avatar = r#"{"items":[{"user_id":"0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d","name":"Ada","email":"a@b","role":"admin","joined_at":"2026-12-01T10:00:00Z","avatar_url":null}],"next_cursor":null}"#;
    let problem = format!(
        r#"{{"type":"/problems/request.rate_limited","title":"T","status":429,"code":"request.rate_limited","trace_id":"{TRACE_ID}"}}"#
    );
    let cases: [(u16, &str, &str, Option<&str>); 8] = [
        (202, json, r#"{"items":[],"next_cursor":null}"#, None),
        (
            200,
            json,
            r#"{"items":[],"items":[],"next_cursor":null}"#,
            None,
        ),
        (200, json, other_role, None),
        (200, json, null_avatar, None),
        (200, json, r#"{"items":["#, None),
        (200, "text/html", r#"{"items":[],"next_cursor":null}"#, None),
        (502, "text/html", "<html>Bad gateway</html>", None),
        (429, "application/problem+json", &problem, Some("soon")),
    ];
    let mut answers = Vec::new();

    for (status, media, body, retry_after) in cases {
        let mut reply = Reply::undocumented(status, media, body.as_bytes().to_vec());
        if let Some(wait) = retry_after {
            reply = reply.header("Retry-After", wait);
        }
        started.api.reply(MEMBERS, reply);
        answers.push(started.send(members()));
    }

    assert_eq!(answers, vec![Err(json!({ "kind": "undocumented" })); 8]);
    started.api.reply(RESET, Reply::empty(202));
    let without = started.send(reset());
    started
        .api
        .reply(RESET, Reply::undocumented(202, json, b"{}".to_vec()));
    let with = started.send(reset());
    assert_eq!(
        without,
        Ok(json!({ "operation": RESET, "status": 202, "body": null }))
    );
    assert_eq!(with, Err(json!({ "kind": "undocumented" })));
}

#[test]
fn shell_023_a_problem_json_body_of_400_that_reads_as_no_problem_which_the_copy_doesnt_document_is_undocumented()
 {
    let started = started();
    let problem = json!({
        "type": "/problems/request.invalid_fields",
        "title": "T",
        "status": 400,
        "code": "request.invalid_fields",
        "trace_id": TRACE_ID,
    })
    .to_string();
    let code = r#""code":"request.invalid_fields""#;
    let bodies = [
        problem.replace(code, &format!(r#"{code},"code":"request.other""#)),
        problem.replace(code, r#""code":7"#),
        format!("[{problem}]"),
        problem[..problem.len() / 2].to_owned(),
    ];
    let mut answers = Vec::new();

    for body in &bodies {
        started.api.reply(
            CHANGE_ROLE,
            Reply::undocumented(400, "application/problem+json", body.clone().into_bytes()),
        );
        answers.push(started.send(change_role("admin")));
    }

    assert!(bodies.iter().all(|body| body != &problem), "{bodies:?}");
    assert_eq!(answers, vec![Err(json!({ "kind": "undocumented" })); 4]);
}

#[test]
fn shell_023_a_field_that_the_copy_doesnt_document_is_passed_over() {
    let started = started();
    let mut more = member();
    more["nickname"] = json!("Countess");
    started.api.reply(
        CHANGE_ROLE,
        Reply::undocumented(200, "application/json", more.to_string().into_bytes()),
    );

    let answer = started.send(change_role("admin"));

    assert_eq!(
        answer,
        Ok(json!({ "operation": CHANGE_ROLE, "status": 200, "body": member() }))
    );
}

#[test]
fn shell_024_where_no_connection_to_the_apis_address_can_be_made_the_request_has_no_answer() {
    let started = started_with_no_api();

    // The two waits are those between the three tries (SHELL-036).
    let (answer, _) = started.send_through_waits(change_role("admin"), 2);

    assert_eq!(answer, Err(json!({ "kind": "no_answer" })));
}

#[test]
fn shell_024_where_the_connection_ends_before_the_answer_the_request_has_no_answer() {
    let started = started();
    started.api.reply(CHANGE_ROLE, Reply::closed());

    let answer = started.send(change_role("admin"));

    assert_eq!(answer, Err(json!({ "kind": "no_answer" })));
    assert_eq!(started.api.requests().len(), 1);
}

#[test]
fn shell_024_an_answer_that_doesnt_end_within_30_seconds_is_no_answer_and_no_further_try() {
    let started = started();
    started.api.reply(MEMBERS, Reply::silent());

    let window = started.window();
    let sent = thread::spawn(move || send_in(&window, members()));
    assert_eq!(
        started.device.wait_until_shell_waits(),
        Duration::from_secs(30)
    );
    assert_eq!(started.api.wait_for_requests(1).len(), 1);
    assert!(!sent.is_finished());
    started.device.pass_the_wait();
    wait_for("the request ends", || sent.is_finished().then_some(()));
    let answer = sent.join().expect("the request ends");

    assert_eq!(answer, Err(json!({ "kind": "no_answer" })));
    assert_eq!(started.api.requests().len(), 1);
}

#[test]
fn shell_025_an_answer_of_the_bound_is_read_and_one_a_byte_longer_is_not() {
    let started = started();
    let bound = client::ANSWER_BOUND;
    assert_eq!(bound, 4_194_304);
    started
        .api
        .reply(MEMBERS, Reply::padded(200, &page(), bound));

    let at_the_bound = started.send(members());
    started
        .api
        .reply(MEMBERS, Reply::padded(200, &page(), bound + 1));
    let past_the_bound = started.send(members());

    assert_eq!(
        at_the_bound,
        Ok(json!({ "operation": MEMBERS, "status": 200, "body": page() }))
    );
    assert_eq!(past_the_bound, Err(json!({ "kind": "undocumented" })));
}

#[test]
fn sec_02_the_window_gets_no_token_of_a_session_and_gives_no_field_of_the_device() {
    let started = started();
    let given = session_with(&json!({
        "access_token": "access-secret",
        "refresh_token": "refresh-secret",
        "device_token": "device-secret",
    }));
    started.api.reply(SIGN_IN, Reply::json(201, &given));

    let answer = started.send(json!({
        "operation": SIGN_IN,
        "body": {
            "email": "ada@example.com",
            "password": "correct horse",
            "device_id": "from-the-window",
            "device_name": "The window's",
            "device_token": "the window's",
        },
    }));

    assert_eq!(
        answer,
        Ok(json!({ "operation": SIGN_IN, "status": 201, "body": session() }))
    );
    // The body holds the shell's own ID and the device's name (SHELL-034), and none of the
    // three that the window gave.
    let mut body = started.api.requests()[0].json();
    let id = body
        .as_object_mut()
        .and_then(|body| body.remove("device_id"))
        .expect("the body holds an ID");
    assert!(
        id.as_str()
            .is_some_and(|id| uuid::Uuid::try_parse(id).is_ok()),
        "{id}"
    );
    assert_eq!(
        body,
        json!({ "email": "ada@example.com", "password": "correct horse", "device_name": DEVICE_NAME })
    );
}
