//! What the shell holds for its telemetry (SHELL-046).

use serde_json::Value;
use test_support::{Received, Reply};

use crate::support::telemetry::{
    CAPABILITIES, CONSENT, LOGS, SEND_EVERY, TRACES, attributes, consent, events,
    fail_to_read_capabilities, hold_lines, hold_refusal_of_batch, integer, names,
    offered_with_consent, path, points, read_capabilities, read_sessions, records, sending, sent,
    sent_after_a_read, sets_of_their_own, spans, taking, text, wait_for_the_open, wait_for_waits,
    wait_until_sending_ends,
};
use crate::support::{
    CURRENT, OPEN, REFRESH, SESSION, Start, Started, app, kept, quiet, refused, renew, send_line,
    signed_in, signed_out, start, started, started_with_a_session,
};

/// The names of the spans of `batch` but the stream's open, which `startup` sends once the shell
/// keeps a session's tokens, at the same time as the read of the consent (STARTUP-013).
fn session_spans(batch: &Received) -> Vec<String> {
    names(&spans(batch))
        .into_iter()
        .filter(|name| name != OPEN)
        .collect()
}

/// The `url.template` of `point`, a point of the measures, and its `http.response.status_code`,
/// or null where it holds none.
fn set_of(point: &Value) -> (Value, Value) {
    let attributes = attributes(point);
    let status = attributes.get("http.response.status_code").cloned();
    (
        attributes["url.template"].clone(),
        status.unwrap_or_default(),
    )
}

/// The `url.template` and the `http.response.status_code` of the point of a request of
/// `operation` answered with `status`.
fn set_of_request((operation, status): &(&str, u16)) -> (Value, Value) {
    (text(path(operation)), integer(u64::from(*status)))
}

/// How many spans of `batch`, a batch of the spans, each of `operations` names.
fn span_counts(batch: &Received, operations: &[&str]) -> Vec<usize> {
    let names = names(&spans(batch));
    operations
        .iter()
        .map(|operation| names.iter().filter(|name| name == operation).count())
        .collect()
}

/// The `url.template` of each point of `batch`, a batch of the measures.
fn templates(batch: &Received) -> Vec<Value> {
    points(batch)
        .iter()
        .map(|point| attributes(point)["url.template"].clone())
        .collect()
}

#[test]
fn shell_046_the_lines_of_both_halves_are_held_from_the_start_while_a_session_is_kept() {
    let started = sending();
    send_line(&started, "window.started");

    let batches = sent(&started, 3);

    let records = records(&batches[2]);
    let events = events(&records);
    assert_eq!(events.first().map(String::as_str), Some("app.started"));
    let window = records
        .iter()
        .find(|record| record["eventName"] == "window.started")
        .expect("the window's line is held");
    assert_eq!(
        crate::support::telemetry::attributes(window)["half"],
        text("window")
    );
}

#[test]
fn shell_046_a_line_that_the_log_writes_of_itself_is_held() {
    let started = start(Start {
        log_place_taken: true,
        ..quiet()
    });
    started
        .device
        .keep_secret(&app(&started), SESSION, &kept("A0", "R0"));
    offered_with_consent(&started, vec![consent(true)], Some(true));

    let batches = sent(&started, 3);

    // The writer says its line on its own thread as it starts, and the app gives its first line on
    // another, so nothing orders the two.
    let events = events(&records(&batches[2]));
    for event in ["log.file_not_opened", "app.started"] {
        assert!(
            events.iter().any(|held| held == event),
            "{event}: {events:?}"
        );
    }
}

#[test]
fn shell_046_nothing_is_held_while_no_session_is_kept() {
    let started = started();
    offered_with_consent(&started, vec![consent(true)], Some(true));
    send_line(&started, "before.signing_in");
    signed_in(&started, "A1", "R1");
    started.device.wait_until_shell_waits_for(SEND_EVERY);

    let batches = sent(&started, 3);

    assert_eq!(session_spans(&batches[0]), [CONSENT]);
    let measured: Vec<Value> = templates(&batches[1])
        .into_iter()
        .filter(|template| *template != text(path(OPEN)))
        .collect();
    assert_eq!(measured, [text(path(CONSENT))]);
    let events = events(&records(&batches[2]));
    for event in ["app.started", "before.signing_in"] {
        assert!(!events.iter().any(|held| held == event), "{events:?}");
    }
}

