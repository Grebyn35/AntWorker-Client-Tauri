//! Pages elsewhere: what the `open_terms` command gives the system's opener, and what it refuses.

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::telemetry::CAPABILITIES;
use crate::support::{Started, lines_so_far, quiet, start, wait_for_start};

/// The address of the deployment's terms of service, as its capabilities give it.
const TERMS: &str = "https://example.com/terms/2026-11-01";

/// Sends the read of the capabilities, as the window's start does, which the stand-in answers with
/// `terms` as their `terms_of_service`.
fn read_terms(started: &Started, terms: &Value) {
    started.api.reply(
        CAPABILITIES,
        Reply::json(
            200,
            &json!({
                "features": { "email": true },
                "sign_in_providers": [],
                "terms_of_service": terms,
            }),
        ),
    );
    started
        .send(json!({ "operation": CAPABILITIES }))
        .expect("the capabilities are read");
}

/// The terms of service of `url`, as the capabilities give them.
fn terms_at(url: &str) -> Value {
    json!({ "version": "2026-11-01", "url": url })
}

#[test]
fn shell_072_open_terms_gives_the_opener_the_terms_of_the_last_capabilities_that_the_sender_read() {
    let started = start(quiet());
    read_terms(&started, &terms_at("https://example.com/terms/2026-10-01"));
    read_terms(&started, &terms_at(TERMS));

    let answer = started.command("open_terms", json!({}));

    assert_eq!(answer, Ok(json!(null)));
    assert_eq!(started.device.opened(), [TERMS]);
}

#[test]
fn shell_072_an_address_that_the_window_gives_is_not_the_one_that_opens() {
    let started = start(quiet());
    read_terms(&started, &terms_at(TERMS));

    let answer = started.command(
        "open_terms",
        json!({ "url": "https://example.org/elsewhere" }),
    );

    assert_eq!(answer, Ok(json!(null)));
    assert_eq!(started.device.opened(), [TERMS]);
}

#[test]
fn shell_072_with_no_read_or_null_terms_in_the_last_read_nothing_opens_and_the_log_says_so() {
    for what in ["no read", "terms that are null after terms"] {
        let started = start(quiet());
        wait_for_start(&started);
        if what != "no read" {
            read_terms(&started, &terms_at(TERMS));
            read_terms(&started, &Value::Null);
        }

        let answer = started.command("open_terms", json!({}));
        let line = started.wait_for_line("page.refused");

        assert_eq!(answer, Err(json!("no_page")), "{what}");
        assert!(started.device.opened().is_empty(), "{what}");
        assert_eq!(line["level"], "error", "{what}");
        assert_eq!(line["half"], "shell", "{what}");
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
        read_terms(&started, &terms_at(refused));

        let answer = started.command("open_terms", json!({}));
        let line = started.wait_for_line("page.refused");

        assert_eq!(answer, Err(json!("no_page")), "{refused}");
        assert!(started.device.opened().is_empty(), "{refused}");
        assert!(
            refused.is_empty() || !line.to_string().contains(refused),
            "{refused}: {line}"
        );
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
        read_terms(&started, &terms_at(given));

        let answer = started.command("open_terms", json!({}));

        assert_eq!(answer, Ok(json!(null)), "{given}");
        assert_eq!(started.device.opened(), [opened], "{given}");
    }
}

#[test]
fn shell_072_http_on_a_loopback_address_opens_in_a_debug_build_alone() {
    let started = start(quiet());
    read_terms(&started, &terms_at("http://127.0.0.1:8080/terms"));

    let answer = started.command("open_terms", json!({}));

    assert_eq!(
        answer,
        Ok(json!(null)),
        "the tests' build is of the profile `debug`"
    );
    assert_eq!(started.device.opened(), ["http://127.0.0.1:8080/terms"]);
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
    read_terms(&started, &terms_at(TERMS));
    started.device.fail_opens();

    let answer = started.command("open_terms", json!({}));
    let line = started.wait_for_line("page.failed");

    assert_eq!(answer, Err(json!("not_opened")));
    assert_eq!(line["level"], "error");
    assert_eq!(line["kind"], "TestFailure");
    assert!(!line.to_string().contains(TERMS), "{line}");
    assert!(lines_so_far(&started, "page.refused").is_empty());
}
