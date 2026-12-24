//! The updates: when the shell asks for a newer version, what makes one ready, what a failure
//! shows, and what a restart installs, and the version that runs, which the window reads.

use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Offer, SigningKey};

use crate::support::{
    NEWER_VERSION, SECRET, Start, Started, assert_cleared_line, assert_uncleared_line,
    command_while_the_log_waits, copy_a_secret, lines_so_far, newer, next_message, release, start,
    wait_for,
};

/// A package's bytes. A shell test's package is never installed, so it needs no form.
const PACKAGE: &[u8] = b"the package of a newer version";

/// A start at which the place that serves updates offers a newer version.
fn with_newer() -> Start {
    Start {
        offer: Box::new(|key| newer(key, PACKAGE)),
        ..Start::default()
    }
}

#[test]
fn shell_011_an_installed_app_asks_at_its_start_and_again_once_four_hours_have_passed() {
    let started = start(Start::default());

    started.updates.wait_until_asked_for_newest(1);
    let waits = started.device.wait_until_shell_waits();

    assert_eq!(waits, Duration::from_secs(4 * 60 * 60));
    assert_eq!(
        started.updates.asked_for_newest(),
        1,
        "the shell asks no second time while it waits"
    );
    started.device.pass_the_wait();
    started.updates.wait_until_asked_for_newest(2);
    assert_eq!(
        started.device.wait_until_shell_waits(),
        client::UPDATE_CHECK_EVERY
    );
}

#[test]
fn shell_011_an_app_of_which_the_device_cant_tell_whether_an_installer_put_it_there_asks_for_none()
{
    let started = start(Start {
        installed_unknown: true,
        ..with_newer()
    });

    assert_asks_for_none_and_says_so_once(&started);
}

/// Asserts that `started` asks for no update and waits for no later check, and that its log says
/// so in one line, at the level of an error: the log holds no other once a line that the window
/// sent after it is there. The shell decides whether to ask in the app's setup, which the tests'
/// `start` runs before it gives the test the app, and the line that says why it asks for none is
/// written by an arm that starts nothing (`update::watch`), so a read after the line comes after
/// the decision.
fn assert_asks_for_none_and_says_so_once(started: &Started) {
    started.wait_for_line("update.unavailable");

    let said = lines_so_far(started, "update.unavailable");
    assert_eq!(said.len(), 1, "the log says so once");
    assert_eq!(said[0]["level"], "error");
    assert_eq!(started.updates.asked_for_newest(), 0);
    assert_eq!(
        started.device.waits(),
        0,
        "the shell waits for no later check"
    );
}

#[test]
fn shell_011_the_four_hours_start_once_the_download_has_ended() {
    let started = start(Start::default());
    started.device.wait_until_shell_waits();
    started.updates.offer(started.newer(PACKAGE));
    started.updates.hold_package();

    started.device.pass_the_wait();
    wait_for("the shell asks for the package", || {
        (started.updates.asked_for_package() == 1).then_some(())
    });

    assert_eq!(
        started.device.waits(),
        0,
        "the shell waits for no time while its download runs"
    );
    started.updates.let_package_go();
    started.wait_until_ready();
    assert_eq!(
        started.device.wait_until_shell_waits(),
        client::UPDATE_CHECK_EVERY
    );
}

#[test]
fn shell_011_an_app_that_no_installer_installed_asks_for_no_update() {
    let started = start(Start {
        installed: false,
        ..with_newer()
    });

    // A read after the line comes after the decision, as `assert_asks_for_none_and_says_so_once`
    // says.
    started.wait_for_line("update.off");

    assert_eq!(started.updates.asked_for_newest(), 0);
    assert_eq!(
        started.device.waits(),
        0,
        "the shell waits for no later check"
    );
    assert_eq!(started.command("update_status", json!({})), Ok(Value::Null));
}

