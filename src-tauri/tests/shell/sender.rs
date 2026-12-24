//! The requests that the window sends through the shell: what reaches the API, and what the
//! window gets of its answer.

use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Reply, problem_body};

use crate::support::telemetry::pass_the_wait_before_a_further_try;
use crate::support::{
    ANSWER_WAIT, CHANGE_ROLE, DEVICE_NAME, MEMBERS, OPEN, OTHER_TRACE_ID, REMOVE, RESET, SIGN_IN,
    Started, USER, WORKSPACE, answer, change_cut_in_its_answer, change_role, joined, member,
    members, overloaded, page, plain, rate_limited, refusal, remove, reset, send_aside,
    send_until_taken, session, session_with, sign_in, started, started_answering_the_members,
    started_with_no_api,
};

#[test]
fn shell_020_a_request_reaches_the_api_at_its_path_with_its_body_and_its_etag() {
    let started = started_answering_the_members();

    let answered = started.send(change_role("admin"));

    assert_eq!(answered, answer(CHANGE_ROLE, 200, &member()));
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

    let answered = started.send(json!({
        "operation": MEMBERS,
        "path": { "workspace_id": WORKSPACE },
        "query": { "limit": 2, "search": "Ada & Lovelace/1", "role": "admin" },
    }));

    assert_eq!(answered, answer(MEMBERS, 200, &page()));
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

    let answered = started.send(remove(USER));

    assert_eq!(answered, answer(REMOVE, 204, &Value::Null));
    assert_eq!(started.api.requests()[0].method, "DELETE");
}

