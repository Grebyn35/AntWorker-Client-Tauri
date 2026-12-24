//! The span and the measure of each try of a request (SHELL-047), and how they name a try that
//! failed (SHELL-052).

use std::collections::BTreeMap;

use serde_json::{Value, json};
use test_support::{Reply, SPAN_ID, TRACE_ID};

use crate::support::telemetry::{
    CAPABILITIES, attributes, integer, is_hex, names, path, points, points_of, read_sessions,
    read_with_no_number, sending, sent, sent_after_a_read, sent_once, session_read_in_timed_tries,
    spans, text,
};
use crate::support::{
    ANSWER_WAIT, CHANGE_ROLE, CREATE, CURRENT, MEMBERS, OTHER_TRACE_ID, REMOVE_AVATAR, SIGN_IN,
    SIGN_OUT_OTHERS, Started, WORKSPACE, change_role, create, current, joined, member, nanos_at,
    overloaded, plain, read_session, refused, refused_undocumented, send_aside, session, sign_in,
    workspace,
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

/// The span of the one try of `operation` that the sending after the wait holds, of an app that
/// [`sending`] started, and the attributes of its measure.
fn span_and_measure(started: &Started, operation: &str) -> (Value, BTreeMap<String, Value>) {
    let (spans, points) = tries_sent(started);
    let span = span_named(&spans, operation);
    let measure = measure_of(&points, &span);
    (span, measure)
}

/// The span and the measure ([`span_and_measure`]) of a read of the session that the stand-in
/// answers with `reply`, which ends the read with a failure, of an app that [`sending`] started.
fn failed_read(started: &Started, reply: Reply) -> (Value, BTreeMap<String, Value>) {
    started.api.reply(CURRENT, reply);
    assert!(started.send(current()).is_err());
    span_and_measure(started, CURRENT)
}

/// An app that [`sending`] started, whose sign-in ended with no answer: the stand-in closed its
/// connection.
fn sign_in_unanswered() -> Started {
    let started = sending();
    started.api.reply(SIGN_IN, Reply::closed());
    assert!(started.send(sign_in("ada@example.com")).is_err());
    started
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

/// The attributes of the span and of the measure of a read of the session that the stand-in answers
/// with the session, in its first try.
fn attributes_of_a_read() -> BTreeMap<String, Value> {
    [
        ("http.request.method", text("GET")),
        ("url.template", text("/v1/users/me/sessions/current")),
        ("http.response.status_code", integer(200)),
    ]
    .into_iter()
    .map(|(name, value)| (name.to_owned(), value))
    .collect()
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

#[test]
fn shell_047_each_try_is_a_span_with_its_attributes_and_a_link_where_its_answer_names_another_trace()
 {
    let started = sending();

    let spans = spans(&sent_after_a_read(&started)[0]);

    let span = span_named(&spans, CURRENT);
    assert_eq!(span["kind"], 3);
    assert_eq!(span["startTimeUnixNano"], nanos_at(0));
    assert_eq!(span["endTimeUnixNano"], nanos_at(0));
    let id = |name: &str| span[name].as_str().expect("an ID").to_owned();
    assert!(is_hex(&id("traceId"), 32), "{span}");
    assert!(is_hex(&id("spanId"), 16), "{span}");
    assert_eq!(attributes(&span), attributes_of_a_read());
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
    let requests = [
        (
            CHANGE_ROLE,
            change_role("admin"),
            Reply::json(200, &member()),
            "PATCH",
        ),
        (
            CREATE,
            create("Acme"),
            Reply::json(201, &workspace("Acme")),
            "POST",
        ),
        (
            SIGN_OUT_OTHERS,
            plain(SIGN_OUT_OTHERS),
            Reply::empty(204),
            "DELETE",
        ),
    ];
    for (operation, request, reply, _) in &requests {
        started.api.reply(operation, reply.clone());
        started.send(request.clone()).expect("the request succeeds");
    }

    let (spans, points) = tries_sent(&started);

    for (operation, _, _, method) in &requests {
        let span = span_named(&spans, operation);
        let attributes = attributes(&span);
        assert_eq!(
            attributes["http.request.method"],
            text(method),
            "{operation}"
        );
        assert_eq!(measure_of(&points, &span), attributes, "{operation}");
    }
}

#[test]
fn shell_047_a_try_to_which_no_answer_came_holds_no_status() {
    let started = sign_in_unanswered();

    let (span, measure) = span_and_measure(&started, SIGN_IN);

    let attributes = attributes(&span);
    assert_eq!(attributes.get("http.response.status_code"), None, "{span}");
    assert_eq!(measure, attributes);
}

#[test]
fn shell_047_a_try_of_a_batch_of_the_telemetry_is_no_span() {
    let started = sent_once();
    read_sessions(&started, 1);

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

    let (span, measure) = failed_read(&started, refused(500, "request.internal_error"));

    let attributes = attributes(&span);
    assert_eq!(attributes["error.type"], text("request.internal_error"));
    assert_eq!(attributes["http.response.status_code"], integer(500));
    assert_eq!(span["status"], json!({ "code": 2 }));
    assert_eq!(measure, attributes);
}

#[test]
fn shell_052_a_try_that_succeeded_holds_no_error_type_and_no_status() {
    let started = sending();

    let batches = sent_after_a_read(&started);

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

        let (span, measure) = failed_read(&started, refused_undocumented(status, code));

        assert_eq!(attributes(&span)["error.type"], text("_OTHER"), "{code}");
        assert_eq!(span["status"], json!({ "code": 2 }));
        assert_eq!(measure, attributes(&span), "{code}");
    }
}

#[test]
fn shell_052_an_answer_that_the_copy_doesnt_document_is_undocumented() {
    let started = sending();
    let reply = Reply::undocumented(202, "application/json", b"{}".to_vec());

    let (span, measure) = failed_read(&started, reply);

    let attributes = attributes(&span);
    assert_eq!(attributes["error.type"], text("undocumented"));
    assert_eq!(attributes["http.response.status_code"], integer(202));
    assert_eq!(span["status"], json!({ "code": 2 }));
    assert_eq!(measure, attributes);
}

#[test]
fn shell_052_a_connection_that_ends_first_is_a_connection_error_and_a_try_that_cant_be_made_other()
{
    let started = sign_in_unanswered();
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
    started.device.pass_the_next_wait_of(ANSWER_WAIT);
    assert!(joined("the request ends", request).is_err());

    let (span, measure) = span_and_measure(&started, CURRENT);

    let attributes = attributes(&span);
    assert_eq!(attributes["error.type"], text("timeout"));
    assert_eq!(attributes.get("http.response.status_code"), None);
    assert_eq!(span["status"], json!({ "code": 2 }));
    assert_eq!(measure, attributes);
}

#[test]
fn shell_047_a_try_after_the_first_holds_its_resend_count() {
    let started = sending();
    let tries = [overloaded(), overloaded(), Reply::json(200, &session())].map(|reply| (reply, 0));
    session_read_in_timed_tries(&started, &tries, 0).expect("the third try succeeds");

    let batches = sent(&started, 3);

    let tried: Vec<BTreeMap<String, Value>> = spans(&batches[0])
        .iter()
        .filter(|span| span["name"] == CURRENT)
        .map(attributes)
        .collect();
    let counts: Vec<Option<&Value>> = tried
        .iter()
        .map(|span| span.get("http.request.resend_count"))
        .collect();
    assert_eq!(counts, [None, Some(&integer(1)), Some(&integer(2))]);
    assert_eq!(tried[0]["error.type"], text("request.overloaded"));
    assert_eq!(tried[2].get("error.type"), None);
    // Each try is a measure with its span's attributes but the resend count: the first two tries
    // are of one set, whose point counts both, and the third of another.
    let measure = |at: usize| {
        let mut measure = tried[at].clone();
        measure.remove("http.request.resend_count");
        measure
    };
    assert_eq!(measure(0), measure(1));
    let measures: Vec<(BTreeMap<String, Value>, Value)> =
        points_of(&batches[1], "/v1/users/me/sessions/current")
            .iter()
            .map(|point| (attributes(point), point["count"].clone()))
            .collect();
    assert_eq!(measures.len(), 2, "{measures:?}");
    assert!(measures.contains(&(measure(1), json!("2"))), "{measures:?}");
    assert!(measures.contains(&(measure(2), json!("1"))), "{measures:?}");
}

#[test]
fn shell_047_each_tries_span_runs_from_its_start_to_its_end_by_the_devices_time() {
    let started = sending();
    // The first try runs from 0 to 100 ms, the wait before the second from 100 to 300 ms, and the
    // second try from 300 to 700 ms.
    let tries = [(overloaded(), 100), (Reply::json(200, &session()), 400)];
    session_read_in_timed_tries(&started, &tries, 200).expect("the second try succeeds");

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
fn shell_047_the_span_of_each_try_links_to_the_trace_context_of_its_own_answer() {
    let started = sending();
    let links = [(TRACE_ID, "1111111111111111"), (OTHER_TRACE_ID, SPAN_ID)];
    let naming = |reply: Reply, (trace_id, span_id): (&str, &str)| {
        let timing = format!("trace;desc=00-{trace_id}-{span_id}-01");
        (reply.untraced().header("Server-Timing", &timing), 0)
    };
    let tries = [
        naming(overloaded(), links[0]),
        naming(Reply::json(200, &session()), links[1]),
    ];
    session_read_in_timed_tries(&started, &tries, 0).expect("the second try succeeds");

    let spans = spans_sent(&started);

    let linked: Vec<Value> = spans
        .iter()
        .filter(|span| span["name"] == CURRENT)
        .map(|span| span["links"].clone())
        .collect();
    let expected =
        links.map(|(trace_id, span_id)| json!([{ "traceId": trace_id, "spanId": span_id }]));
    assert_eq!(linked, expected);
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
        read_session(&started, reply);

        let span = span_named(&spans_sent(&started), CURRENT);

        assert_eq!(span["links"], json!([]), "{timing}");
    }
}

#[test]
fn shell_047_the_length_of_a_try_is_a_measure_with_its_attributes() {
    let started = sending();
    let read = [(Reply::json(200, &session()), 250)];
    session_read_in_timed_tries(&started, &read, 0).expect("the session is read");

    let batches = sent(&started, 3);

    let points = points_of(&batches[1], "/v1/users/me/sessions/current");
    assert_eq!(points.len(), 1, "{points:?}");
    let point = &points[0];
    assert_eq!(attributes(point), attributes_of_a_read());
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

#[test]
fn shell_047_a_try_for_which_the_generator_gives_no_number_is_no_span_and_no_measure() {
    let started = read_with_no_number();

    let batches = sent(&started, 3);

    let spans = spans(&batches[0]);
    assert!(
        !names(&spans).iter().any(|name| name == CURRENT),
        "{spans:?}"
    );
    assert_eq!(points_of(&batches[1], path(CURRENT)), Vec::<Value>::new());
}
