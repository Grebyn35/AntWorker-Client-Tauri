//! The `traceparent` that a try of a request carries (SHELL-056).

use std::thread;

use serde_json::Value;
use test_support::{Received, Reply};

use crate::support::telemetry::{
    CAPABILITIES, CONSENT, consent, consent_lines, path, read_capabilities, sending, sent, spans,
};
use crate::support::{
    CURRENT, Started, current, joined, overloaded, send_in, session, signed_out,
    started_with_a_session,
};

/// The `traceparent` of `span`, a span that a batch holds, as SHELL-056 writes it.
fn traceparent_of(span: &Value) -> String {
    let id = |name: &str| span[name].as_str().expect("an ID").to_owned();
    format!("00-{}-{}-01", id("traceId"), id("spanId"))
}

/// The `traceparent` of each request of `operation` that the stand-in of `started` took, in the
/// order in which they came.
fn carried(started: &Started, operation: &str) -> Vec<Option<String>> {
    started
        .api
        .requests()
        .iter()
        .filter(|request| request.path == path(operation))
        .map(|request| request.header("traceparent").map(str::to_owned))
        .collect()
}

/// Whether `request` carries no `traceparent`.
fn carries_none(request: &Received) -> bool {
    request.header("traceparent").is_none()
}

#[test]
fn shell_056_each_try_that_begins_while_the_shell_may_send_carries_the_traceparent_of_its_span() {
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

    let spans = spans(&sent(&started, 3)[0]);

    let expected: Vec<Option<String>> = spans
        .iter()
        .filter(|span| span["name"] == CURRENT)
        .map(|span| Some(traceparent_of(span)))
        .collect();
    assert_eq!(expected.len(), 2);
    assert_ne!(expected[0], expected[1]);
    assert_eq!(carried(&started, CURRENT), expected);
}

#[test]
fn shell_056_no_try_carries_one_before_the_shell_knows_of_the_consent_nor_a_batch() {
    let started = sending();

    let batches = sent(&started, 3);

    assert_eq!(carried(&started, CAPABILITIES), [None]);
    assert_eq!(carried(&started, CONSENT), [None]);
    let opens = started.api.wait_for_opens(1);
    assert!(carries_none(&opens[0]), "{:?}", opens[0].headers);
    assert!(batches.iter().all(carries_none));
}

#[test]
fn shell_056_no_try_carries_one_with_no_session_where_the_telemetry_isnt_offered_or_withheld() {
    // The first two apps may send what they hold, until the test takes away the session's tokens
    // of the one, and the offer of the telemetry of the other.
    let signed_out_app = sending();
    signed_out(&signed_out_app);
    read_capabilities(&signed_out_app, Some(true));
    assert_eq!(carried(&signed_out_app, CAPABILITIES), [None, None]);
    drop(signed_out_app);

    let unoffered = sending();
    read_capabilities(&unoffered, Some(false));
    unoffered.api.reply(CURRENT, Reply::json(200, &session()));
    unoffered.send(current()).expect("the session is read");
    assert_eq!(carried(&unoffered, CURRENT), [None]);
    drop(unoffered);

    let withheld = started_with_a_session();
    withheld.api.reply(CONSENT, consent(false));
    read_capabilities(&withheld, Some(true));
    assert_eq!(consent_lines(&withheld, 1), ["withheld"]);
    withheld.api.reply(CURRENT, Reply::json(200, &session()));
    withheld.send(current()).expect("the session is read");
    assert_eq!(carried(&withheld, CURRENT), [None]);
}
