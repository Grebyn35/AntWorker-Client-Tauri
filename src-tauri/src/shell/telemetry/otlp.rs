//! What the shell sends of what it held, as the requests of the OpenTelemetry Protocol over HTTP
//! (OTLP/HTTP) in its JSON form, of version 1.12.0, which the contract's three telemetry
//! operations take (SHELL-048, SHELL-051): the keys of an object in lowerCamelCase, a trace's and a span's ID
//! in hexadecimal, a kind and a severity as their numbers, and a 64-bit integer, a time among
//! them, as a decimal text.

use std::time::{SystemTime, UNIX_EPOCH};

use serde_json::{Value, json};

use super::held::{self, Line, Series, Span, Taken, hex};
use super::names::{
    ERROR_TYPE, METHOD, REQUEST, REQUEST_DURATION, RESEND_COUNT, STATUS_CODE, URL_TEMPLATE,
};
use crate::shell::log::Level;

/// The most bytes of a batch's body, which the contract's operations take at most.
pub const BATCH_BOUND: usize = 1_048_576;

/// The operation that takes the spans.
pub const TRACES: &str = "POST /v1/users/me/telemetry/traces";

/// The operation that takes the metrics.
pub const METRICS: &str = "POST /v1/users/me/telemetry/metrics";

/// The operation that takes the lines of the log.
pub const LOGS: &str = "POST /v1/users/me/telemetry/logs";

/// What the telemetry is of: the app, by its identifier as its `service.name`, and its version
/// as its `service.version`.
pub struct Resource {
    pub name: String,
    pub version: String,
}

/// The batches of `taken`, of the app of `resource`, each by the name of the operation that takes
/// it: the spans, the metrics and the lines, in that order, each kind in as few batches of at most
/// [`BATCH_BOUND`] bytes as hold it, and none of a kind that `taken` holds nothing of.
pub fn batches(taken: &Taken, resource: &Resource) -> Vec<(&'static str, Vec<u8>)> {
    let resource = json!({
        "attributes": [
            attribute("service.name", text(&resource.name)),
            attribute("service.version", text(&resource.version)),
        ],
    });
    let spans = taken.spans.iter().map(span).collect();
    let points = taken
        .series
        .iter()
        .map(|(series, histogram)| point(series, histogram, taken))
        .collect();
    let lines = taken.lines.iter().map(line).collect();
    let traces = split(
        spans,
        |spans| json!({ "resourceSpans": [{ "resource": resource, "scopeSpans": [{ "spans": spans }] }] }),
    );
    let metrics = split(points, |points| {
        let metric = json!({
            "name": REQUEST_DURATION.name,
            "description": REQUEST_DURATION.description,
            "unit": REQUEST_DURATION.unit,
            "histogram": { "aggregationTemporality": 1, "dataPoints": points },
        });
        json!({ "resourceMetrics": [{ "resource": resource, "scopeMetrics": [{ "metrics": [metric] }] }] })
    });
    let logs = split(
        lines,
        |lines| json!({ "resourceLogs": [{ "resource": resource, "scopeLogs": [{ "logRecords": lines }] }] }),
    );
    let named = |name: &'static str| move |batch| (name, batch);
    traces
        .into_iter()
        .map(named(TRACES))
        .chain(metrics.into_iter().map(named(METRICS)))
        .chain(logs.into_iter().map(named(LOGS)))
        .collect()
}

/// `items` in as few batches as hold them, each the JSON of `wrap` of its items, of at most
/// [`BATCH_BOUND`] bytes, but a batch of one item that is longer by itself: none where `items` is
/// empty. A batch's length is counted as JSON writes it with no spaces, in which a list of items
/// is each item's text apart by commas, between brackets.
fn split(items: Vec<Value>, wrap: impl Fn(Vec<Value>) -> Value) -> Vec<Vec<u8>> {
    let envelope = wrap(Vec::new()).to_string().len();
    let mut batches = Vec::new();
    let mut batch: Vec<Value> = Vec::new();
    let mut length = envelope;
    for item in items {
        let item_length = item.to_string().len();
        let comma = usize::from(!batch.is_empty());
        if !batch.is_empty() && length + comma + item_length > BATCH_BOUND {
            batches.push(wrap(std::mem::take(&mut batch)).to_string().into_bytes());
            length = envelope;
        }
        length += usize::from(!batch.is_empty()) + item_length;
        batch.push(item);
    }
    if !batch.is_empty() {
        batches.push(wrap(batch).to_string().into_bytes());
    }
    batches
}

