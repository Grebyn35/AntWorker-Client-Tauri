//! What the shell holds for its telemetry (SHELL-046).

use serde_json::Value;
use test_support::{Received, Reply};

use crate::support::telemetry::{
    CAPABILITIES, CONSENT, LOGS, SEND_EVERY, TRACES, attributes, batches, consent, events,
    hold_lines, names, path, points, read_capabilities, records, sending, sent, sets_of_their_own,
    spans, taking, text,
};
use crate::support::{
    CURRENT, OPEN, REFRESH, SESSION, Start, Started, app, current, kept, quiet, refused, renew,
    send_line, session, signed_in, signed_out, start, started, started_with_a_session, wait_for,
};

/// Sends `count` reads of the current session, each of which the stand-in answers with the session.
fn read_sessions(started: &Started, count: usize) {
    started
        .api
        .replies(CURRENT, vec![Reply::json(200, &session()); count]);
    for _ in 0..count {
        started.send(current()).expect("the session is read");
    }
}

/// The names of the spans of `batch` but the stream's open, which `startup` sends once the shell
/// keeps a session's tokens, at the same time as the read of the consent (STARTUP-013).
fn session_spans(batch: &Received) -> Vec<String> {
    names(&spans(batch))
        .into_iter()
        .filter(|name| name != OPEN)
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
    started.api.reply(CONSENT, consent(true));
    taking(&started);
    read_capabilities(&started, Some(true));
    started.device.wait_until_shell_waits_for(SEND_EVERY);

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
    started.api.reply(CONSENT, consent(true));
    taking(&started);
    read_capabilities(&started, Some(true));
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
    for offered in [Some(false), None] {
        let started = started_with_a_session();
        started.api.reply(CONSENT, consent(true));
        taking(&started);
        read_capabilities(&started, offered);
        send_line(&started, "not.offered");
        read_capabilities(&started, Some(true));
        started.device.wait_until_shell_waits_for(SEND_EVERY);

        let batches = sent(&started, 3);

        assert_eq!(names(&spans(&batches[0])), [CONSENT], "{offered:?}");
        assert_eq!(templates(&batches[1]), [text(path(CONSENT))], "{offered:?}");
        let events = events(&records(&batches[2]));
        assert!(
            !events.iter().any(|event| event == "not.offered"),
            "{events:?}"
        );
        assert!(
            !events.iter().any(|event| event == "app.started"),
            "{events:?}"
        );
    }
}

#[test]
fn shell_046_nothing_is_held_while_the_person_doesnt_consent() {
    let started = started_with_a_session();
    started
        .api
        .replies(CONSENT, vec![consent(false), consent(true)]);
    taking(&started);
    read_capabilities(&started, Some(true));
    let line = started.wait_for_line("telemetry.consent");
    assert_eq!(line["consent"], "withheld");
    renew(&started);
    started.device.wait_until_shell_waits_for(SEND_EVERY);

    let batches = sent(&started, 3);

    let names = names(&spans(&batches[0]));
    let count = |name: &str| names.iter().filter(|held| *held == name).count();
    assert_eq!(count(CURRENT), 1, "{names:?}");
    assert_eq!(count(CONSENT), 1, "{names:?}");
    assert_eq!(count(REFRESH), 0, "{names:?}");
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
fn shell_046_the_shell_holds_the_measures_of_1024_sets_of_values() {
    // The stream's open and the reads of the capabilities and of the consent are 3 sets of their
    // own, and each of the answers that make the others is one that the copy doesn't document.
    for (more, points_held) in [(1021, 1024), (1022, 1024)] {
        let started = sending();
        sets_of_their_own(&started, more);

        let batches = sent(&started, 3);

        assert_eq!(points(&batches[1]).len(), points_held, "{more}");
    }
}

#[test]
fn shell_046_a_measure_of_a_set_that_is_held_is_held_while_1024_sets_are() {
    // The stream's open and the reads of the capabilities and of the consent are 3 sets of their
    // own, and each of the answers that make the others is one that the copy doesn't document.
    let started = sending();
    sets_of_their_own(&started, 1021);

    // A request of the first of those sets again.
    sets_of_their_own(&started, 1);

    let points = points(&sent(&started, 3)[1]);
    assert_eq!(points.len(), 1024);
    let counts: Vec<&Value> = points.iter().map(|point| &point["count"]).collect();
    let twice = counts.iter().filter(|count| **count == "2").count();
    let once = counts.iter().filter(|count| **count == "1").count();
    assert_eq!((twice, once), (1, 1023), "{counts:?}");
}

/// Has the stand-in of `started`, an app that [`sending`] started, refuse the shell's batch of the
/// spans with `refusal`. The window gives the line `during.refusal` while the batch is under way,
/// and `after.refusal` once a read of the session carries no `traceparent`, which a try carries
/// while the shell may send what it holds (SHELL-056): the shell gives the line and the span of
/// that read after it has dealt with the refusal, too.
fn refuse_the_spans(started: &Started, refusal: Reply) {
    started.api.reply(TRACES, refusal.held());
    started.device.pass_the_wait_of(SEND_EVERY);
    wait_for("the stand-in takes the batch of the spans", || {
        batches(started)
            .iter()
            .any(|batch| batch.path == path(TRACES))
            .then_some(())
    });
    send_line(started, "during.refusal");
    started.api.release();
    started.api.reply(CURRENT, Reply::json(200, &session()));
    wait_for("a read of the session that carries no traceparent", || {
        started.send(current()).expect("the session is read");
        let reads: Vec<_> = started
            .api
            .requests()
            .into_iter()
            .filter(|request| request.path == path(CURRENT))
            .collect();
        reads
            .last()
            .is_some_and(|read| read.header("traceparent").is_none())
            .then_some(())
    });
    send_line(started, "after.refusal");
    taking(started);
}

#[test]
fn shell_046_nothing_is_held_and_what_was_goes_once_a_batch_is_refused_with_feature_disabled() {
    let started = sending();
    refuse_the_spans(&started, refused(503, "request.feature_disabled"));
    read_capabilities(&started, Some(true));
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

    let names = names(&spans(&batches[0]));
    let count = |name: &str| names.iter().filter(|held| *held == name).count();
    assert_eq!(count(CURRENT), 1, "{names:?}");
    assert_eq!(count(CONSENT), 1, "{names:?}");
    let events = events(&records(&batches[2]));
    for event in ["during.refusal", "after.refusal"] {
        assert!(!events.iter().any(|held| held == event), "{events:?}");
    }
}
