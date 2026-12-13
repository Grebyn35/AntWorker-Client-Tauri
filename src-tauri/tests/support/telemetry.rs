//! What the shell tests of the telemetry share: an app that sends its telemetry, the lines, the
//! read of the session in two tries and the requests of as many sets of the values of a measure's
//! attributes as a test asks for, the batches that the stand-in took, the wait for the line of a
//! try of one, and the records in them.

use std::collections::BTreeMap;
use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Received, Reply};

use super::{
    CURRENT, OPEN, Started, current, joined, overloaded, plain, send_aside, send_line, session,
    started_with_a_session,
};

/// The read of the deployment's capabilities.
pub const CAPABILITIES: &str = "GET /v1/capabilities";

/// The read of the person's consent.
pub const CONSENT: &str = "GET /v1/users/me/telemetry-consent";

/// The operation that takes the spans.
pub const TRACES: &str = "POST /v1/users/me/telemetry/traces";

/// The operation that takes the measures.
pub const METRICS: &str = "POST /v1/users/me/telemetry/metrics";

/// The operation that takes the lines of the log.
pub const LOGS: &str = "POST /v1/users/me/telemetry/logs";

/// How long the shell waits before it sends what it holds (SHELL-048).
pub const SEND_EVERY: Duration = Duration::from_secs(60);

/// The capabilities of a deployment whose `features` hold `client_telemetry` as `offered`, or
/// lack it where `offered` is `None`.
pub fn capabilities(offered: Option<bool>) -> Value {
    let mut features = json!({ "email": true });
    if let Some(offered) = offered {
        features["client_telemetry"] = json!(offered);
    }
    json!({ "features": features, "sign_in_providers": [], "terms_of_service": null })
}

/// The answer of the person's consent, `consented`.
pub fn consent(consented: bool) -> Reply {
    Reply::json(200, &json!({ "consented": consented }))
}

/// Has the stand-in take each batch, as the protocol's full success.
pub fn taking(started: &Started) {
    for operation in [TRACES, METRICS, LOGS] {
        started.api.reply(operation, Reply::json(200, &json!({})));
    }
}

/// Sends the read of the capabilities, as the window's start does, which the stand-in answers
/// with the capabilities of `offered`.
pub fn read_capabilities(started: &Started, offered: Option<bool>) {
    started
        .api
        .reply(CAPABILITIES, Reply::json(200, &capabilities(offered)));
    started
        .send(json!({ "operation": CAPABILITIES }))
        .expect("the capabilities are read");
}

/// An app that sends what it holds once its wait passes: its store of secrets held a session's
/// tokens, the capabilities that it read offer the telemetry, and the person consents. It is in
/// the wait of [`SEND_EVERY`]. The stream opens as the shell takes up the store's tokens, at the
/// read of the capabilities, whose answer the stand-in holds until the stream's open has ended,
/// so that the open's line and span are the oldest that the shell holds (STARTUP-013).
pub fn sending() -> Started {
    let started = started_with_a_session();
    started.api.reply(CONSENT, consent(true));
    taking(&started);
    let offered = Reply::json(200, &capabilities(Some(true))).held();
    started.api.reply(CAPABILITIES, offered);
    let read = send_aside(&started, json!({ "operation": CAPABILITIES }));
    let opened = started.wait_for_line("request.answered");
    assert_eq!(opened["operation"], OPEN);
    started.api.release();
    joined("the capabilities are read", read).expect("the capabilities are read");
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    started
}

/// Has the shell of `started`, an app that [`sending`] started, hold `lines` lines in all, the
/// last of them the window's.
pub fn hold_lines(started: &Started, lines: usize) {
    started.wait_for_line("telemetry.consent");
    let written = started.log_lines().len();
    for _ in written..lines {
        send_line(started, "window.line");
    }
    started.wait_for_lines("window.line", lines - written);
    assert_eq!(started.log_lines().len(), lines);
}

/// Reads the session of `started`, an app that [`sending`] started, in two tries: the stand-in
/// turns the first away with `request.overloaded`, and answers the second with the session.
pub fn session_read_in_two_tries(started: &Started) {
    started
        .api
        .replies(CURRENT, vec![overloaded(), Reply::json(200, &session())]);
    let request = send_aside(started, current());
    // The telemetry's wait, the request's 30 seconds, and the wait before its second try.
    started.device.wait_until_shell_is_in_waits(3);
    started.device.pass_the_last_wait();
    joined("the request ends", request).expect("the second try succeeds");
}

/// Sends `count` requests, each of a set of the values of the attributes of its measure of its
/// own: reads of the person, of the session and of the workspaces, each answered with a status of
/// [`undocumented`] and the body `[]`, of `application/json`, which the copy documents for none of
/// them, so that each ends with a failure of the kind `undocumented` (SHELL-023). They bring the
/// shell to SHELL-046's bound on the sets of its measures, or past it, which TEST-04 allows of
/// answers that the copy doesn't document (ADR-0038).
///
/// # Panics
///
/// Panics where `count` is more than those operations and statuses make sets of, and where a
/// request ends otherwise.
pub fn sets_of_their_own(started: &Started, count: usize) {
    let operations = ["GET /v1/users/me", CURRENT, "GET /v1/workspaces"];
    let mut sets = operations
        .iter()
        .flat_map(|operation| undocumented().map(move |status| (*operation, status)));
    for _ in 0..count {
        let (operation, status) = sets.next().expect("enough sets");
        let reply = Reply::undocumented(status, "application/json", b"[]".to_vec());
        started.api.reply(operation, reply);
        assert_eq!(
            started.send(plain(operation)),
            Err(json!({ "kind": "undocumented" })),
            "{operation} {status}"
        );
    }
}

