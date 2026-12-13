//! The span and the measure of each try of a request (SHELL-047), and how they name a try that
//! failed (SHELL-052).

use std::thread;
use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Reply, TRACE_ID, problem_body};

use crate::support::telemetry::{attributes, integer, names, points, sending, sent, spans, text};
use crate::support::{
    CURRENT, MEMBERS, SIGN_IN, Started, WORKSPACE, joined, overloaded, refused, send_in, session,
    sign_in,
};

/// The span's ID that the stand-in's `Server-Timing` gives, beside [`TRACE_ID`].
const SPAN_ID: &str = "00f067aa0ba902b7";

/// The nanoseconds since 1970 of the time that the device's clock shows until a test moves it.
const CLOCK_NANOS: &str = "1767323045678000000";

/// How long the shell waits for a request's answer, from its first try's start (SHELL-024).
const ANSWER_WAIT: Duration = Duration::from_secs(30);

/// The removal of the person's picture, whose request may carry an `If-Match`.
const REMOVE_AVATAR: &str = "DELETE /v1/users/me/avatar";

/// The request of the current session.
fn current() -> Value {
    json!({ "operation": CURRENT })
}

/// The spans that the sending after the wait holds, of an app that [`sending`] started.
fn spans_sent(started: &Started) -> Vec<Value> {
    spans(&sent(started, 3)[0])
}

/// The one span of `spans` named `name`.
fn span_named(spans: &[Value], name: &str) -> Value {
    let named: Vec<&Value> = spans.iter().filter(|span| span["name"] == name).collect();
    assert_eq!(
        named.len(),
        1,
        "one span of {name} among {:?}",
        names(spans)
    );
    named[0].clone()
}

/// Whether `id` is `length` digits of hexadecimal, in small letters.
fn is_hex(id: &Value, length: usize) -> bool {
    id.as_str().is_some_and(|id| {
        id.len() == length
            && id
                .bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
    })
}

#[test]
fn shell_047_each_try_is_a_span_of_its_operation_with_its_attributes_and_link() {
    let started = sending();
    started.api.reply(CURRENT, Reply::json(200, &session()));
    started.send(current()).expect("the session is read");

    let spans = spans_sent(&started);

    let span = span_named(&spans, CURRENT);
    assert_eq!(span["kind"], 3);
    assert_eq!(span["startTimeUnixNano"], CLOCK_NANOS);
    assert_eq!(span["endTimeUnixNano"], CLOCK_NANOS);
    assert!(is_hex(&span["traceId"], 32), "{span}");
    assert!(is_hex(&span["spanId"], 16), "{span}");
    let expected = [
        ("http.request.method", text("GET")),
        ("url.template", text("/v1/users/me/sessions/current")),
        ("http.response.status_code", integer(200)),
    ];
    let expected = expected
        .into_iter()
        .map(|(name, value)| (name.to_owned(), value))
        .collect();
    assert_eq!(attributes(&span), expected);
    assert_eq!(span.get("status"), None);
    assert_eq!(
        span["links"],
        json!([{ "traceId": TRACE_ID, "spanId": SPAN_ID }])
    );
    let capabilities = span_named(&spans, "GET /v1/capabilities");
    assert_ne!(capabilities["traceId"], span["traceId"]);
    assert_ne!(capabilities["spanId"], span["spanId"]);
}

#[test]
fn shell_047_a_span_whose_answer_names_its_own_trace_links_to_nothing() {
    let started = sending();
    let continued = Reply::json(200, &session()).continuing();
    started.api.reply(CURRENT, continued);
    started.send(current()).expect("the session is read");

    let span = span_named(&spans_sent(&started), CURRENT);

    assert_eq!(span["links"], json!([]), "{span}");
}

