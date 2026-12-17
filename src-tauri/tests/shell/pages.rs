//! Pages elsewhere: what the `open_terms` command gives the system's opener, and what it refuses.

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::telemetry::{CAPABILITIES, read_capabilities};
use crate::support::{
    Started, lines_so_far, log_so_far, plain, quiet, refused, signed_in, start, wait_for_start,
};

/// The read of the terms of service and of the caller's acceptance, whose answer holds an address
/// of the terms too.
const READ_TERMS: &str = "GET /v1/users/me/terms";

/// The address of the deployment's terms of service, as its capabilities give it.
const TERMS: &str = "https://example.com/terms/2026-11-01";

/// The terms of service of `url`, as the capabilities give them.
fn terms_at(url: &str) -> Value {
    json!({ "version": "2026-11-01", "url": url })
}

/// Asserts that no line that the shell gave the log of `started` holds `address`, as JSON writes
/// it.
fn assert_no_line_holds(started: &Started, address: &str) {
    let written = Value::from(address).to_string();
    let written = &written[1..written.len() - 1];
    for line in log_so_far(started) {
        assert!(!line.to_string().contains(written), "{address}: {line}");
    }
}

#[test]
fn shell_072_open_terms_gives_the_opener_the_terms_of_the_last_capabilities_that_the_sender_read() {
    let started = start(quiet());
    read_capabilities(
        &started,
        None,
        &terms_at("https://example.com/terms/2026-10-01"),
    );
    read_capabilities(&started, None, &terms_at(TERMS));

    let answer = started.command("open_terms", json!({}));

    assert_eq!(answer, Ok(json!(null)));
    assert_eq!(started.device.opened(), [TERMS]);
    assert_no_line_holds(&started, TERMS);
    assert_no_line_holds(&started, "https://example.com/terms/2026-10-01");
}

#[test]
fn shell_072_the_address_that_a_later_read_of_the_users_terms_answers_is_not_the_one_that_opens() {
    let started = start(quiet());
    signed_in(&started, "A1", "R1");
    read_capabilities(&started, None, &terms_at(TERMS));
    started.api.reply(
        READ_TERMS,
        Reply::json(
            200,
            &json!({
                "version": "2026-11-01",
                "url": "https://example.org/terms/elsewhere",
                "accepted_at": null,
            }),
        ),
    );
    started.send(plain(READ_TERMS)).expect("the terms are read");

    let answer = started.command("open_terms", json!({}));

    assert_eq!(answer, Ok(json!(null)));
    assert_eq!(started.device.opened(), [TERMS]);
}

#[test]
fn shell_072_an_address_that_the_window_gives_is_not_the_one_that_opens() {
    let started = start(quiet());
    read_capabilities(&started, None, &terms_at(TERMS));

    let answer = started.command(
        "open_terms",
        json!({ "url": "https://example.org/elsewhere" }),
    );

    assert_eq!(answer, Ok(json!(null)));
    assert_eq!(started.device.opened(), [TERMS]);
    assert_no_line_holds(&started, TERMS);
}

#[test]
fn shell_072_a_read_refused_or_unanswered_after_one_of_200_leaves_the_terms_of_that_200() {
    for (failure, reply, waits) in [
        ("refusal", refused(500, "request.internal_error"), 0),
        ("no_answer", Reply::closed(), 2),
    ] {
        let started = start(quiet());
        read_capabilities(&started, None, &terms_at(TERMS));
        started.api.reply(CAPABILITIES, reply);
        let (read, _) = started.send_through_waits(plain(CAPABILITIES), waits);
        assert_eq!(read.expect_err("the read fails")["kind"], failure);

        let answer = started.command("open_terms", json!({}));

        assert_eq!(answer, Ok(json!(null)), "{failure}");
        assert_eq!(started.device.opened(), [TERMS], "{failure}");
        assert_no_line_holds(&started, TERMS);
    }
}

