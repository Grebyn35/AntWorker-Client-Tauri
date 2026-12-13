//! When and how the shell sends what it holds (SHELL-048, SHELL-051), and what a batch's failure
//! does (SHELL-050).

use std::thread;

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::telemetry::{
    CONSENT, LOGS, METRICS, SEND_EVERY, TRACES, attributes, batches, consent, integer, metric,
    path, points, read_capabilities, records, resource, sending, sent, spans, text,
};
use crate::support::{
    CURRENT, REFRESH, Started, app, expired, joined, refused, renewed, send_in, send_line, session,
};

/// The read of the current session.
fn current() -> Value {
    json!({ "operation": CURRENT })
}

/// Waits until the shell of `started` has begun `count` waits of [`SEND_EVERY`] in all.
fn wait_for_waits(started: &Started, count: usize) {
    crate::support::wait_for(&format!("the shell began {count} waits to send"), || {
        (started.device.waits_begun(SEND_EVERY) >= count).then_some(())
    });
}

#[test]
fn shell_048_the_spans_the_measures_and_the_lines_go_in_that_order_once_the_wait_has_passed() {
    let started = sending();
    assert!(batches(&started).is_empty());

    let batches = sent(&started, 3);

    let paths: Vec<&str> = batches.iter().map(|batch| batch.path.as_str()).collect();
    assert_eq!(paths, [path(TRACES), path(METRICS), path(LOGS)]);
    for batch in &batches {
        assert_eq!(batch.header("content-type"), Some("application/json"));
        assert_eq!(batch.header("authorization"), Some("Bearer A0"));
        let resource = resource(batch);
        assert_eq!(resource["service.name"], text(&app(&started)));
        assert_eq!(resource["service.version"], text(&started.version()));
        assert_eq!(resource.len(), 2);
    }
}

#[test]
fn shell_048_the_shell_waits_again_and_sends_nothing_to_an_operation_of_whose_kind_it_holds_nothing()
 {
    let started = sending();
    sent(&started, 3);
    wait_for_waits(&started, 2);
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    send_line(&started, "after.sending");

    let second = sent(&started, 1);
    wait_for_waits(&started, 3);

    assert_eq!(second[0].path, path(LOGS));
    assert_eq!(batches(&started).len(), 4);
}

#[test]
fn shell_048_a_change_of_the_tokens_or_an_answer_of_the_capabilities_ends_the_wait() {
    let started = sending();
    read_capabilities(&started, Some(true));
    wait_for_waits(&started, 2);
    started
        .api
        .replies(CURRENT, vec![expired(), Reply::json(200, &session())]);
    started.api.reply(REFRESH, renewed("A1", "R1"));
    started.send(current()).expect("the session is read");
    // The new tokens end the second wait, and the shell asks for their consent, and waits again.
    wait_for_waits(&started, 3);
    assert_eq!(started.device.waits_of(SEND_EVERY), 1);

    let batches = sent(&started, 3);

    assert_eq!(batches[0].header("authorization"), Some("Bearer A1"));
}

#[test]
fn shell_051_a_line_is_a_log_record_of_its_time_severity_event_half_and_values() {
    let started = sending();
    for level in ["warn", "error"] {
        let line = json!({ "line": { "level": level, "event": "window.failed", "values": { "kind": "Io" } } });
        assert_eq!(started.command("log", line), Ok(Value::Null));
    }

    let records = records(&sent(&started, 3)[2]);

    let first = &records[0];
    assert_eq!(first["eventName"], "app.started");
    assert_eq!(first["body"], text("app.started"));
    assert_eq!(first["severityNumber"], 9);
    assert_eq!(first["severityText"], "info");
    assert_eq!(first["timeUnixNano"], "1767323045678000000");
    assert_eq!(attributes(first)["half"], text("shell"));
    assert_eq!(attributes(first)["version"], text(&started.version()));
    let failed: Vec<&Value> = records
        .iter()
        .filter(|record| record["eventName"] == "window.failed")
        .collect();
    let severities: Vec<(Value, Value)> = failed
        .iter()
        .map(|record| {
            (
                record["severityNumber"].clone(),
                record["severityText"].clone(),
            )
        })
        .collect();
    assert_eq!(
        severities,
        [(json!(13), json!("warn")), (json!(17), json!("error"))]
    );
    assert_eq!(attributes(failed[0])["half"], text("window"));
    assert_eq!(attributes(failed[0])["kind"], text("Io"));
}