/// The span of a try of a request (SHELL-047).
fn span(span: &Span) -> Value {
    let request = &span.request;
    let mut attributes = vec![
        (METHOD, text(held::method(request.operation.method))),
        (URL_TEMPLATE, text(request.operation.path)),
    ];
    if let Some(status) = request.ended.status() {
        attributes.push((STATUS_CODE, integer(u64::from(status))));
    }
    if let Some(error) = request.ended.error() {
        attributes.push((ERROR_TYPE, text(error)));
    }
    if request.tried > 1 {
        attributes.push((RESEND_COUNT, integer(u64::from(request.tried - 1))));
    }
    let links: Vec<Value> = request
        .link
        .iter()
        .map(|link| json!({ "traceId": link.trace_id, "spanId": link.span_id }))
        .collect();
    let mut span = json!({
        "traceId": hex(&span.ids.trace_id),
        "spanId": hex(&span.ids.span_id),
        "name": request.operation.name,
        "kind": REQUEST.kind,
        "startTimeUnixNano": nanos(request.start),
        "endTimeUnixNano": nanos(request.end),
        "attributes": listed(attributes, REQUEST.attributes),
        "links": links,
    });
    if request.ended.error().is_some() {
        span["status"] = json!({ "code": 2 });
    }
    span
}

/// The point of `series`, whose measures `histogram` adds up, from the time from which `taken`
/// held them to the time at which it was taken.
fn point(series: &Series, histogram: &held::Histogram, taken: &Taken) -> Value {
    let mut attributes = vec![
        (METHOD, text(series.method)),
        (URL_TEMPLATE, text(series.template)),
    ];
    if let Some(status) = series.status {
        attributes.push((STATUS_CODE, integer(u64::from(status))));
    }
    if let Some(error) = series.error {
        attributes.push((ERROR_TYPE, text(error)));
    }
    let buckets: Vec<String> = histogram.buckets.iter().map(u64::to_string).collect();
    json!({
        "attributes": listed(attributes, REQUEST_DURATION.attributes),
        "startTimeUnixNano": nanos(taken.from),
        "timeUnixNano": nanos(taken.to),
        "count": histogram.count.to_string(),
        "sum": histogram.sum,
        "bucketCounts": buckets,
        "explicitBounds": REQUEST_DURATION.bounds(),
        "min": histogram.min,
        "max": histogram.max,
    })
}

/// The record of a line of the log: its time, its level as a severity, its event as its event's
/// name and its body, the half that wrote it and its values as its attributes, and the IDs of the
/// span of the try that it is about, where it is about one.
fn line(line: &Line) -> Value {
    let severity = match line.level {
        Level::Info => 9,
        Level::Warn => 13,
        Level::Error => 17,
    };
    let attributes: Vec<Value> = std::iter::once(attribute("half", text(&line.half)))
        .chain(
            line.values
                .iter()
                .map(|(name, value)| attribute(name, text(value))),
        )
        .collect();
    let mut record = json!({
        "timeUnixNano": nanos(line.time),
        "severityNumber": severity,
        "severityText": line.level.name(),
        "eventName": line.event,
        "body": text(&line.event),
        "attributes": attributes,
    });
    if let Some(span) = line.span {
        record["traceId"] = json!(hex(&span.trace_id));
        record["spanId"] = json!(hex(&span.span_id));
    }
    record
}

/// The attributes of `attributes` whose names `names` lists, as the list of a span or a metric
/// does (CODE-22).
fn listed(attributes: Vec<(&str, Value)>, names: &[&str]) -> Vec<Value> {
    attributes
        .into_iter()
        .filter(|(name, _)| names.contains(name))
        .map(|(name, value)| attribute(name, value))
        .collect()
}

/// An attribute of `name` and `value`.
fn attribute(name: &str, value: Value) -> Value {
    json!({ "key": name, "value": value })
}

/// The value of a text.
fn text(text: &str) -> Value {
    json!({ "stringValue": text })
}

/// The value of an integer, which the protocol writes as a decimal text.
fn integer(number: u64) -> Value {
    json!({ "intValue": number.to_string() })
}

/// The nanoseconds of `time` since the start of 1970, as a decimal text, or `0` for a time before
/// it.
fn nanos(time: SystemTime) -> String {
    time.duration_since(UNIX_EPOCH)
        .map_or(0, |since| since.as_nanos())
        .to_string()
}