#[test]
fn shell_072_with_no_read_or_null_terms_in_the_last_read_nothing_opens_and_the_log_says_so() {
    for what in ["no read", "terms that are null after terms"] {
        let started = start(quiet());
        wait_for_start(&started);
        if what != "no read" {
            read_capabilities(&started, None, &terms_at(TERMS));
            read_capabilities(&started, None, &Value::Null);
        }

        let answer = started.command("open_terms", json!({}));
        let line = started.wait_for_line("page.refused");

        assert_eq!(answer, Err(json!("no_page")), "{what}");
        assert!(started.device.opened().is_empty(), "{what}");
        assert_eq!(line["level"], "error", "{what}");
        assert_eq!(line["half"], "shell", "{what}");
        assert_no_line_holds(&started, TERMS);
    }
}

#[test]
fn shell_072_an_address_that_sec_07_refuses_opens_nothing_and_no_line_holds_it() {
    for refused in [
        "http://example.com/terms",
        "javascript:alert(1)",
        "file:///etc/passwd",
        "data:text/html,terms",
        "ftp://example.com/terms",
        "example.com/terms",
        "",
    ] {
        let started = start(quiet());
        read_capabilities(&started, None, &terms_at(refused));

        let answer = started.command("open_terms", json!({}));
        started.wait_for_line("page.refused");

        assert_eq!(answer, Err(json!("no_page")), "{refused}");
        assert!(started.device.opened().is_empty(), "{refused}");
        if !refused.is_empty() {
            assert_no_line_holds(&started, refused);
        }
    }
}

#[test]
fn shell_072_an_address_of_https_opens_as_url_writes_it() {
    for (given, opened) in [
        (TERMS, TERMS),
        (
            "https://reader:secret@example.com/terms",
            "https://reader:secret@example.com/terms",
        ),
        ("https://EXAMPLE.com/te\nrms", "https://example.com/terms"),
    ] {
        let started = start(quiet());
        read_capabilities(&started, None, &terms_at(given));

        let answer = started.command("open_terms", json!({}));

        assert_eq!(answer, Ok(json!(null)), "{given}");
        assert_eq!(started.device.opened(), [opened], "{given}");
        assert_no_line_holds(&started, given);
        assert_no_line_holds(&started, opened);
    }
}

#[test]
fn shell_072_http_on_a_loopback_address_opens_in_a_debug_build_alone() {
    let started = start(quiet());
    read_capabilities(&started, None, &terms_at("http://127.0.0.1:8080/terms"));

    let answer = started.command("open_terms", json!({}));

    assert_eq!(
        answer,
        Ok(json!(null)),
        "the tests' build is of the profile `debug`"
    );
    assert_eq!(started.device.opened(), ["http://127.0.0.1:8080/terms"]);
    assert_no_line_holds(&started, "http://127.0.0.1:8080/terms");
    for loopback in [
        "http://127.0.0.1:8080/terms",
        "http://localhost/terms",
        "http://[::1]/terms",
        "http://127.0.0.2/terms",
    ] {
        assert!(client::openable(loopback, true).is_some(), "{loopback}");
        assert!(client::openable(loopback, false).is_none(), "{loopback}");
    }
    assert!(client::openable("http://example.com/terms", true).is_none());
    assert!(client::openable(TERMS, false).is_some());
}

#[test]
fn shell_072_an_opener_that_takes_no_address_fails_the_command_and_the_log_says_so_with_its_kind() {
    let started = start(quiet());
    read_capabilities(&started, None, &terms_at(TERMS));
    started.device.fail_opens();

    let answer = started.command("open_terms", json!({}));
    let line = started.wait_for_line("page.failed");

    assert_eq!(answer, Err(json!("not_opened")));
    assert_eq!(line["level"], "error");
    assert_eq!(line["kind"], "TestFailure");
    assert_no_line_holds(&started, TERMS);
    assert!(lines_so_far(&started, "page.refused").is_empty());
}