/// The statuses that [`sets_of_their_own`] answers with: 200 to 599, but those of an answer that
/// holds no body.
fn undocumented() -> impl Iterator<Item = u16> {
    (200..=599).filter(|status| ![204, 205, 304].contains(status))
}

/// The reads of the consent that the stand-in took.
pub fn consent_reads(started: &Started) -> Vec<Received> {
    started
        .api
        .requests()
        .into_iter()
        .filter(|request| request.path == path(CONSENT))
        .collect()
}

/// The values of the lines `telemetry.consent` of `started`'s log, once it holds `count`.
pub fn consent_lines(started: &Started, count: usize) -> Vec<Value> {
    of_consent_lines(started, count, "consent")
}

/// The level of each line `telemetry.consent` of `started`'s log, once it holds `count`.
pub fn consent_levels(started: &Started, count: usize) -> Vec<Value> {
    of_consent_lines(started, count, "level")
}

/// What each line `telemetry.consent` of `started`'s log holds under `key`, once it holds `count`.
fn of_consent_lines(started: &Started, count: usize, key: &str) -> Vec<Value> {
    started
        .wait_for_lines("telemetry.consent", count)
        .into_iter()
        .map(|line| line[key].clone())
        .collect()
}

/// The requests of the telemetry's operations that the stand-in took, in their order.
pub fn batches(started: &Started) -> Vec<Received> {
    started
        .api
        .requests()
        .into_iter()
        .filter(|request| request.path.starts_with("/v1/users/me/telemetry/"))
        .collect()
}

/// Ends the shell's wait to send, and gives the requests of the telemetry that the stand-in takes
/// after it, once it has taken `count` of them.
pub fn sent(started: &Started, count: usize) -> Vec<Received> {
    let before = batches(started).len();
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    started.device.pass_the_wait_of(SEND_EVERY);
    super::wait_for(&format!("the stand-in took {count} batches"), || {
        let taken = batches(started);
        (taken.len() >= before + count).then(|| taken[before..].to_vec())
    })
}

/// Waits until the log of `started` holds the line of a try of a batch of `operation`.
pub fn wait_for_try(started: &Started, operation: &str) {
    super::wait_for(&format!("a try of {operation}"), || {
        started
            .log_lines()
            .into_iter()
            .find(|line| line["operation"] == operation)
    });
}

/// The path of `operation`.
pub fn path(operation: &str) -> &str {
    operation
        .split_once(' ')
        .map_or(operation, |(_, path)| path)
}

/// The spans of `batch`, a batch of the traces.
pub fn spans(batch: &Received) -> Vec<Value> {
    list(&batch.json(), "/resourceSpans/0/scopeSpans/0/spans")
}

/// The log records of `batch`, a batch of the lines.
pub fn records(batch: &Received) -> Vec<Value> {
    list(&batch.json(), "/resourceLogs/0/scopeLogs/0/logRecords")
}

/// The metric of `batch`, a batch of the measures.
pub fn metric(batch: &Received) -> Value {
    batch
        .json()
        .pointer("/resourceMetrics/0/scopeMetrics/0/metrics/0")
        .cloned()
        .expect("a batch of the measures holds a metric")
}

/// The points of `batch`, a batch of the measures.
pub fn points(batch: &Received) -> Vec<Value> {
    list(&metric(batch), "/histogram/dataPoints")
}

/// The points of `batch`, a batch of the measures, whose `url.template` is `template`.
pub fn points_of(batch: &Received, template: &str) -> Vec<Value> {
    points(batch)
        .into_iter()
        .filter(|point| attributes(point)["url.template"] == text(template))
        .collect()
}

/// The resource of `batch`'s first, by the names of its attributes.
pub fn resource(batch: &Received) -> BTreeMap<String, Value> {
    let body = batch.json();
    let first = ["resourceSpans", "resourceMetrics", "resourceLogs"]
        .into_iter()
        .find_map(|key| body.pointer(&format!("/{key}/0/resource")).cloned())
        .expect("a batch holds a resource");
    attributes(&first)
}

/// The attributes of `record`, a span, a point, a log record or a resource, each by its name,
/// as its value.
pub fn attributes(record: &Value) -> BTreeMap<String, Value> {
    list(record, "/attributes")
        .into_iter()
        .map(|attribute| {
            (
                attribute["key"].as_str().expect("a key").to_owned(),
                attribute["value"].clone(),
            )
        })
        .collect()
}

/// The names of `spans`.
pub fn names(spans: &[Value]) -> Vec<String> {
    spans
        .iter()
        .map(|span| span["name"].as_str().expect("a name").to_owned())
        .collect()
}

/// The events of `records`.
pub fn events(records: &[Value]) -> Vec<String> {
    records
        .iter()
        .map(|record| record["eventName"].as_str().expect("an event").to_owned())
        .collect()
}

/// The value of a text, as an attribute holds it.
pub fn text(text: &str) -> Value {
    json!({ "stringValue": text })
}

/// The value of an integer, as an attribute holds it.
pub fn integer(number: u64) -> Value {
    json!({ "intValue": number.to_string() })
}

/// The list at `pointer` in `value`, or none where it holds none.
fn list(value: &Value, pointer: &str) -> Vec<Value> {
    value
        .pointer(pointer)
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
}