#[test]
fn shell_047_the_template_is_the_operations_path_with_no_id() {
    let started = sending();
    let request = json!({ "operation": MEMBERS, "path": { "workspace_id": WORKSPACE } });
    started
        .api
        .reply(MEMBERS, refused(500, "request.internal_error"));
    assert!(started.send(request).is_err());

    let span = span_named(&spans_sent(&started), MEMBERS);

    let attributes = attributes(&span);
    assert_eq!(
        attributes["url.template"],
        text("/v1/workspaces/{workspace_id}/members")
    );
    assert!(!span.to_string().contains(WORKSPACE), "{span}");
}

#[test]
fn shell_052_a_refusal_that_the_copy_documents_with_its_status_is_its_code() {
    let started = sending();
    started
        .api
        .reply(CURRENT, refused(500, "request.internal_error"));
    assert!(started.send(current()).is_err());

    let span = span_named(&spans_sent(&started), CURRENT);

    let attributes = attributes(&span);
    assert_eq!(attributes["error.type"], text("request.internal_error"));
    assert_eq!(attributes["http.response.status_code"], integer(500));
    assert_eq!(span["status"], json!({ "code": 2 }));
}

#[test]
fn shell_052_a_try_that_succeeded_holds_no_error_type_and_no_status() {
    let started = sending();
    started.api.reply(CURRENT, Reply::json(200, &session()));
    started.send(current()).expect("the session is read");

    let batches = sent(&started, 3);

    let span = span_named(&spans(&batches[0]), CURRENT);
    assert_eq!(attributes(&span).get("error.type"), None);
    assert_eq!(span.get("status"), None);
    let point = points(&batches[1])
        .into_iter()
        .find(|point| attributes(point)["url.template"] == text("/v1/users/me/sessions/current"))
        .expect("a point of the try");
    assert_eq!(attributes(&point).get("error.type"), None);
}

#[test]
fn shell_052_another_refusal_is_other() {
    for (status, code) in [(500, "request.made_up"), (503, "request.internal_error")] {
        let started = sending();
        let problem = problem_body(status, code).to_string().into_bytes();
        let reply = Reply::undocumented(status, "application/problem+json", problem);
        started.api.reply(CURRENT, reply);
        assert!(started.send(current()).is_err());

        let span = span_named(&spans_sent(&started), CURRENT);

        assert_eq!(attributes(&span)["error.type"], text("_OTHER"), "{code}");
        assert_eq!(span["status"], json!({ "code": 2 }));
    }
}

#[test]
fn shell_052_an_answer_that_the_copy_doesnt_document_is_undocumented() {
    let started = sending();
    let reply = Reply::undocumented(202, "application/json", b"{}".to_vec());
    started.api.reply(CURRENT, reply);
    assert!(started.send(current()).is_err());

    let span = span_named(&spans_sent(&started), CURRENT);

    let attributes = attributes(&span);
    assert_eq!(attributes["error.type"], text("undocumented"));
    assert_eq!(attributes["http.response.status_code"], integer(202));
    assert_eq!(span["status"], json!({ "code": 2 }));
}

#[test]
fn shell_052_a_connection_that_ends_first_is_a_connection_error_and_a_try_that_cant_be_made_other()
{
    let started = sending();
    started.api.reply(SIGN_IN, Reply::closed());
    assert!(started.send(sign_in("ada@example.com")).is_err());
    let unsent = json!({ "operation": REMOVE_AVATAR, "if_match": "\"7\"\n" });
    assert!(started.send(unsent).is_err());

    let spans = spans_sent(&started);

    for (name, error) in [(SIGN_IN, "connection_error"), (REMOVE_AVATAR, "_OTHER")] {
        let span = span_named(&spans, name);
        let attributes = attributes(&span);
        assert_eq!(attributes["error.type"], text(error), "{name}");
        assert_eq!(attributes.get("http.response.status_code"), None, "{name}");
        assert_eq!(span["status"], json!({ "code": 2 }), "{name}");
        assert_eq!(span["links"], json!([]), "{name}");
    }
}