#[test]
fn shell_051_the_record_of_a_line_about_a_try_holds_its_spans_ids_and_no_other_record_holds_any() {
    let started = sending();
    started.api.reply(CURRENT, Reply::json(200, &session()));
    started.send(current()).expect("the session is read");

    let batches = sent(&started, 3);

    let ids = |item: &Value| (item["traceId"].clone(), item["spanId"].clone());
    let spans: Vec<(Value, Value)> = spans(&batches[0]).iter().map(ids).collect();
    let records = records(&batches[2]);
    let about_tries: Vec<&Value> = records
        .iter()
        .filter(|record| attributes(record).contains_key("try"))
        .collect();
    let operations: Vec<Value> = about_tries
        .iter()
        .map(|record| attributes(record)["operation"].clone())
        .collect();
    assert!(operations.contains(&text(CURRENT)), "{operations:?}");
    for record in &about_tries {
        assert!(spans.contains(&ids(record)), "{record}");
    }
    let others = records.len() - about_tries.len();
    assert!(others > 0);
    for record in records
        .iter()
        .filter(|record| !about_tries.contains(record))
    {
        assert_eq!(record.get("traceId"), None, "{record}");
        assert_eq!(record.get("spanId"), None, "{record}");
    }
}

#[test]
fn shell_051_the_measures_are_a_histogram_of_delta_temporality_in_its_buckets() {
    let started = sending();
    started
        .api
        .replies(CURRENT, vec![Reply::json(200, &session()).held(); 2]);
    for (read, milliseconds) in [(1, 250), (2, 251)] {
        let window = started.window();
        let request = thread::spawn(move || send_in(&window, current()));
        crate::support::wait_for("the stand-in holds the read", || {
            let reads = started
                .api
                .requests()
                .iter()
                .filter(|request| request.path == "/v1/users/me/sessions/current")
                .count();
            (reads == read).then_some(())
        });
        started.device.move_clock(milliseconds);
        started.api.release();
        joined("the request ends", request).expect("the session is read");
    }

    let batch = &sent(&started, 3)[1];

    let metric = metric(batch);
    assert_eq!(metric["name"], "http.client.request.duration");
    assert_eq!(metric["unit"], "s");
    assert_eq!(metric["histogram"]["aggregationTemporality"], 1);
    let point = points(batch)
        .into_iter()
        .find(|point| attributes(point)["url.template"] == text("/v1/users/me/sessions/current"))
        .expect("a point of the reads");
    assert_eq!(
        point["explicitBounds"],
        json!([
            0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.25, 0.5, 0.75, 1.0, 2.5, 5.0, 7.5, 10.0
        ])
    );
    let mut buckets = vec!["0"; 15];
    buckets[6] = "1";
    buckets[7] = "1";
    assert_eq!(point["bucketCounts"], json!(buckets));
    assert_eq!(point["count"], "2");
    assert_eq!(point["min"], json!(0.25));
    assert_eq!(point["max"], json!(0.251));
    assert_eq!(point["startTimeUnixNano"], "1767323045678000000");
    assert_eq!(point["timeUnixNano"], "1767323046179000000");
    assert_eq!(
        attributes(&point)["http.response.status_code"],
        integer(200)
    );
}

