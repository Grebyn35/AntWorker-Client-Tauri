//! The opening of the app again, which the window asks for where a screen threw.

use serde_json::{Value, json};

use crate::support::{
    SECRET, Start, assert_cleared_line, command_while_the_log_waits, copy_a_secret, newer, quiet,
    start, start_alone,
};

#[test]
fn shell_106_a_restart_opens_the_app_again_and_installs_no_update_that_is_ready() {
    let started = start(Start {
        offer: Box::new(|key| newer(key, b"the package of a newer version")),
        ..Start::default()
    });
    started.wait_until_ready();

    let answer = started.command("restart", json!({}));

    assert_eq!(answer, Ok(Value::Null));
    assert_eq!(started.device.restarts(), 1);
    assert_eq!(started.device.installs(), vec![]);
    let line = started.wait_for_line("app.restarting");
    assert_eq!(line["level"], "info");
    assert_eq!(line["half"], "shell");
}

#[test]
fn shell_106_a_restart_that_doesnt_open_the_app_again_fails_and_is_a_line_of_the_log() {
    let started = start_alone(quiet());
    started.device.panic_next_restart();

    let answer = started.command("restart", json!({}));

    assert_eq!(answer, Err(json!("not_opened_again")));
    assert_eq!(started.device.restarts(), 0);
    let line = started.wait_for_line("app.restart_failed");
    assert_eq!(line["level"], "error");
    assert_eq!(line["kind"], "JoinError");
}

#[test]
fn shell_106_the_line_of_a_restart_is_in_the_file_before_the_app_is_opened_again() {
    let started = start(quiet());
    copy_a_secret(&started);

    let answer = command_while_the_log_waits(&started, "restart");

    assert_eq!(answer, Ok(Value::Null));
    let [left] = &started.device.left_at_restarts()[..] else {
        panic!("the app was opened again once");
    };
    assert!(left.log.contains("app.restarting"), "{}", left.log);
}

#[test]
fn shell_071_a_restart_that_the_window_asks_for_empties_the_clipboard_of_a_secret_first() {
    let started = start(quiet());
    copy_a_secret(&started);

    let answer = started.command("restart", json!({}));

    assert_eq!(answer, Ok(Value::Null));
    assert_eq!(started.device.cleared(), [SECRET]);
    let at_restarts = started.device.left_at_restarts();
    assert_eq!(
        at_restarts
            .iter()
            .map(|left| left.cleared)
            .collect::<Vec<_>>(),
        [1]
    );
    assert_cleared_line(&started.wait_for_line("clipboard.cleared"));
}