#[test]
fn shell_011_an_app_for_which_the_updater_cant_be_made_asks_for_none_and_says_so() {
    let started = start(Start {
        updates_named: false,
        ..with_newer()
    });

    assert_asks_for_none_and_says_so_once(&started);
}

#[test]
fn shell_012_a_newer_version_is_downloaded_unasked_and_is_ready_under_its_version() {
    let started = start(with_newer());

    let ready = started.wait_until_ready();

    assert_eq!(ready, json!({ "version": NEWER_VERSION }));
    assert_eq!(started.updates.asked_for_package(), 1);
}

#[test]
fn shell_012_the_window_is_told_when_an_update_gets_ready() {
    let started = start(Start::default());
    let messages = started.messages("update_ready");
    started.device.wait_until_shell_waits();

    started.updates.offer(started.newer(PACKAGE));
    started.device.pass_the_wait();

    let message = next_message(&messages, "update_ready");
    assert_eq!(message, json!({ "version": NEWER_VERSION }));
}

#[test]
fn shell_012_a_check_that_finds_the_version_that_is_ready_downloads_it_no_more() {
    let started = start(with_newer());
    started.wait_until_ready();
    started.device.wait_until_shell_waits();

    started.device.pass_the_wait();
    started.updates.wait_until_asked_for_newest(2);
    started.device.wait_until_shell_waits();

    assert_eq!(started.updates.asked_for_package(), 1);
}

#[test]
fn shell_012_a_check_that_finds_a_version_newer_than_the_one_that_is_ready_downloads_it() {
    let started = start(with_newer());
    started.wait_until_ready();
    started.device.wait_until_shell_waits();
    let messages = started.messages("update_ready");
    let newest = "999.1.0";
    started
        .updates
        .offer(release(&started.key, newest, PACKAGE));

    started.device.pass_the_wait();

    let message = next_message(&messages, "update_ready");
    assert_eq!(message, json!({ "version": newest }));
    assert_eq!(started.updates.asked_for_package(), 2);
    assert_eq!(
        started.command("update_status", json!({})),
        Ok(json!({ "version": newest }))
    );
}

#[test]
fn shell_012_a_version_that_is_not_newer_is_not_downloaded() {
    let started = start(Start::default());
    started.device.wait_until_shell_waits();
    let same = started.version();
    started.updates.offer(release(&started.key, &same, PACKAGE));

    started.device.pass_the_wait();
    started.updates.wait_until_asked_for_newest(2);
    started.device.wait_until_shell_waits();

    assert_eq!(started.updates.asked_for_package(), 0);
    assert_eq!(started.command("update_status", json!({})), Ok(Value::Null));
}

/// Starts the app with an offer of a newer version whose signature is `signature`'s, waits
/// until the shell has dealt with it, and asserts that no update is ready.
fn assert_not_ready(signature: impl FnOnce(&SigningKey) -> String + 'static) {
    let started = start(Start {
        offer: Box::new(|key| Offer::Release {
            version: NEWER_VERSION.into(),
            package: PACKAGE.to_vec(),
            signature: signature(key),
        }),
        ..Start::default()
    });
    let messages = started.messages("update_ready");

    let line = started.wait_for_line("update.download_failed");
    started.device.wait_until_shell_waits();

    assert_eq!(line["level"], "warn");
    assert_eq!(started.updates.asked_for_package(), 1);
    assert_eq!(started.command("update_status", json!({})), Ok(Value::Null));
    assert!(
        messages.try_recv().is_err(),
        "the window is told of no update"
    );
}

#[test]
fn shell_012_a_package_signed_with_another_key_is_not_ready() {
    assert_not_ready(|_| SigningKey::generate().sign(PACKAGE, NEWER_VERSION));
}

#[test]
fn shell_012_a_package_whose_signature_is_of_other_bytes_is_not_ready() {
    assert_not_ready(|key| key.sign(b"another package", NEWER_VERSION));
}

