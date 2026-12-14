//! The span and the measure of each try of a request (SHELL-047), and how they name a try that
//! failed (SHELL-052).

use std::collections::BTreeMap;

use serde_json::{Value, json};
use test_support::{Reply, SPAN_ID, TRACE_ID};

use crate::support::telemetry::{
    CAPABILITIES, attributes, integer, names, pass_the_wait_before_the_second_try, points,
    points_of, sending, sent, session_read_in_two_tries, spans, text,
};
use crate::support::{
    ANSWER_WAIT, CHANGE_ROLE, CURRENT, MEMBERS, REMOVE_AVATAR, SIGN_IN, Started, WORKSPACE,
    change_role, current, joined, member, nanos_at, overloaded, refused, refused_undocumented,
    send_aside, session, sign_in,
};

/// The spans that the sending after the wait holds, of an app that [`sending`] started.
fn spans_sent(started: &Started) -> Vec<Value> {
    spans(&sent(started, 3)[0])
}

/// The spans and the points of the measures that the sending after the wait holds, of an app that
/// [`sending`] started.
fn tries_sent(started: &Started) -> (Vec<Value>, Vec<Value>) {
    let batches = sent(started, 3);
    (spans(&batches[0]), points(&batches[1]))
}

/// The attributes of the one point of `points` whose `url.template` is that of `span`.
fn measure_of(points: &[Value], span: &Value) -> BTreeMap<String, Value> {
    let template = &attributes(span)["url.template"];
    let of: Vec<BTreeMap<String, Value>> = points
        .iter()
        .map(attributes)
        .filter(|measure| &measure["url.template"] == template)
        .collect();
    assert_eq!(of.len(), 1, "one point of {template} among {points:?}");
    of[0].clone()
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
fn shell_047_each_try_is_a_span_with_its_attributes_and_a_link_where_its_answer_names_another_trace()
 {
    let started = sending();
    started.api.reply(CURRENT, Reply::json(200, &session()));
    started.send(current()).expect("the session is read");

    let spans = spans_sent(&started);

    let span = span_named(&spans, CURRENT);
    assert_eq!(span["kind"], 3);
    assert_eq!(span["startTimeUnixNano"], nanos_at(0));
    assert_eq!(span["endTimeUnixNano"], nanos_at(0));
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
    // The read of the session carried its span's `traceparent`, whose trace its answer continued.
    assert_eq!(span["links"], json!([]), "{span}");
    // The read of the capabilities began before the shell knew of the consent, so it carried none.
    let capabilities = span_named(&spans, CAPABILITIES);
    assert_eq!(
        capabilities["links"],
        json!([{ "traceId": TRACE_ID, "spanId": SPAN_ID }])
    );
    assert_ne!(capabilities["traceId"], span["traceId"]);
    assert_ne!(capabilities["spanId"], span["spanId"]);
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
fn shell_047_a_spans_method_is_its_requests() {
    let started = sending();
    started.api.reply(CHANGE_ROLE, Reply::json(200, &member()));
    started
        .send(change_role("admin"))
        .expect("the role is changed");

    let (spans, points) = tries_sent(&started);

    let span = span_named(&spans, CHANGE_ROLE);
    let attributes = attributes(&span);
    assert_eq!(attributes["http.request.method"], text("PATCH"));
    assert_eq!(measure_of(&points, &span), attributes);
}

#[test]
fn shell_047_a_try_to_which_no_answer_came_holds_no_status() {
    let started = sending();
    started.api.reply(SIGN_IN, Reply::closed());
    assert!(started.send(sign_in("ada@example.com")).is_err());

    let (spans, points) = tries_sent(&started);

    let span = span_named(&spans, SIGN_IN);
    let attributes = attributes(&span);
    assert_eq!(attributes.get("http.response.status_code"), None, "{span}");
    assert_eq!(measure_of(&points, &span), attributes);
}

#[test]
fn shell_047_a_try_of_a_batch_of_the_telemetry_is_no_span() {
    let started = sending();
    sent(&started, 3);
    started.api.reply(CURRENT, Reply::json(200, &session()));
    started.send(current()).expect("the session is read");

    let (spans, points) = tries_sent(&started);

    assert_eq!(names(&spans), [CURRENT]);
    let measured: Vec<Value> = points
        .iter()
        .map(|point| attributes(point)["url.template"].clone())
        .collect();
    assert_eq!(measured, [text("/v1/users/me/sessions/current")]);
}

#[test]
fn shell_052_a_refusal_that_the_copy_documents_with_its_status_is_its_code() {
    let started = sending();
    started
        .api
        .reply(CURRENT, refused(500, "request.internal_error"));
    assert!(started.send(current()).is_err());

    let (spans, points) = tries_sent(&started);

    let span = span_named(&spans, CURRENT);
    let attributes = attributes(&span);
    assert_eq!(attributes["error.type"], text("request.internal_error"));
    assert_eq!(attributes["http.response.status_code"], integer(500));
    assert_eq!(span["status"], json!({ "code": 2 }));
    assert_eq!(measure_of(&points, &span), attributes);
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
    let points = points_of(&batches[1], "/v1/users/me/sessions/current");
    assert_eq!(points.len(), 1, "{points:?}");
    assert_eq!(attributes(&points[0]).get("error.type"), None);
}

#[test]
fn shell_052_another_refusal_is_other() {
    // Each refusal is one that the copy doesn't document for the operation with its status.
    for (status, code) in [(500, "request.made_up"), (503, "request.internal_error")] {
        let started = sending();
        started
            .api
            .reply(CURRENT, refused_undocumented(status, code));
        assert!(started.send(current()).is_err());

        let (spans, points) = tries_sent(&started);

        let span = span_named(&spans, CURRENT);
        assert_eq!(attributes(&span)["error.type"], text("_OTHER"), "{code}");
        assert_eq!(span["status"], json!({ "code": 2 }));
        assert_eq!(measure_of(&points, &span), attributes(&span), "{code}");
    }
}

#[test]
fn shell_052_an_answer_that_the_copy_doesnt_document_is_undocumented() {
    let started = sending();
    let reply = Reply::undocumented(202, "application/json", b"{}".to_vec());
    started.api.reply(CURRENT, reply);
    assert!(started.send(current()).is_err());

    let (spans, points) = tries_sent(&started);

    let span = span_named(&spans, CURRENT);
    let attributes = attributes(&span);
    assert_eq!(attributes["error.type"], text("undocumented"));
    assert_eq!(attributes["http.response.status_code"], integer(202));
    assert_eq!(span["status"], json!({ "code": 2 }));
    assert_eq!(measure_of(&points, &span), attributes);
}

#[test]
fn shell_052_a_connection_that_ends_first_is_a_connection_error_and_a_try_that_cant_be_made_other()
{
    let started = sending();
    started.api.reply(SIGN_IN, Reply::closed());
    assert!(started.send(sign_in("ada@example.com")).is_err());
    let unsent = json!({ "operation": REMOVE_AVATAR, "if_match": "\"7\"\n" });
    assert!(started.send(unsent).is_err());

    let (spans, points) = tries_sent(&started);

    for (name, error) in [(SIGN_IN, "connection_error"), (REMOVE_AVATAR, "_OTHER")] {
        let span = span_named(&spans, name);
        let attributes = attributes(&span);
        assert_eq!(attributes["error.type"], text(error), "{name}");
        assert_eq!(attributes.get("http.response.status_code"), None, "{name}");
        assert_eq!(span["status"], json!({ "code": 2 }), "{name}");
        assert_eq!(span["links"], json!([]), "{name}");
        assert_eq!(measure_of(&points, &span), attributes, "{name}");
    }
}

#[test]
fn shell_052_a_try_during_which_the_requests_30_seconds_ended_is_a_timeout() {
    let started = sending();
    started.api.reply(CURRENT, Reply::silent());
    let request = send_aside(&started, current());
    started.device.wait_until_shell_waits_for(ANSWER_WAIT);
    started.device.pass_the_wait_of(ANSWER_WAIT);
    assert!(joined("the request ends", request).is_err());

    let (spans, points) = tries_sent(&started);

    let span = span_named(&spans, CURRENT);
    let attributes = attributes(&span);
    assert_eq!(attributes["error.type"], text("timeout"));
    assert_eq!(attributes.get("http.response.status_code"), None);
    assert_eq!(span["status"], json!({ "code": 2 }));
    assert_eq!(measure_of(&points, &span), attributes);
}

#[test]
fn shell_047_a_try_after_the_first_holds_its_resend_count() {
    let started = sending();
    session_read_in_two_tries(&started);

    let batches = sent(&started, 3);

    let spans: Vec<Value> = spans(&batches[0])
        .into_iter()
        .filter(|span| span["name"] == CURRENT)
        .collect();
    assert_eq!(spans.len(), 2);
    let (first, second) = (attributes(&spans[0]), attributes(&spans[1]));
    assert_eq!(first.get("http.request.resend_count"), None);
    assert_eq!(first["error.type"], text("request.overloaded"));
    assert_eq!(second["http.request.resend_count"], integer(1));
    assert_eq!(second.get("error.type"), None);
    // Each try is a measure of its own, with its span's attributes but the resend count.
    let points = points_of(&batches[1], "/v1/users/me/sessions/current");
    let measures: Vec<BTreeMap<String, Value>> = points.iter().map(attributes).collect();
    let mut resent = second;
    resent.remove("http.request.resend_count");
    assert_eq!(measures.len(), 2, "{measures:?}");
    assert!(measures.contains(&first), "{measures:?}");
    assert!(measures.contains(&resent), "{measures:?}");
    assert!(
        points.iter().all(|point| point["count"] == "1"),
        "{points:?}"
    );
}

#[test]
fn shell_047_each_tries_span_runs_from_its_start_to_its_end_by_the_devices_time() {
    let started = sending();
    started.api.replies(
        CURRENT,
        vec![overloaded().held(), Reply::json(200, &session()).held()],
    );
    let request = send_aside(&started, current());
    // The stand-in holds the answer to each try while the clock moves: the first try runs from 0
    // to 100 ms, the wait before the second from 100 to 300 ms, and the second try from 300 to
    // 700 ms. The reads of the capabilities and of the consent are the first 2 requests other than
    // the stream's open.
    assert_eq!(started.api.wait_for_requests(3).len(), 3);
    started.device.move_clock(100);
    started.api.release();
    pass_the_wait_before_the_second_try(&started, 200);
    assert_eq!(started.api.wait_for_requests(4).len(), 4);
    started.device.move_clock(400);
    started.api.release();
    joined("the request ends", request).expect("the second try succeeds");

    let spans = spans_sent(&started);

    let time = |span: &Value, key: &str| span[key].as_str().expect("a time").to_owned();
    let times: Vec<(String, String)> = spans
        .iter()
        .filter(|span| span["name"] == CURRENT)
        .map(|span| {
            (
                time(span, "startTimeUnixNano"),
                time(span, "endTimeUnixNano"),
            )
        })
        .collect();
    assert_eq!(
        times,
        [(nanos_at(0), nanos_at(100)), (nanos_at(300), nanos_at(700))]
    );
}

#[test]
fn shell_047_a_span_links_to_no_trace_context_that_is_no_id() {
    let zeros_trace = format!("trace;desc=00-{}-{SPAN_ID}-01", "0".repeat(32));
    let zeros_span = format!("trace;desc=00-{TRACE_ID}-{}-01", "0".repeat(16));
    let capitals = format!("trace;desc=00-{TRACE_ID}-{}-01", SPAN_ID.to_uppercase());
    let short = format!("trace;desc=00-{TRACE_ID}-{}-01", &SPAN_ID[1..]);
    let long = format!("trace;desc=00-{TRACE_ID}-{SPAN_ID}0-01");
    let letter = format!("trace;desc=00-{TRACE_ID}-g{}-01", &SPAN_ID[1..]);
    let trace_capitals = format!("trace;desc=00-{}-{SPAN_ID}-01", TRACE_ID.to_uppercase());
    let trace_short = format!("trace;desc=00-{}-{SPAN_ID}-01", &TRACE_ID[1..]);
    let trace_long = format!("trace;desc=00-{TRACE_ID}0-{SPAN_ID}-01");
    let trace_letter = format!("trace;desc=00-g{}-{SPAN_ID}-01", &TRACE_ID[1..]);
    let timings = [
        zeros_trace,
        zeros_span,
        capitals,
        short,
        long,
        letter,
        trace_capitals,
        trace_short,
        trace_long,
        trace_letter,
    ];
    for timing in timings {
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
    let request = send_aside(&started, current());
    assert_eq!(started.api.wait_for_requests(3).len(), 3);
    started.device.move_clock(250);
    started.api.release();
    joined("the request ends", request).expect("the session is read");

    let batches = sent(&started, 3);

    let points = points_of(&batches[1], "/v1/users/me/sessions/current");
    assert_eq!(points.len(), 1, "{points:?}");
    let point = &points[0];
    let expected = [
        ("http.request.method", text("GET")),
        ("url.template", text("/v1/users/me/sessions/current")),
        ("http.response.status_code", integer(200)),
    ];
    let expected = expected
        .into_iter()
        .map(|(name, value)| (name.to_owned(), value))
        .collect();
    assert_eq!(attributes(point), expected);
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
