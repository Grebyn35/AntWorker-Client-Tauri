//! An attempt to sign in through a provider that asks it nothing, and the page that opens once more.

use std::net::TcpListener;
use std::thread::{self, JoinHandle};

use serde_json::{Value, json};

use crate::support::providers::{
    ENDPOINT, asks, back_on, begun_on_a_port, continue_aside, free_port, got, list_providers,
    provider, wait_until_nothing_listens,
};
use crate::support::{Started, command_in, joined, lines_so_far, started, wait_for};

/// What `continue_with` ends with, which opens no page.
fn refused(started: &Started) -> Result<Value, Value> {
    let before = started.device.opened().len();
    let ended = started.command("continue_with", asks("Back", "Close"));
    assert_eq!(started.device.opened().len(), before);
    ended
}

#[test]
fn shell_146_a_provider_that_the_app_cant_ask_opens_nothing_and_the_log_says_so() {
    let port = free_port();
    let usable = || vec![back_on(port)];
    let cases: [(&str, Option<Vec<Value>>); 6] = [
        ("no capabilities read", None),
        ("no provider listed", Some(Vec::new())),
        ("no client", Some(vec![provider(ENDPOINT, &[])])),
        (
            "no address of this device",
            Some(vec![provider(
                ENDPOINT,
                &["https://app.example/".to_owned()],
            )]),
        ),
        (
            "a page of plain HTTP elsewhere",
            Some(vec![provider("http://provider.example/", &usable())]),
        ),
        (
            "no address of a page",
            Some(vec![provider("authorize", &usable())]),
        ),
    ];
    for (what, providers) in cases {
        let started = started();
        if let Some(providers) = providers {
            list_providers(&started, &providers);
        }

        assert_eq!(refused(&started), Err(json!("unusable")), "{what}");
        let line = started.wait_for_line("provider.unusable");
        assert_eq!(line["level"], "error", "{what}");
    }
}

#[test]
fn shell_146_where_other_programs_hold_each_port_no_page_opens_and_the_log_says_so() {
    let started = started();
    let ports = [free_port(), free_port()];
    let _held = ports.map(|port| TcpListener::bind(("127.0.0.1", port)).expect("the port is free"));
    list_providers(&started, &[provider(ENDPOINT, &ports.map(back_on))]);

    assert_eq!(refused(&started), Err(json!("not_listening")));

    let line = started.wait_for_line("provider.not_listening");
    assert_eq!(
        (&line["level"], &line["kind"]),
        (&json!("error"), &json!("AddrInUse"))
    );
}

#[test]
fn shell_146_a_page_that_doesnt_open_and_a_generator_that_gives_nothing_end_the_attempt() {
    let started = started();
    let port = free_port();
    list_providers(&started, &[provider(ENDPOINT, &[back_on(port)])]);

    started.device.fail_random_bytes(true);
    assert_eq!(refused(&started), Err(json!("not_opened")));
    started.device.fail_random_bytes(false);
    started.device.fail_opens();
    assert_eq!(refused(&started), Err(json!("not_opened")));

    for line in started.wait_for_lines("page.failed", 2) {
        assert_eq!(
            (&line["level"], &line["kind"]),
            (&json!("error"), &json!("TestFailure"))
        );
    }
    wait_until_nothing_listens(port);
}

#[test]
fn shell_145_the_page_that_waits_opens_once_more_and_its_answer_is_taken() {
    let started = started();
    let (port, attempt) = begun_on_a_port(&started);

    assert_eq!(
        started.command("open_provider_again", json!({})),
        Ok(json!(null))
    );

    assert_eq!(
        started.device.opened(),
        [attempt.page.as_str(), attempt.page.as_str()]
    );
    started.device.fail_opens();
    assert_eq!(
        started.command("open_provider_again", json!({})),
        Err(json!("not_opened"))
    );
    assert_eq!(started.wait_for_line("page.failed")["level"], "error");
    got(
        port,
        &format!("/callback?code=C1&state={}", attempt.state()),
    );
    assert!(attempt.ended().is_ok());
}

/// Has the window ask for a page whose opener the test holds, and waits until the opener has it: gives the port
/// on which the shell listens, the page's address, and the thread that waits for the end of the command.
fn held_by_the_opener(started: &Started) -> (u16, String, JoinHandle<Result<Value, Value>>) {
    let port = free_port();
    list_providers(started, &[provider(ENDPOINT, &[back_on(port)])]);
    started.device.hold_opens();
    let ends = continue_aside(started, asks("Back", "Close"));
    let page = wait_for("the opener has the page", || {
        started.device.opened().first().cloned()
    });
    (port, page, ends)
}

/// Has the window give the page up, and fails unless the attempt whose command `ends` gives ends so.
fn given_up(started: &Started, ends: JoinHandle<Result<Value, Value>>) {
    started
        .command("give_up_provider", json!({}))
        .expect("the shell takes it");
    assert_eq!(joined("the attempt ends", ends), Err(json!("given_up")));
}

#[test]
fn shell_145_the_page_opens_once_more_also_while_the_opener_takes_it() {
    let started = started();
    let (_, page, ends) = held_by_the_opener(&started);

    let window = started.window();
    let again =
        thread::spawn(move || command_in(&window, "plugin:shell|open_provider_again", json!({})));
    wait_for("the opener has the page once more", || {
        (started.device.opened() == [page.as_str(), page.as_str()]).then_some(())
    });
    started.device.let_an_open_go();
    started.device.let_an_open_go();

    assert_eq!(joined("the page opens once more", again), Ok(json!(null)));
    given_up(&started, ends);
}

#[test]
fn shell_143_a_page_that_is_given_up_while_the_opener_takes_it_ends_at_once_and_opens_no_more() {
    let started = started();
    let (port, _, ends) = held_by_the_opener(&started);

    given_up(&started, ends);

    wait_until_nothing_listens(port);
    assert_eq!(
        started.command("open_provider_again", json!({})),
        Err(json!("no_page"))
    );
    assert_eq!(started.device.opened().len(), 1);
    started.device.let_an_open_go();
}

#[test]
fn shell_145_where_no_page_waits_none_opens_again_and_the_log_says_so() {
    let started = started();
    assert_eq!(
        started.command("open_provider_again", json!({})),
        Err(json!("no_page"))
    );
    let (port, attempt) = begun_on_a_port(&started);
    got(
        port,
        &format!("/callback?code=C1&state={}", attempt.state()),
    );
    assert!(attempt.ended().is_ok());

    assert_eq!(
        started.command("open_provider_again", json!({})),
        Err(json!("no_page"))
    );

    for line in started.wait_for_lines("page.refused", 2) {
        assert_eq!(line["level"], "error");
    }
    assert_eq!(started.device.opened().len(), 1);
    assert!(lines_so_far(&started, "page.failed").is_empty());

    // Nor is there one after a page that didn't open, which the opener would say is `not_opened`.
    started.device.fail_opens();
    assert_eq!(refused(&started), Err(json!("not_opened")));
    assert_eq!(
        started.command("open_provider_again", json!({})),
        Err(json!("no_page"))
    );
}