#[test]
fn shell_012_a_package_signed_for_another_version_is_not_ready() {
    assert_not_ready(|key| key.sign(PACKAGE, "998.0.0"));
}

#[test]
fn shell_012_a_package_whose_signature_names_no_version_is_not_ready() {
    assert_not_ready(|key| key.sign_without_version(PACKAGE));
}

/// Asserts that the check after the shell's wait finds a newer version at `place`, and makes it
/// ready.
fn assert_the_next_check_goes_on(started: &Started, place: &test_support::UpdatePlace) {
    place.offer(started.newer(PACKAGE));
    started.device.pass_the_wait();
    assert_eq!(
        started.wait_until_ready(),
        json!({ "version": NEWER_VERSION })
    );
}

/// Starts the app at a place that answers what `offer` gives, and asserts that the failure that
/// the log's first line of `event` says shows nothing, is a warning, and is followed by a check
/// that finds a newer version.
fn assert_a_failure_is_silent(offer: impl FnOnce(&SigningKey) -> Offer + 'static, event: &str) {
    let started = start(Start {
        offer: Box::new(offer),
        ..Start::default()
    });
    let messages = started.messages("update_ready");

    let line = started.wait_for_line(event);
    started.device.wait_until_shell_waits();

    assert_eq!(line["level"], "warn");
    assert_eq!(started.command("update_status", json!({})), Ok(Value::Null));
    assert!(messages.try_recv().is_err(), "the window is told nothing");
    assert_the_next_check_goes_on(&started, &started.updates);
}

#[test]
fn shell_013_a_check_that_the_place_refuses_is_silent_and_the_next_one_goes_on() {
    assert_a_failure_is_silent(|_| Offer::Status(500), "update.check_failed");
}

#[test]
fn shell_013_a_check_whose_answer_is_no_release_is_silent_and_the_next_one_goes_on() {
    assert_a_failure_is_silent(
        |_| Offer::Body("{\"version\": 7, \"version\": \"x\"".into()),
        "update.check_failed",
    );
}

#[test]
fn shell_013_a_check_that_reaches_no_place_is_silent_and_the_next_one_goes_on() {
    let mut started = start(Start::default());
    started.device.wait_until_shell_waits();
    let messages = started.messages("update_ready");
    // The place goes, and a new one takes its address once the check has failed.
    let endpoint = started.updates.endpoint();
    let port: u16 = endpoint
        .trim_end_matches("/latest.json")
        .rsplit(':')
        .next()
        .and_then(|port| port.parse().ok())
        .expect("the address has a port");
    drop(std::mem::replace(
        &mut started.updates,
        test_support::UpdatePlace::start(),
    ));

    started.device.pass_the_wait();
    let line = started.wait_for_line("update.check_failed");
    started.device.wait_until_shell_waits();

    assert_eq!(line["level"], "warn");
    assert!(messages.try_recv().is_err(), "the window is told nothing");
    let again = test_support::UpdatePlace::start_on(port);
    assert_the_next_check_goes_on(&started, &again);
}

#[test]
fn shell_013_a_download_that_fails_is_silent_and_the_next_check_goes_on() {
    assert_a_failure_is_silent(
        |key| Offer::Announced {
            version: NEWER_VERSION.into(),
            signature: key.sign(PACKAGE, NEWER_VERSION),
        },
        "update.download_failed",
    );
}

#[test]
fn shell_014_a_restart_installs_the_ready_update_and_opens_the_app_again() {
    let started = start(with_newer());
    started.wait_until_ready();

    let answer = started.command("restart_to_update", json!({}));

    assert_eq!(answer, Ok(Value::Null));
    assert_eq!(
        started.device.installs(),
        vec![(NEWER_VERSION.to_owned(), PACKAGE.to_vec())]
    );
    assert_eq!(started.device.restarts(), 1);
}