#[test]
fn shell_046_what_is_held_goes_where_the_session_ends() {
    let started = sending();
    send_line(&started, "first.session");
    signed_out(&started);
    signed_in(&started, "A1", "R1");
    // The shell asks for the second session's consent, and then waits to send.
    assert_eq!(started.api.wait_for_requests(5).len(), 5);
    started.device.wait_until_shell_waits_for(SEND_EVERY);

    let batches = sent(&started, 3);

    let events = events(&records(&batches[2]));
    assert!(
        !events.iter().any(|event| event == "first.session"),
        "{events:?}"
    );
    assert_eq!(session_spans(&batches[0]), [CONSENT]);
}

#[test]
fn shell_046_nothing_is_held_while_the_capabilities_dont_offer_the_telemetry() {
    // The third app's read of the capabilities after their answer of `false` fails, which is no
    // answer of 200 to them: their last answer of 200 still doesn't offer the telemetry.
    for (offered, failed_read) in [(Some(false), false), (None, false), (Some(false), true)] {
        let started = started_with_a_session();
        offered_with_consent(&started, vec![consent(true)], offered);
        // The stream's open, which the read of the capabilities began, has ended before the
        // capabilities offer the telemetry.
        wait_for_the_open(&started);
        if failed_read {
            fail_to_read_capabilities(&started);
        }
        send_line(&started, "not.offered");
        read_capabilities(&started, Some(true), &Value::Null);
        started.device.wait_until_shell_waits_for(SEND_EVERY);

        let batches = sent(&started, 3);

        let case = format!("{offered:?} {failed_read}");
        assert_eq!(names(&spans(&batches[0])), [CONSENT], "{case}");
        assert_eq!(templates(&batches[1]), [text(path(CONSENT))], "{case}");
        let events = events(&records(&batches[2]));
        assert!(
            !events.iter().any(|event| event == "not.offered"),
            "{case}: {events:?}"
        );
        assert!(
            !events.iter().any(|event| event == "app.started"),
            "{case}: {events:?}"
        );
    }
}

#[test]
fn shell_046_what_is_held_stays_through_a_read_of_the_capabilities_that_fails() {
    let started = sending();
    send_line(&started, "before.failing");
    fail_to_read_capabilities(&started);
    // An answer that offers the telemetry, as the one before the failed read did. It ends the
    // shell's wait to send, and the shell sends whatever it holds once its next wait has passed
    // (SHELL-048).
    read_capabilities(&started, Some(true), &Value::Null);
    wait_for_waits(&started, 2);

    let batches = sent_after_a_read(&started);

    let events = events(&records(&batches[2]));
    assert!(
        events.iter().any(|event| event == "before.failing"),
        "{events:?}"
    );
}

#[test]
fn shell_046_nothing_is_held_while_the_person_doesnt_consent() {
    let started = started_with_a_session();
    offered_with_consent(&started, vec![consent(false), consent(true)], Some(true));
    let line = started.wait_for_line("telemetry.consent");
    assert_eq!(line["consent"], "withheld");
    renew(&started);
    started.device.wait_until_shell_waits_for(SEND_EVERY);

    let batches = sent(&started, 3);

    assert_eq!(
        span_counts(&batches[0], &[CURRENT, CONSENT, REFRESH]),
        [1, 1, 0]
    );
    // Each set of the values of a measure's attributes is a point of its own: the refused read of
    // the session and the one after the refresh are two.
    let templates = templates(&batches[1]);
    let points = |name: &str| {
        let template = text(path(name));
        templates.iter().filter(|held| **held == template).count()
    };
    assert_eq!(points(CURRENT), 1, "{templates:?}");
    assert_eq!(points(CONSENT), 1, "{templates:?}");
    assert_eq!(points(REFRESH), 0, "{templates:?}");
}

#[test]
fn shell_046_no_line_of_a_try_of_a_batch_is_held() {
    let started = sending();
    sent(&started, 3);
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    send_line(&started, "after.sending");

    let batches = sent(&started, 1);

    assert_eq!(batches[0].path, "/v1/users/me/telemetry/logs");
    assert_eq!(events(&records(&batches[0])), ["after.sending"]);
}

#[test]
fn shell_046_the_shell_holds_512_lines_and_then_the_oldest_goes() {
    for (lines, first) in [(512, "app.started"), (513, "update.off")] {
        let started = sending();
        hold_lines(&started, lines);

        let batches = sent(&started, 3);

        let events = events(&records(&batches[2]));
        assert_eq!(events.len(), 512, "{lines}");
        assert_eq!(events[0], first, "{lines}");
    }
}

