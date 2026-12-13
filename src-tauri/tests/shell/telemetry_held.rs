//! What the shell holds for its telemetry (SHELL-046).

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::telemetry::{
    CONSENT, SEND_EVERY, consent, events, names, points, read_capabilities, records, sending, sent,
    spans, started_with_a_session, taking, text,
};
use crate::support::{
    CURRENT, REFRESH, SESSION, SIGN_OUT, Start, Started, app, expired, kept, quiet, renewed,
    send_line, session, signed_in, start, started,
};

/// The read of the current session.
fn current() -> Value {
    json!({ "operation": CURRENT })
}

/// Sends `count` reads of the current session, each answered by `reply` of its number among them.
fn read_sessions(started: &Started, count: u16, reply: impl Fn(u16) -> Reply) {
    started
        .api
        .replies(CURRENT, (0..count).map(&reply).collect());
    for _ in 0..count {
        let _ended = started.send(current());
    }
}

/// The names of the spans of `batch` but the stream's open, which `startup` sends once the shell
/// keeps a session's tokens, at the same time as the read of the consent (STARTUP-013).
fn session_spans(batch: &test_support::Received) -> Vec<String> {
    names(&spans(batch))
        .into_iter()
        .filter(|name| name != "GET /v1/users/me/events")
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
    let events = events(&records(&batches[2]));
    for event in ["app.started", "before.signing_in"] {
        assert!(!events.iter().any(|held| held == event), "{events:?}");
    }
}

#[test]
fn shell_046_what_is_held_goes_where_the_session_ends() {
    let started = sending();
    send_line(&started, "first.session");
    started.api.reply(SIGN_OUT, Reply::empty(204));
    started
        .send(json!({ "operation": SIGN_OUT }))
        .expect("the person signs out");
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
    started
        .api
        .replies(CURRENT, vec![expired(), Reply::json(200, &session())]);
    started.api.reply(REFRESH, renewed("A1", "R1"));
    started.send(current()).expect("the session is read");
    started.device.wait_until_shell_waits_for(SEND_EVERY);

    let batches = sent(&started, 3);

    let names = names(&spans(&batches[0]));
    let count = |name: &str| names.iter().filter(|held| *held == name).count();
    assert_eq!(count(CURRENT), 1, "{names:?}");
    assert_eq!(count(CONSENT), 1, "{names:?}");
    assert_eq!(count(REFRESH), 0, "{names:?}");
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

/// Has the shell of `started`, an app that [`sending`] started, hold `lines` lines in all, the
/// last of them the window's.
fn hold_lines(started: &Started, lines: usize) {
    started.wait_for_line("telemetry.consent");
    let written = started.log_lines().len();
    for _ in written..lines {
        send_line(started, "window.line");
    }
    started.wait_for_lines("window.line", lines - written);
    assert_eq!(started.log_lines().len(), lines);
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
    for (more, first) in [(510, "GET /v1/capabilities"), (511, CONSENT)] {
        let started = sending();
        read_sessions(&started, more, |_| Reply::json(200, &session()));

        let batches = sent(&started, 3);

        let names = names(&spans(&batches[0]));
        assert_eq!(names.len(), 512, "{more}");
        assert_eq!(names[0], first, "{more}");
    }
}

/// The statuses of answers that the copy doesn't document for the read of the session, each of
/// which holds a body.
fn statuses() -> impl Iterator<Item = u16> {
    (200..=599).filter(|status| ![204, 205, 304].contains(status))
}

#[test]
fn shell_046_the_shell_holds_the_measures_of_1024_sets_of_values() {
    // The reads of the capabilities and of the consent are 2 sets of their own.
    for (more, points_held) in [(1022, 1024), (1023, 1024)] {
        let started = sending();
        let operations = ["GET /v1/users/me", CURRENT, "GET /v1/workspaces"];
        let mut sets = operations
            .iter()
            .flat_map(|operation| statuses().map(move |status| (*operation, status)));
        for _ in 0..more {
            let (operation, status) = sets.next().expect("enough sets");
            let reply = Reply::undocumented(status, "application/json", b"[]".to_vec());
            started.api.reply(operation, reply);
            let _ended = started.send(json!({ "operation": operation }));
        }

        let batches = sent(&started, 3);

        assert_eq!(points(&batches[1]).len(), points_held, "{more}");
    }
}
