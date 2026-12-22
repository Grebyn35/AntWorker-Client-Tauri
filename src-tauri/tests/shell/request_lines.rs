//! The line of the log that each try of a request to the API gives.

use serde_json::{Value, json};
use test_support::{Events, Reply, TRACE_ID};

use crate::support::telemetry::{SEND_EVERY, TRACES, sending};
use crate::support::{
    AVATAR, AVATAR_PATH, CHANGE_ROLE, OPEN, OTHER_TRACE_ID, RESET, Started, answer, change_role,
    member, overloaded, picture_at, picture_of, reset, signed_in, started, started_with_no_api,
    wait_for,
};

/// Waits until the log of `started` holds a line `event` of a try of `operation`, and gives the
/// first.
fn line_of(started: &Started, event: &str, operation: &str) -> Value {
    wait_for(&format!("a line {event} of {operation}"), || {
        started
            .log_lines()
            .into_iter()
            .find(|line| line["event"] == event && line["operation"] == operation)
    })
}

#[test]
fn shell_026_an_answer_is_a_line_with_its_operation_its_status_and_its_trace_id() {
    let started = started();
    started.api.reply(CHANGE_ROLE, Reply::json(200, &member()));
    started
        .send(change_role("admin"))
        .expect("the request succeeds");
    started.api.reply(
        CHANGE_ROLE,
        Reply::problem(412, "request.precondition_failed", &json!({})),
    );
    started
        .send(change_role("admin"))
        .expect_err("the request is refused");

    let lines = started.wait_for_lines("request.answered", 2);

    for (line, status) in lines.iter().zip(["200", "412"]) {
        assert_eq!(line["level"], "info");
        assert_eq!(line["operation"], CHANGE_ROLE);
        assert_eq!(line["try"], "1");
        assert_eq!(line["status"], status);
        assert_eq!(line["trace_id"], TRACE_ID);
    }
}

#[test]
fn shell_026_each_try_that_is_answered_is_a_line_with_its_number() {
    let started = started();
    started
        .api
        .replies(RESET, vec![overloaded(), overloaded(), Reply::empty(202)]);

    let (ended, _) = started.send_through_waits(reset(), 2);

    assert_eq!(ended, answer(RESET, 202, &Value::Null));
    let lines = started.wait_for_lines("request.answered", 3);
    for (line, (tried, status)) in lines.iter().zip([("1", "503"), ("2", "503"), ("3", "202")]) {
        assert_eq!(line["operation"], RESET);
        assert_eq!(line["try"], tried);
        assert_eq!(line["status"], status);
    }
}

#[test]
fn shell_026_a_refusal_whose_server_timing_names_another_trace_which_the_copy_doesnt_document_is_a_line_of_the_problems()
 {
    let started = started();
    started.api.reply(
        CHANGE_ROLE,
        Reply::problem(
            412,
            "request.precondition_failed",
            &json!({ "trace_id": OTHER_TRACE_ID }),
        ),
    );

    let refused = started.send(change_role("admin"));

    assert_eq!(refused.expect_err("a refusal")["trace_id"], OTHER_TRACE_ID);
    let line = started.wait_for_line("request.answered");
    assert_eq!(line["status"], "412");
    assert_eq!(line["trace_id"], OTHER_TRACE_ID);
}

#[test]
fn shell_026_an_undocumented_answer_whose_problem_names_another_trace_which_the_copy_doesnt_document_is_a_line_of_server_timings()
 {
    let started = started();
    let problem = Reply::problem(
        429,
        "request.rate_limited",
        &json!({ "trace_id": OTHER_TRACE_ID }),
    );
    started
        .api
        .reply(CHANGE_ROLE, problem.header("Retry-After", "soon"));

    let ended = started.send(change_role("admin"));

    assert_eq!(ended, Err(json!({ "kind": "undocumented" })));
    let line = started.wait_for_line("request.undocumented");
    assert_eq!(line["status"], "429");
    assert_eq!(line["trace_id"], TRACE_ID);
}

#[test]
fn shell_026_an_answer_that_gives_no_trace_id_is_a_line_without_one() {
    let started = started();
    started
        .api
        .reply(CHANGE_ROLE, Reply::json(200, &member()).untraced());
    started
        .send(change_role("admin"))
        .expect("the request succeeds");

    let line = started.wait_for_line("request.answered");

    assert_eq!(line["status"], "200");
    assert_eq!(line.get("trace_id"), None);
}

