//! When and how the shell sends what it holds (SHELL-048, SHELL-051), and what a batch's failure
//! does (SHELL-050).

use std::collections::BTreeSet;

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::telemetry::{
    LOGS, METRICS, SEND_EVERY, TRACES, attributes, batch_refused, batches, consent_lines,
    consent_reads, fail_to_read_capabilities, hold_lines, hold_refusal_of_batch, integer, metric,
    path, points_of, read_an_offer, read_capabilities, read_sessions, read_with_no_number, records,
    refusal_held_through_a_renewal, renew_and_tell_consent, renew_with_consent, resource,
    send_long_line, sending, sending_with_stream, sent, sent_after_a_read, sent_and_logged,
    sent_holding_lines, sent_once_and_given_a_line, session_read_in_timed_tries,
    session_read_in_two_tries, sets_of_their_own, spans, text, wait_for_no_wait, wait_for_waits,
    wait_until_sending_ends,
};
use crate::support::{
    CURRENT, Started, app, current, lines_so_far, log_so_far, nanos_at, refused, renew, session,
    signed_out, signed_out_and_in,
};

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
    let started = sent_once_and_given_a_line();

    let second = sent(&started, 1);
    wait_for_waits(&started, 3);

    assert_eq!(second[0].path, path(LOGS));
    assert_eq!(batches(&started).len(), 4);
}

#[test]
fn shell_048_a_change_of_the_tokens_or_an_answer_of_the_capabilities_ends_the_wait() {
    let started = sending();
    read_an_offer(&started, 2);
    renew(&started);
    // The new tokens end the second wait, and the shell asks for their consent, and waits again.
    wait_for_waits(&started, 3);
    assert_eq!(started.device.waits_of(SEND_EVERY), 1);

    let batches = sent(&started, 3);

    assert_eq!(batches[0].header("authorization"), Some("Bearer A1"));
}

#[test]
fn shell_048_the_shell_waits_to_send_nothing_once_it_keeps_no_session() {
    let started = sending();

    signed_out(&started);

    wait_for_no_wait(&started);
    assert_eq!(started.device.waits_begun(SEND_EVERY), 1);
}

#[test]
fn shell_048_the_shell_waits_to_send_nothing_once_the_capabilities_dont_offer_the_telemetry() {
    for offered in [Some(false), None] {
        let started = sending();

        read_capabilities(&started, offered, &Value::Null);

        wait_for_no_wait(&started);
        assert_eq!(started.device.waits_begun(SEND_EVERY), 1, "{offered:?}");
    }
}

#[test]
fn shell_048_the_shell_waits_to_send_nothing_after_a_refusal_of_feature_disabled() {
    let started = batch_refused(LOGS, refused(503, "request.feature_disabled"));

    read_capabilities(&started, Some(true), &Value::Null);

    // The shell waits again once the capabilities offer the telemetry again, and not before.
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    assert_eq!(started.device.waits_begun(SEND_EVERY), 2);
}

#[test]
fn shell_051_a_line_is_a_log_record_of_its_time_severity_event_half_and_values() {
    let started = sending();
    started.device.move_clock(1_000);
    for level in ["warn", "error"] {
        let line = json!({ "line": { "level": level, "event": "window.failed", "values": { "kind": "Io" } } });
        assert_eq!(started.command("log", line), Ok(Value::Null));
    }
    // The shell takes what it holds a second after the window's lines.
    started.device.move_clock(1_000);

    let records = records(&sent(&started, 3)[2]);

    let first = &records[0];
    assert_eq!(first["eventName"], "app.started");
    assert_eq!(first["body"], text("app.started"));
    assert_eq!(first["severityNumber"], 9);
    assert_eq!(first["severityText"], "info");
    assert_eq!(first["timeUnixNano"], nanos_at(0));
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
    for record in &failed {
        assert_eq!(record["timeUnixNano"], nanos_at(1_000), "{record}");
    }
    assert_eq!(attributes(failed[0])["half"], text("window"));
    assert_eq!(attributes(failed[0])["kind"], text("Io"));
}