#[test]
fn shell_021_a_request_that_is_no_request_of_the_copys_is_refused_and_sends_nothing() {
    let started = started_answering_the_members();
    let mut extra = change_role("admin");
    extra["extra"] = json!(true);
    let mut no_body = change_role("admin");
    no_body
        .as_object_mut()
        .map(|request| request.remove("body"));

    let mut unread_path = change_role("admin");
    unread_path["path"]["workspace_id"] = json!("w");

    for request in [
        plain("GET /v1/nothing"),
        plain(OPEN),
        change_role("king"),
        unread_path,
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

    let ended = started.send(change_role("admin"));

    let fields = json!({ "errors": [
        { "field": "/role", "code": "too_high" },
        { "field": "/user_id", "code": "unknown" },
    ] });
    assert_eq!(ended, refusal(400, "request.invalid_fields", &fields));
    started.api.reply(CHANGE_ROLE, rate_limited(&["30"]));

    let waited = started.send(change_role("admin"));

    assert_eq!(
        waited,
        refusal(429, "request.rate_limited", &json!({ "retry_after": 30 }))
    );
}

#[test]
fn shell_022_a_problem_of_399_or_of_json_which_the_copy_doesnt_document_is_no_refusal() {
    let started = started();
    let problem = |status: u16| {
        problem_body(status, "request.invalid_fields")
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
fn shell_022_a_problem_whose_retry_after_is_no_number_of_seconds_which_the_copy_doesnt_document_is_no_refusal()
 {
    let started = started();
    let mut answers = Vec::new();

    for waits in [&["30"][..], &["soon"], &["30", "30"]] {
        started.api.reply(CHANGE_ROLE, rate_limited(waits));
        answers.push(started.send(change_role("admin")));
    }

    let undocumented = Err(json!({ "kind": "undocumented" }));
    assert_eq!(
        answers,
        [
            refusal(429, "request.rate_limited", &json!({ "retry_after": 30 })),
            undocumented.clone(),
            undocumented,
        ]
    );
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
        refusal(
            400,
            "request.invalid_fields",
            &json!({ "trace_id": OTHER_TRACE_ID })
        )
    );
}

#[test]
fn shell_023_an_answer_that_the_copy_doesnt_document_is_undocumented() {
    let started = started();
    let json = "application/json";
    let other_role = r#"{"items":[{"user_id":"0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d","name":"Ada","email":"a@b","role":5,"joined_at":"2026-12-01T10:00:00Z"}],"next_cursor":null}"#;
    let null_avatar = r#"{"items":[{"user_id":"0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d","name":"Ada","email":"a@b","role":"admin","joined_at":"2026-12-01T10:00:00Z","avatar_url":null}],"next_cursor":null}"#;
    let problem = problem_body(429, "request.rate_limited").to_string();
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
    assert_eq!(without, answer(RESET, 202, &Value::Null));
    assert_eq!(with, Err(json!({ "kind": "undocumented" })));
}

#[test]
fn shell_023_a_problem_json_body_of_400_that_reads_as_no_problem_which_the_copy_doesnt_document_is_undocumented()
 {
    let started = started();
    let problem = problem_body(400, "request.invalid_fields").to_string();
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

    let answered = started.send(change_role("admin"));

    assert_eq!(answered, answer(CHANGE_ROLE, 200, &member()));
}

#[test]
fn shell_024_where_no_connection_to_the_apis_address_can_be_made_the_request_has_no_answer() {
    let started = started_with_no_api();

    // The two waits are those between the three tries (SHELL-036).
    let (answered, _) = started.send_through_waits(change_role("admin"), 2);

    assert_eq!(answered, Err(json!({ "kind": "no_answer" })));
}

#[test]
fn shell_024_where_the_connection_ends_before_the_answer_the_request_has_no_answer() {
    let started = started();
    started.api.reply(CHANGE_ROLE, Reply::closed());

    let answered = started.send(change_role("admin"));

    assert_eq!(answered, Err(json!({ "kind": "no_answer" })));
    assert_eq!(started.api.requests().len(), 1);
}

/// Sends a request of [`MEMBERS`] of an app that has just started, whose tries the stand-in answers
/// with `reply`, which doesn't end, and passes the shell's one wait. Gives the app, and the
/// request's answer, or its failure.
///
/// # Panics
///
/// Panics where the shell's wait is not of 30 seconds, and where the request ends before that wait.
fn sent_through_30_seconds(reply: Reply) -> (Started, Result<Value, Value>) {
    let started = started();
    let sent = send_until_taken(&started, members(), vec![reply]);
    assert_eq!(
        started.device.wait_until_shell_waits(),
        Duration::from_secs(30)
    );
    assert!(!sent.is_finished());
    started.device.pass_the_wait();
    let answered = joined("the request ends", sent);
    (started, answered)
}

#[test]
fn shell_024_an_answer_that_doesnt_end_within_30_seconds_is_no_answer_and_no_further_try() {
    let (started, answered) = sent_through_30_seconds(Reply::silent());

    assert_eq!(answered, Err(json!({ "kind": "no_answer" })));
    assert_eq!(started.api.requests().len(), 1);
}

#[test]
fn shell_024_the_30_seconds_that_began_with_the_first_try_end_a_request_whose_second_has_no_answer()
{
    let started = started();
    started
        .api
        .replies(MEMBERS, vec![overloaded(), Reply::silent()]);
    let sent = send_aside(&started, members());
    pass_the_wait_before_a_further_try(&started, 0);
    assert_eq!(started.api.wait_for_requests(2).len(), 2);
    assert!(!sent.is_finished());

    started.device.pass_the_wait_of(ANSWER_WAIT);

    let answered = joined("the request ends", sent);
    assert_eq!(answered, Err(json!({ "kind": "no_answer" })));
    assert_eq!(started.device.waits_begun(ANSWER_WAIT), 1);
    assert_eq!(started.api.requests().len(), 2);
}

#[test]
fn shell_024_a_body_that_hasnt_ended_30_seconds_after_the_first_try_began_is_no_answer() {
    let stalled = Reply::json(200, &page()).stalled_in_body();

    let (started, answered) = sent_through_30_seconds(stalled);

    assert_eq!(answered, Err(json!({ "kind": "no_answer" })));
    assert_eq!(started.api.requests().len(), 1);
}

#[test]
fn shell_024_where_the_connection_ends_in_the_body_the_request_has_no_answer() {
    let (started, answered) = change_cut_in_its_answer();

    assert_eq!(answered, Err(json!({ "kind": "no_answer" })));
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

    assert_eq!(at_the_bound, answer(MEMBERS, 200, &page()));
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

    let mut request = sign_in("ada@example.com");
    request["body"]["device_id"] = json!("from-the-window");
    request["body"]["device_name"] = json!("The window's");
    request["body"]["device_token"] = json!("the window's");
    let answered = started.send(request);

    assert_eq!(answered, answer(SIGN_IN, 201, &session()));
    // The body holds the installation's ID and the device's name (SHELL-034), and none of the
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
        json!({ "email": "ada@example.com", "password": "secret", "device_name": DEVICE_NAME })
    );
}