#[test]
fn shell_026_an_undocumented_answer_is_an_error_line_and_no_answer_a_warning() {
    let started = started();
    started.api.reply(
        CHANGE_ROLE,
        Reply::undocumented(200, "text/html", b"<html></html>".to_vec()),
    );

    started
        .send(change_role("admin"))
        .expect_err("the answer is undocumented");

    let undocumented = started.wait_for_line("request.undocumented");
    assert_eq!(undocumented["level"], "error");
    assert_eq!(undocumented["operation"], CHANGE_ROLE);
    assert_eq!(undocumented["try"], "1");
    assert_eq!(undocumented["status"], "200");
    assert_eq!(undocumented["trace_id"], TRACE_ID);
    drop(started);
    let unreachable = started_with_no_api();

    // The two waits are those between the three tries (SHELL-036).
    let (ended, _) = unreachable.send_through_waits(change_role("admin"), 2);

    ended.expect_err("no answer comes");
    let unanswered = unreachable.wait_for_lines("request.unanswered", 3);
    for (line, tried) in unanswered.iter().zip(["1", "2", "3"]) {
        assert_eq!(line["level"], "warn");
        assert_eq!(line["operation"], CHANGE_ROLE);
        assert_eq!(line["try"], tried);
        assert_eq!(line["kind"], "Connect");
    }
}

#[test]
fn shell_026_a_try_whose_connection_ends_in_the_answers_body_is_a_line_of_no_answer() {
    let started = started();
    started
        .api
        .reply(CHANGE_ROLE, Reply::json(200, &member()).closed_in_body());

    started
        .send(change_role("admin"))
        .expect_err("no whole answer comes");

    let line = started.wait_for_line("request.unanswered");
    assert_eq!(line["operation"], CHANGE_ROLE);
    assert_eq!(line["try"], "1");
    assert_eq!(line["kind"], "Body");
}

#[test]
fn shell_026_an_answered_try_of_a_picture_of_the_streams_open_and_of_a_batch_is_a_line_with_its_status()
 {
    let pictured = started();
    let png = Reply::bytes(200, "image/png", picture_of("image/png"));
    pictured.api.reply(AVATAR, png);
    picture_at(&pictured, AVATAR_PATH).expect("the picture is read");
    let line = line_of(&pictured, "request.answered", AVATAR);
    assert_eq!(line["status"], "200");
    drop(pictured);

    let streaming = started();
    streaming.api.reply(OPEN, Reply::events(&Events::new()));
    signed_in(&streaming, "A1", "R1");
    let line = line_of(&streaming, "request.answered", OPEN);
    assert_eq!(line["status"], "200");
    drop(streaming);

    let telling = sending();
    telling.device.pass_the_wait_of(SEND_EVERY);
    let line = line_of(&telling, "request.answered", TRACES);
    assert_eq!(line["status"], "200");
}

#[test]
fn shell_026_an_answer_to_the_streams_open_which_the_copy_doesnt_document_is_an_undocumented_line()
{
    let started = started();
    let page = Reply::undocumented(200, "text/html", b"<html></html>".to_vec());
    started.api.reply(OPEN, page);

    signed_in(&started, "A1", "R1");

    let line = line_of(&started, "request.undocumented", OPEN);
    assert_eq!(line["status"], "200");
}

#[test]
fn shell_026_an_answer_to_a_batch_which_the_copy_doesnt_document_is_an_undocumented_line() {
    let json = "application/json";
    // A status that is no success of the copy's, a media type that it doesn't document, a list
    // where it gives an object, and an object that names a field twice (SHELL-023).
    let undocumented = [
        (201, json, "{}"),
        (200, "text/html", "{}"),
        (200, json, "[]"),
        (200, json, r#"{"taken":1,"taken":1}"#),
    ];
    for (status, media_type, body) in undocumented {
        let started = sending();
        let reply = Reply::undocumented(status, media_type, body.as_bytes().to_vec());
        started.api.reply(TRACES, reply);

        started.device.pass_the_wait_of(SEND_EVERY);

        let line = line_of(&started, "request.undocumented", TRACES);
        assert_eq!(line["status"], status.to_string(), "{media_type} {body}");
    }
}