#[test]
fn shell_046_the_shell_holds_512_spans_and_then_the_oldest_goes() {
    // The stream's open and the reads of the capabilities and of the consent are the first 3 spans.
    for (more, first) in [(509, OPEN), (510, CAPABILITIES)] {
        let started = sending();
        read_sessions(&started, more);

        let batches = sent(&started, 3);

        let names = names(&spans(&batches[0]));
        assert_eq!(names.len(), 512, "{more}");
        assert_eq!(names[0], first, "{more}");
    }
}

#[test]
fn shell_046_the_shell_holds_the_measures_of_1024_sets_of_values_and_drops_a_measure_of_another_set()
 {
    // The stream's open and the reads of the capabilities and of the consent are 3 sets of their
    // own, and each of the answers that make the others is one that the copy doesn't document.
    for more in [1021, 1022] {
        let started = sending();
        let sets = sets_of_their_own(&started, more);

        let batches = sent(&started, 3);

        let points = points(&batches[1]);
        assert_eq!(points.len(), 1024, "{more}");
        let held: Vec<(Value, Value)> = points.iter().map(set_of).collect();
        // The 3 sets of their own and the first 1,021 of the others are the 1,024 whose measures
        // stay, and the measure of a set after them is dropped.
        let (within, past) = sets.split_at(1021);
        let missing: Vec<(Value, Value)> = within
            .iter()
            .map(set_of_request)
            .filter(|set| !held.contains(set))
            .collect();
        assert!(missing.is_empty(), "{more}: {missing:?}");
        let past_held: Vec<(Value, Value)> = past
            .iter()
            .map(set_of_request)
            .filter(|set| held.contains(set))
            .collect();
        assert_eq!(past.len(), more - 1021);
        assert!(past_held.is_empty(), "{more}: {past_held:?}");
        for operation in [OPEN, CAPABILITIES, CONSENT] {
            let template = text(path(operation));
            assert!(
                held.iter().any(|(held, _)| *held == template),
                "{operation}: {more}"
            );
        }
    }
}

#[test]
fn shell_046_a_measure_of_a_set_that_is_held_is_held_while_1024_sets_are() {
    // The stream's open and the reads of the capabilities and of the consent are 3 sets of their
    // own, and each of the answers that make the others is one that the copy doesn't document.
    let started = sending();
    sets_of_their_own(&started, 1021);

    // A request of the first of those sets again.
    let again = sets_of_their_own(&started, 1);

    let points = points(&sent(&started, 3)[1]);
    assert_eq!(points.len(), 1024);
    let once = points.iter().filter(|point| point["count"] == "1").count();
    let twice: Vec<(Value, Value)> = points
        .iter()
        .filter(|point| point["count"] == "2")
        .map(set_of)
        .collect();
    assert_eq!(once, 1023);
    assert_eq!(twice, [set_of_request(&again[0])]);
}

/// Has the stand-in of `started`, an app that [`sending`] started, refuse the shell's batch of the
/// spans with `refusal`. The window gives the line `during.refusal` while the batch is under way,
/// and `after.refusal` once the shell has dealt with the refusal ([`wait_until_sending_ends`]),
/// after the line and the span of the read of the session that shows it.
fn refuse_the_spans(started: &Started, refusal: Reply) {
    hold_refusal_of_batch(started, TRACES, refusal);
    send_line(started, "during.refusal");
    started.api.release();
    wait_until_sending_ends(started);
    send_line(started, "after.refusal");
    taking(started);
}

#[test]
fn shell_046_nothing_is_held_and_what_was_goes_once_a_batch_is_refused_with_feature_disabled() {
    let started = sending();
    refuse_the_spans(&started, refused(503, "request.feature_disabled"));
    read_capabilities(&started, Some(true), &Value::Null);
    send_line(&started, "offered.again");

    let batches = sent(&started, 1);

    assert_eq!(batches[0].path, path(LOGS));
    assert_eq!(events(&records(&batches[0])), ["offered.again"]);
}

#[test]
fn shell_046_nothing_is_held_and_what_was_goes_once_a_batch_is_refused_with_consent_required() {
    let started = sending();
    refuse_the_spans(&started, refused(403, "client_telemetry.consent_required"));
    started.api.reply(CONSENT, consent(true));
    renew(&started);

    let batches = sent(&started, 3);

    assert_eq!(span_counts(&batches[0], &[CURRENT, CONSENT]), [1, 1]);
    let events = events(&records(&batches[2]));
    for event in ["during.refusal", "after.refusal"] {
        assert!(!events.iter().any(|held| held == event), "{events:?}");
    }
}