#[test]
fn shell_048_the_lines_go_in_as_few_batches_of_at_most_1048576_bytes_as_hold_them() {
    let started = sending();
    started.wait_for_line("telemetry.consent");
    let written = started.log_lines().len();
    let values: serde_json::Map<String, Value> = (0..8)
        .map(|value| (format!("value_{value}"), json!("x".repeat(256))))
        .collect();
    for _ in 0..500 {
        let line = json!({ "line": { "level": "info", "event": "window.long", "values": values } });
        assert_eq!(started.command("log", line), Ok(Value::Null));
    }

    let batches = sent(&started, 4);

    let logs = &batches[2..];
    assert!(logs.iter().all(|batch| batch.path == path(LOGS)));
    let first = records(&logs[1]).first().cloned().expect("a record");
    assert!(logs[0].body.len() <= 1_048_576, "{}", logs[0].body.len());
    assert!(logs[1].body.len() <= 1_048_576, "{}", logs[1].body.len());
    assert!(logs[0].body.len() + 1 + first.to_string().len() > 1_048_576);
    let held = records(&logs[0]).len() + records(&logs[1]).len();
    assert_eq!(held, written + 500);
}

#[test]
fn shell_050_a_batch_that_fails_is_sent_no_more() {
    let started = sending();
    let unavailable = refused(503, "client_telemetry.collector_unavailable");
    started
        .api
        .replies(TRACES, vec![unavailable, Reply::json(200, &json!({}))]);
    sent(&started, 3);
    wait_for_waits(&started, 2);
    started.api.reply(CURRENT, Reply::json(200, &session()));
    started.send(current()).expect("the session is read");

    let batches = sent(&started, 3);

    let spans = crate::support::telemetry::spans(&batches[0]);
    assert_eq!(crate::support::telemetry::names(&spans), [CURRENT]);
}

#[test]
fn shell_050_a_refusal_of_consent_required_ends_the_sending_for_the_tokens() {
    let started = sending();
    started
        .api
        .reply(TRACES, refused(403, "client_telemetry.consent_required"));
    started.device.pass_the_wait_of(SEND_EVERY);
    wait_for_try(&started, TRACES);
    started.api.reply(CONSENT, consent(false));
    started
        .api
        .replies(CURRENT, vec![expired(), Reply::json(200, &session())]);
    started.api.reply(REFRESH, renewed("A1", "R1"));
    started.send(current()).expect("the session is read");
    // The new tokens' consent is asked, which the loop asks only once it has dealt with the
    // refusal.
    started.wait_for_lines("telemetry.consent", 2);

    assert_eq!(batches(&started).len(), 1);
    assert_eq!(started.device.waits_begun(SEND_EVERY), 1);
}

#[test]
fn shell_050_a_refusal_of_feature_disabled_ends_the_sending_until_the_next_capabilities() {
    let started = sending();
    started
        .api
        .reply(TRACES, refused(503, "request.feature_disabled"));
    started.device.pass_the_wait_of(SEND_EVERY);
    wait_for_try(&started, TRACES);
    started.api.reply(TRACES, Reply::json(200, &json!({})));
    read_capabilities(&started, Some(true));
    wait_for_waits(&started, 2);

    assert_eq!(batches(&started).len(), 1);
    let consents = started
        .api
        .requests()
        .iter()
        .filter(|request| request.path == path(CONSENT))
        .count();
    assert_eq!(consents, 1);
}

#[test]
fn shell_050_lines_that_went_are_counted_in_one_line_as_the_shell_takes_what_it_holds() {
    for (more, dropped) in [(0, None), (1, Some("1"))] {
        let started = sending();
        started.wait_for_line("telemetry.consent");
        let written = started.log_lines().len();
        for _ in written..512 + more {
            send_line(&started, "window.line");
        }

        sent(&started, 3);
        // The line comes before the batches, whose tries' lines the log writes in order after it.
        wait_for_try(&started, LOGS);

        let line = started
            .log_lines()
            .into_iter()
            .find(|line| line["event"] == "telemetry.dropped");
        let count = line.as_ref().map(|line| line["count"].clone());
        assert_eq!(count, dropped.map(Value::from), "{more}");
        if let Some(line) = line {
            assert_eq!(line["level"], "warn");
        }
    }
}

/// Waits until the log of `started` holds the line of a try of a batch of `operation`.
fn wait_for_try(started: &Started, operation: &str) {
    crate::support::wait_for(&format!("a try of {operation}"), || {
        started
            .log_lines()
            .into_iter()
            .find(|line| line["operation"] == operation)
    });
}