#[test]
fn shell_051_a_records_values_are_its_lines_each_cut_to_256_characters() {
    let started = sending();
    // An answer that the copy doesn't document, whose problem gives another trace ID than its
    // `Server-Timing` does (TEST-04): one of 257 characters, a character past the bound.
    let trace_id = "é".repeat(257);
    let problem = json!({ "trace_id": trace_id });
    started.api.reply(
        CURRENT,
        Reply::problem(500, "request.internal_error", &problem),
    );
    assert!(started.send(current()).is_err());

    let records = records(&sent(&started, 3)[2]);

    let cut = "é".repeat(256);
    // The log tells the telemetry of a line before its writer writes it to the file.
    let line = log_so_far(&started)
        .into_iter()
        .find(|line| line["operation"] == CURRENT)
        .expect("the line of the read");
    assert_eq!(line["trace_id"], cut.as_str());
    let record = records
        .iter()
        .find(|record| attributes(record).get("operation") == Some(&text(CURRENT)))
        .expect("the record of the read's line");
    assert_eq!(attributes(record)["trace_id"], text(&cut));
}

#[test]
fn shell_051_the_record_of_a_line_about_a_try_holds_its_spans_ids_and_no_other_record_holds_any() {
    let started = session_read_in_two_tries();

    let batches = sent(&started, 3);

    let ids = |item: &Value| (item["traceId"].clone(), item["spanId"].clone());
    let spans = spans(&batches[0]);
    let records = records(&batches[2]);
    let about_tries: Vec<&Value> = records
        .iter()
        .filter(|record| attributes(record).contains_key("try"))
        .collect();
    let of_the_read: Vec<Value> = about_tries
        .iter()
        .map(|record| attributes(record))
        .filter(|about| about["operation"] == text(CURRENT))
        .map(|about| about["try"].clone())
        .collect();
    assert_eq!(of_the_read, [text("1"), text("2")]);
    // Each operation here was sent in one request, the span of each of whose tries is named by the
    // operation, and holds the try's number less 1 from the second on.
    for record in &about_tries {
        let about = attributes(record);
        let resent = (about["try"] == text("2")).then(|| integer(1));
        let own: Vec<&Value> = spans
            .iter()
            .filter(|span| text(span["name"].as_str().expect("a name")) == about["operation"])
            .filter(|span| attributes(span).get("http.request.resend_count") == resent.as_ref())
            .collect();
        assert_eq!(own.len(), 1, "{record}");
        assert_eq!(ids(record), ids(own[0]), "{record}");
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
fn shell_051_the_record_of_the_line_of_a_try_that_is_no_span_holds_no_ids() {
    let started = read_with_no_number();

    let records = records(&sent(&started, 3)[2]);

    let record = records
        .iter()
        .find(|record| attributes(record).get("operation") == Some(&text(CURRENT)))
        .expect("the record of the read's line");
    assert_eq!(record.get("traceId"), None, "{record}");
    assert_eq!(record.get("spanId"), None, "{record}");
}

#[test]
fn shell_051_the_measures_are_a_histogram_of_delta_temporality_in_its_buckets() {
    let started = sending();
    // The least is not the first, nor the greatest the last.
    for milliseconds in [251, 250, 10_001, 10_000] {
        let read = [(Reply::json(200, &session()), milliseconds)];
        session_read_in_timed_tries(&started, &read, 0).expect("the session is read");
    }

    let batch = &sent(&started, 3)[1];

    let metric = metric(batch);
    assert_eq!(metric["name"], "http.client.request.duration");
    assert_eq!(metric["unit"], "s");
    assert_eq!(metric["histogram"]["aggregationTemporality"], 1);
    let points = points_of(batch, "/v1/users/me/sessions/current");
    assert_eq!(points.len(), 1, "{points:?}");
    let point = &points[0];
    assert_eq!(
        point["explicitBounds"],
        json!([
            0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.25, 0.5, 0.75, 1.0, 2.5, 5.0, 7.5, 10.0
        ])
    );
    // 0.25 s is at the bound of the bucket 6, and 0.251 s past it, in the bucket 7; 10 s is at the
    // last bound, of the bucket 13, and 10.001 s past it, in the bucket after the last bound.
    let mut buckets = vec!["0"; 15];
    for bucket in [6, 7, 13, 14] {
        buckets[bucket] = "1";
    }
    assert_eq!(point["bucketCounts"], json!(buckets));
    assert_eq!(point["count"], "4");
    assert_eq!(point["sum"], json!(20.502));
    assert_eq!(point["min"], json!(0.25));
    assert_eq!(point["max"], json!(10.001));
    assert_eq!(point["startTimeUnixNano"], nanos_at(0));
    assert_eq!(point["timeUnixNano"], nanos_at(20_502));
    assert_eq!(attributes(point)["http.response.status_code"], integer(200));
}

#[test]
fn shell_051_each_set_of_the_values_of_a_measures_attributes_is_a_point_of_its_own() {
    let started = sending();
    // Two reads of the session that the API answers, and one that it refuses: two sets of the one
    // `url.template`.
    read_sessions(&started, 2);
    started
        .api
        .reply(CURRENT, refused(500, "request.internal_error"));
    assert!(started.send(current()).is_err());

    let points = points_of(&sent(&started, 3)[1], "/v1/users/me/sessions/current");

    assert_eq!(points.len(), 2, "{points:?}");
    for (status, error, count) in [(200, None, "2"), (500, Some("request.internal_error"), "1")] {
        let of: Vec<&Value> = points
            .iter()
            .filter(|point| attributes(point)["http.response.status_code"] == integer(status))
            .collect();
        assert_eq!(of.len(), 1, "{status}: {points:?}");
        let error_type = attributes(of[0]).get("error.type").cloned();
        assert_eq!(error_type, error.map(text), "{status}");
        assert_eq!(of[0]["count"], count, "{status}");
    }
}

#[test]
fn shell_048_the_lines_go_in_as_few_batches_of_at_most_1048576_bytes_as_hold_them() {
    let started = sending();
    started.wait_for_line("telemetry.consent");
    let written = started.log_lines().len();
    for _ in 0..500 {
        // A character of two bytes.
        send_long_line(&started, "é", &[256; 8]);
    }

    let batches = sent(&started, 5);

    let logs = &batches[2..];
    assert_eq!(logs.len(), 3);
    for batch in logs {
        assert_eq!(batch.path, path(LOGS));
        assert!(batch.body.len() <= 1_048_576, "{}", batch.body.len());
    }
    for pair in logs.windows(2) {
        let next = records(&pair[1]).first().cloned().expect("a record");
        assert!(pair[0].body.len() + 1 + next.to_string().len() > 1_048_576);
    }
    let held: usize = logs.iter().map(|batch| records(batch).len()).sum();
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

    let batches = sent_after_a_read(&started);

    let spans = crate::support::telemetry::spans(&batches[0]);
    assert_eq!(crate::support::telemetry::names(&spans), [CURRENT]);
}

#[test]
fn shell_050_a_refusal_of_consent_required_ends_the_sending_for_the_tokens() {
    // The first batch of the three is refused, or the second.
    for (operation, count) in [(TRACES, 1), (METRICS, 2)] {
        let refusal = refused(403, "client_telemetry.consent_required");
        let started = batch_refused(operation, refusal);
        renew_with_consent(&started, false);
        // The new tokens' consent is asked, which the loop asks only once it has dealt with the
        // refusal.
        started.wait_for_lines("telemetry.consent", 2);

        assert_eq!(batches(&started).len(), count, "{operation}");
        assert_eq!(started.device.waits_begun(SEND_EVERY), 1, "{operation}");
    }
}

#[test]
fn shell_050_a_refusal_of_consent_required_holds_for_the_tokens_that_the_batch_was_sent_for() {
    let started = refusal_held_through_a_renewal(refused(403, "client_telemetry.consent_required"));

    started.api.release();

    // The person of the new tokens is asked, who consents, and the shell waits to send again.
    assert_eq!(consent_lines(&started, 2), [json!("given"), json!("given")]);
    let reads = consent_reads(&started);
    assert_eq!(reads.len(), 2);
    assert_eq!(reads[1].header("authorization"), Some("Bearer A1"));
    wait_for_waits(&started, 2);
}

/// An app that [`sending_with_stream`] started, whose stand-in holds its answer to the shell's
/// batch of the spans, `refusal`, which the stand-in's release sends, while the shell's tokens
/// change to `A1` and `R1`, whose person a frame of the stream then tells `startup` consents.
fn refusal_held_for_other_tokens(refusal: Reply) -> Started {
    let (started, events, frames) = sending_with_stream();
    hold_refusal_of_batch(&started, TRACES, refusal);
    renew_and_tell_consent(&started, &events, &frames);
    started
}

#[test]
fn shell_050_a_refusal_of_consent_required_tells_nothing_of_other_tokens_that_the_shell_keeps() {
    let started = refusal_held_for_other_tokens(refused(403, "client_telemetry.consent_required"));

    started.api.release();

    // The shell holds what the frame told of the new tokens, so it asks nothing, and waits to send
    // for them.
    wait_for_waits(&started, 2);
    assert_eq!(consent_reads(&started).len(), 1);
}

#[test]
fn shell_050_a_refusal_of_feature_disabled_holds_whatever_tokens_the_shell_keeps() {
    let started = refusal_held_for_other_tokens(refused(503, "request.feature_disabled"));

    started.api.release();

    // The shell holds that the deployment doesn't offer the telemetry, so it sends nothing for the
    // new tokens, though the frame told that their person consents, and asks nothing.
    wait_until_sending_ends(&started);
    assert_eq!(started.device.waits_begun(SEND_EVERY), 1);
    assert_eq!(consent_reads(&started).len(), 1);
}

#[test]
fn shell_050_a_refusal_of_feature_disabled_ends_the_sending_through_a_failed_read_until_the_next_capabilities()
 {
    let started = batch_refused(TRACES, refused(503, "request.feature_disabled"));
    // A read of the capabilities that fails is no answer of 200 to them: the shell still may not
    // send, so a read of the session after it carries no `traceparent` (SHELL-056).
    fail_to_read_capabilities(&started);
    wait_until_sending_ends(&started);
    started.api.reply(TRACES, Reply::json(200, &json!({})));
    read_an_offer(&started, 2);

    assert_eq!(batches(&started).len(), 1);
    assert_eq!(consent_reads(&started).len(), 1);
}

#[test]
fn shell_050_lines_that_went_are_counted_in_one_line_as_the_shell_takes_what_it_holds() {
    for (more, dropped) in [(0, &[][..]), (1, &[json!("1")])] {
        let started = sending();

        sent_holding_lines(&started, 512 + more);

        let lines = lines_so_far(&started, "telemetry.dropped");
        let counts: Vec<Value> = lines.iter().map(|line| line["count"].clone()).collect();
        assert_eq!(counts, dropped, "{more}");
        assert!(
            lines.iter().all(|line| line["level"] == "warn"),
            "{lines:?}"
        );
    }
}

#[test]
fn shell_050_lines_that_went_before_the_shell_last_began_to_hold_them_are_not_counted() {
    let started = sending();
    hold_lines(&started, 513);
    signed_out_and_in(&started, "A1", "R1");
    // The shell holds again, asks for the second session's consent, and then waits to send.
    started.wait_for_lines("telemetry.consent", 2);

    sent_and_logged(&started);

    let dropped = lines_so_far(&started, "telemetry.dropped");
    assert_eq!(dropped, Vec::<Value>::new());
}

#[test]
fn shell_050_the_spans_and_the_measures_that_went_are_counted_with_the_lines() {
    let started = sending();
    // Each try is a span and a measure of a set of its own, of 1,025 in all: the shell holds 512
    // spans and the measures of 1,024 sets. Each answer that makes a set is one that the copy
    // doesn't document.
    sets_of_their_own(&started, 1022);

    sent_and_logged(&started);

    let lines = started.log_lines();
    let at = lines
        .iter()
        .position(|line| line["event"] == "telemetry.dropped")
        .expect("the line of what went");
    let given = &lines[..at];
    let tries: Vec<&Value> = given
        .iter()
        .filter(|line| line.get("try").is_some())
        .collect();
    let sets: BTreeSet<String> = tries
        .iter()
        .map(|line| format!("{} {}", line["operation"], line["status"]))
        .collect();
    assert_eq!(tries.len(), 1025);
    assert_eq!(sets.len(), 1025);
    let went = (given.len() - 512) + (tries.len() - 512) + (sets.len() - 1024);
    assert_eq!(lines[at]["count"], went.to_string());
    assert_eq!(lines[at]["level"], "warn");
}