#[test]
fn shell_052_a_try_during_which_the_requests_30_seconds_ended_is_a_timeout() {
    let started = sending();
    started.api.reply(CURRENT, Reply::silent());
    let window = started.window();
    let request = thread::spawn(move || send_in(&window, current()));
    started.device.wait_until_shell_waits_for(ANSWER_WAIT);
    started.device.pass_the_wait_of(ANSWER_WAIT);
    assert!(joined("the request ends", request).is_err());

    let span = span_named(&spans_sent(&started), CURRENT);

    let attributes = attributes(&span);
    assert_eq!(attributes["error.type"], text("timeout"));
    assert_eq!(attributes.get("http.response.status_code"), None);
    assert_eq!(span["status"], json!({ "code": 2 }));
}

#[test]
fn shell_047_a_try_after_the_first_holds_its_resend_count() {
    let started = sending();
    started
        .api
        .replies(CURRENT, vec![overloaded(), Reply::json(200, &session())]);
    let window = started.window();
    let request = thread::spawn(move || send_in(&window, current()));
    // The telemetry's wait, the request's 30 seconds, and the wait before its second try.
    started.device.wait_until_shell_is_in_waits(3);
    started.device.pass_the_last_wait();
    joined("the request ends", request).expect("the second try succeeds");

    let spans: Vec<Value> = spans_sent(&started)
        .into_iter()
        .filter(|span| span["name"] == CURRENT)
        .collect();

    assert_eq!(spans.len(), 2);
    let (first, second) = (attributes(&spans[0]), attributes(&spans[1]));
    assert_eq!(first.get("http.request.resend_count"), None);
    assert_eq!(first["error.type"], text("request.overloaded"));
    assert_eq!(second["http.request.resend_count"], integer(1));
    assert_eq!(second.get("error.type"), None);
}

#[test]
fn shell_047_a_span_links_to_no_trace_context_that_is_no_id() {
    let zeros_trace = format!("trace;desc=00-{}-{SPAN_ID}-01", "0".repeat(32));
    let zeros_span = format!("trace;desc=00-{TRACE_ID}-{}-01", "0".repeat(16));
    let capitals = format!("trace;desc=00-{TRACE_ID}-{}-01", SPAN_ID.to_uppercase());
    let short = format!("trace;desc=00-{TRACE_ID}-{}-01", &SPAN_ID[1..]);
    for timing in [zeros_trace, zeros_span, capitals, short] {
        let started = sending();
        let reply = Reply::json(200, &session())
            .untraced()
            .header("Server-Timing", &timing);
        started.api.reply(CURRENT, reply);
        started.send(current()).expect("the session is read");

        let span = span_named(&spans_sent(&started), CURRENT);

        assert_eq!(span["links"], json!([]), "{timing}");
    }
}

#[test]
fn shell_047_the_length_of_a_try_is_a_measure_with_its_attributes() {
    let started = sending();
    started
        .api
        .reply(CURRENT, Reply::json(200, &session()).held());
    let window = started.window();
    let request = thread::spawn(move || send_in(&window, current()));
    assert_eq!(started.api.wait_for_requests(3).len(), 3);
    started.device.move_clock(250);
    started.api.release();
    joined("the request ends", request).expect("the session is read");

    let batches = sent(&started, 3);

    let point = points(&batches[1])
        .into_iter()
        .find(|point| attributes(point)["url.template"] == text("/v1/users/me/sessions/current"))
        .expect("a point of the try");
    let expected = [
        ("http.request.method", text("GET")),
        ("url.template", text("/v1/users/me/sessions/current")),
        ("http.response.status_code", integer(200)),
    ];
    let expected = expected
        .into_iter()
        .map(|(name, value)| (name.to_owned(), value))
        .collect();
    assert_eq!(attributes(&point), expected);
    assert_eq!(point["count"], "1");
    assert_eq!(point["sum"], json!(0.25));
    let span = span_named(&spans(&batches[0]), CURRENT);
    let end: u128 = span["endTimeUnixNano"]
        .as_str()
        .expect("a time")
        .parse()
        .expect("a number");
    let start: u128 = span["startTimeUnixNano"]
        .as_str()
        .expect("a time")
        .parse()
        .expect("a number");
    assert_eq!(end - start, 250_000_000);
}