/// An app whose update is ready, and which copied [`SECRET`] as a secret.
fn ready_with_a_secret() -> Started {
    let started = start(with_newer());
    started.wait_until_ready();
    copy_a_secret(&started);
    started
}

#[test]
fn shell_071_a_restart_to_an_update_empties_the_clipboard_of_a_secret_before_the_install() {
    let started = ready_with_a_secret();

    let answer = started.command("restart_to_update", json!({}));

    assert_eq!(answer, Ok(Value::Null));
    assert_eq!(started.device.cleared(), [SECRET]);
    let at_installs = started.device.left_at_installs();
    assert_eq!(
        at_installs
            .iter()
            .map(|left| left.cleared)
            .collect::<Vec<_>>(),
        [1]
    );
    assert_cleared_line(&started.wait_for_line("clipboard.cleared"));
}

#[test]
fn shell_071_a_clearing_at_a_restart_that_fails_is_a_line_of_the_log() {
    let started = ready_with_a_secret();
    started.device.fail_clears();

    let answer = started.command("restart_to_update", json!({}));

    assert_eq!(answer, Ok(Value::Null));
    assert_uncleared_line(&started.wait_for_line("clipboard.uncleared"));
}

#[test]
fn shell_014_nothing_is_installed_until_the_person_restarts() {
    let started = start(with_newer());

    started.wait_until_ready();
    started.device.wait_until_shell_waits();

    assert_eq!(started.device.installs(), vec![]);
    assert_eq!(started.device.restarts(), 0);
}

#[test]
fn shell_014_a_restart_with_no_update_ready_installs_nothing() {
    let started = start(Start::default());
    started.device.wait_until_shell_waits();

    let answer = started.command("restart_to_update", json!({}));

    assert_eq!(answer, Err(json!("nothing_ready")));
    assert_eq!(started.device.installs(), vec![]);
    assert_eq!(started.device.restarts(), 0);
}

#[test]
fn shell_014_an_install_that_fails_leaves_the_app_running_and_the_update_ready() {
    let started = start(with_newer());
    started.wait_until_ready();
    started.device.fail_installs();

    let answer = started.command("restart_to_update", json!({}));

    assert_eq!(answer, Err(json!("install_failed")));
    assert_eq!(started.device.restarts(), 0);
    let line = started.wait_for_line("update.install_failed");
    assert_eq!(line["level"], "error");
    assert_eq!(line["kind"], "TestFailure");
    assert_eq!(
        started.command("update_status", json!({})),
        Ok(json!({ "version": NEWER_VERSION }))
    );
}

#[test]
fn shell_014_the_line_of_an_install_is_in_the_file_before_the_install_which_may_end_the_process() {
    let started = ready_with_a_secret();

    let answer = command_while_the_log_waits(&started, "restart_to_update");

    assert_eq!(answer, Ok(Value::Null));
    let [left] = &started.device.left_at_installs()[..] else {
        panic!("the update was installed once");
    };
    assert!(left.log.contains("update.installing"), "{}", left.log);
}

#[test]
fn shell_014_an_app_that_isnt_opened_again_once_the_update_is_in_place_runs_on_with_it_ready() {
    let started = start(with_newer());
    started.wait_until_ready();
    started.device.panic_next_restart();

    let answer = started.command("restart_to_update", json!({}));

    assert_eq!(answer, Err(json!("not_opened_again")));
    assert_eq!(started.device.installs().len(), 1);
    assert_eq!(started.device.restarts(), 0);
    started.wait_for_line("app.restart_failed");
    assert!(lines_so_far(&started, "update.install_failed").is_empty());
    assert_eq!(
        started.command("update_status", json!({})),
        Ok(json!({ "version": NEWER_VERSION }))
    );
}

#[test]
fn shell_075_the_window_reads_the_version_that_runs_which_is_the_package_s() {
    let started = start(Start::default());

    assert_eq!(
        started.command("version", json!({})),
        Ok(json!(env!("CARGO_PKG_VERSION")))
    );
}
