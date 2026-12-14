//! What the shell tests of the telemetry read of the batches that the stand-in took, which hold the
//! JSON of the requests of the OpenTelemetry Protocol: their spans, log records, metric, points and
//! resource, the attributes, the names and the events of what they hold, the values of attributes,
//! and the digits of an ID.

use std::collections::BTreeMap;

use serde_json::{Value, json};
use test_support::Received;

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

/// Whether `id` is `length` digits of hexadecimal, in small letters.
pub fn is_hex(id: &str, length: usize) -> bool {
    id.len() == length
        && id
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}
