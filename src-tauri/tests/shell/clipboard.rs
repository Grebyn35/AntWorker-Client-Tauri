//! The clipboard: what the `copy` command puts on the system's clipboard, and what the
//! `copy_secret` command puts there until its clearing.

use std::time::Duration;

use serde_json::json;
use test_support::TRACE_ID;

use crate::support::{
    OTHER_TRACE_ID, SECRET, Started, assert_cleared_line, assert_uncleared_line, copy_a_secret,
    lines_so_far, quiet, start, wait_for, wait_for_start,
};

#[test]
fn shell_058_each_copy_puts_its_text_on_the_clipboard() {
    let started = start(quiet());

    let first = started.command("copy", json!({ "text": TRACE_ID }));
    let second = started.command("copy", json!({ "text": OTHER_TRACE_ID }));

    assert_eq!(first, Ok(json!(null)));
    assert_eq!(second, Ok(json!(null)));
    assert_eq!(started.device.copied(), [TRACE_ID, OTHER_TRACE_ID]);
}

#[test]
fn shell_058_a_copy_that_the_clipboard_doesnt_take_fails_and_is_a_line_of_the_log() {
    let started = start(quiet());
    wait_for_start(&started);
    started.device.fail_copies();

    let answer = started.command("copy", json!({ "text": TRACE_ID }));
    let line = started.wait_for_line("clipboard.failed");

    assert_eq!(answer, Err(json!("not_copied")));
    assert_eq!(line["level"], "error");
    assert_eq!(line["half"], "shell");
    assert_eq!(line["kind"], "TestFailure");
    assert!(!line.to_string().contains(TRACE_ID), "{line}");
}

#[test]
fn shell_058_a_copy_whose_text_is_no_text_copies_nothing() {
    let started = start(quiet());

    let answers = [
        started.command("copy", json!({ "text": 5 })),
        started.command("copy", json!({ "text": null })),
        started.command("copy", json!({})),
        started.command("copy", json!({ "text": [TRACE_ID] })),
    ];

    assert!(answers.iter().all(Result::is_err), "{answers:?}");
    assert!(started.device.copied().is_empty());
}

/// How long the clipboard keeps a secret that the app copied, where nothing else is copied since
/// (SHELL-071).
const SECRET_KEPT: Duration = Duration::from_secs(60);

/// An app that has started, quietly, and copied [`SECRET`] as a secret.
fn with_a_secret() -> Started {
    let started = start(quiet());
    copy_a_secret(&started);
    started
}

#[test]
fn shell_071_a_secret_is_on_the_clipboard_until_its_minute_ends_and_is_emptied_then() {
    let started = start(quiet());

    let answer = started.command("copy_secret", json!({ "text": SECRET }));

    assert_eq!(answer, Ok(json!(null)));
    assert_eq!(started.device.copied(), [SECRET]);
    assert_eq!(started.device.waits_of(SECRET_KEPT), 1);
    assert!(started.device.cleared().is_empty());
    started.device.pass_the_last_wait_of(SECRET_KEPT);
    assert_cleared_line(&started.wait_for_line("clipboard.cleared"));
    assert_eq!(started.device.cleared(), [SECRET]);
}

#[test]
fn shell_071_what_another_program_copied_since_stays_on_the_clipboard() {
    let started = with_a_secret();

    started.device.copy_elsewhere();
    started.device.pass_the_last_wait_of(SECRET_KEPT);

    wait_for("the shell's clearing", || {
        (started.device.clearings() == 1).then_some(())
    });
    assert!(started.device.cleared().is_empty());
    assert!(lines_so_far(&started, "clipboard.cleared").is_empty());
}

#[test]
fn shell_071_what_the_app_copied_since_stays_on_the_clipboard() {
    let started = with_a_secret();

    started
        .command("copy", json!({ "text": TRACE_ID }))
        .expect("the trace ID is copied");
    started.device.pass_the_last_wait_of(SECRET_KEPT);

    wait_for("the shell's clearing", || {
        (started.device.clearings() == 1).then_some(())
    });
    assert!(started.device.cleared().is_empty());
}

#[test]
fn shell_071_a_second_secret_ends_the_firsts_wait_and_is_emptied_at_the_end_of_its_own() {
    let started = with_a_secret();

    started
        .command("copy_secret", json!({ "text": "ABCD-EFGH" }))
        .expect("the codes are copied");

    assert_eq!(started.device.waits_begun(SECRET_KEPT), 2);
    wait_for("the first wait's end", || {
        (started.device.waits_of(SECRET_KEPT) == 1).then_some(())
    });
    assert!(started.device.cleared().is_empty());
    started.device.pass_the_last_wait_of(SECRET_KEPT);
    started.wait_for_line("clipboard.cleared");
    assert_eq!(started.device.cleared(), ["ABCD-EFGH"]);
    assert_eq!(started.device.clearings(), 1);
}

#[test]
fn shell_071_a_secret_that_the_clipboard_doesnt_take_fails_and_leaves_the_earlier_ones_wait() {
    let started = start(quiet());
    wait_for_start(&started);
    copy_a_secret(&started);
    started.device.fail_copies();

    let answer = started.command("copy_secret", json!({ "text": "ABCD-EFGH" }));

    assert_eq!(answer, Err(json!("not_copied")));
    let line = started.wait_for_line("clipboard.failed");
    assert_eq!(line["level"], "error");
    assert_eq!(line["kind"], "TestFailure");
    assert!(!line.to_string().contains("ABCD-EFGH"), "{line}");
    assert_eq!(started.device.waits_begun(SECRET_KEPT), 1);
    started.device.pass_the_last_wait_of(SECRET_KEPT);
    started.wait_for_line("clipboard.cleared");
    assert_eq!(started.device.cleared(), [SECRET]);
}

#[test]
fn shell_071_a_secret_whose_mark_cant_be_read_is_emptied_fails_and_leaves_the_earlier_wait_nothing()
{
    for emptying in ["empties", "fails"] {
        let started = start(quiet());
        wait_for_start(&started);
        copy_a_secret(&started);
        started.device.fail_marks();
        if emptying == "fails" {
            started.device.fail_clears();
        }

        let answer = started.command("copy_secret", json!({ "text": "ABCD-EFGH" }));

        assert_eq!(answer, Err(json!("not_copied")), "{emptying}");
        let line = started.wait_for_line("clipboard.failed");
        assert_eq!(line["level"], "error", "{emptying}");
        assert_eq!(line["kind"], "TestFailure", "{emptying}");
        assert!(!line.to_string().contains("ABCD-EFGH"), "{line}");
        assert_eq!(started.device.copied(), [SECRET, "ABCD-EFGH"], "{emptying}");
        let emptied: &[&str] = if emptying == "empties" {
            &["ABCD-EFGH"]
        } else {
            &[]
        };
        assert_eq!(started.device.emptied(), emptied, "{emptying}");
        assert_eq!(started.device.waits_begun(SECRET_KEPT), 1, "{emptying}");
        started.device.pass_the_last_wait_of(SECRET_KEPT);
        wait_for("the shell's clearing", || {
            (started.device.clearings() == 1).then_some(())
        });
        assert!(started.device.cleared().is_empty(), "{emptying}");
        assert!(
            lines_so_far(&started, "clipboard.cleared").is_empty(),
            "{emptying}"
        );
    }
}

#[test]
fn shell_071_a_clearing_that_fails_is_a_line_of_the_log() {
    let started = with_a_secret();
    started.device.fail_clears();

    started.device.pass_the_last_wait_of(SECRET_KEPT);

    assert_uncleared_line(&started.wait_for_line("clipboard.uncleared"));
}

#[test]
fn shell_071_the_apps_end_empties_the_clipboard_of_a_secret_whose_minute_runs() {
    let started = with_a_secret();

    let ended = started.end();

    assert_eq!(ended.device.cleared(), [SECRET]);
    assert_cleared_line(&ended.wait_for_line("clipboard.cleared"));
}

#[test]
fn shell_071_a_clearing_at_the_apps_end_that_fails_is_a_line_of_the_log() {
    let started = with_a_secret();
    started.device.fail_clears();

    let ended = started.end();

    assert_uncleared_line(&ended.wait_for_line("clipboard.uncleared"));
}

#[test]
fn shell_071_the_apps_end_after_the_minute_empties_nothing_more() {
    let started = with_a_secret();
    started.device.pass_the_last_wait_of(SECRET_KEPT);
    started.wait_for_line("clipboard.cleared");

    let ended = started.end();

    assert_eq!(ended.device.clearings(), 2);
    assert_eq!(ended.device.cleared(), [SECRET]);
}

#[test]
fn shell_071_the_apps_end_leaves_what_was_copied_since() {
    let started = with_a_secret();
    started.device.copy_elsewhere();

    let ended = started.end();

    assert_eq!(ended.device.clearings(), 1);
    assert!(ended.device.cleared().is_empty());
}

#[test]
fn shell_071_a_secret_whose_text_is_no_text_copies_nothing() {
    let started = start(quiet());

    let answers = [
        started.command("copy_secret", json!({ "text": 5 })),
        started.command("copy_secret", json!({ "text": null })),
        started.command("copy_secret", json!({})),
        started.command("copy_secret", json!({ "text": [SECRET] })),
        started.command("copy_secret", json!({ "text": { "text": SECRET } })),
    ];

    assert!(answers.iter().all(Result::is_err), "{answers:?}");
    assert!(started.device.copied().is_empty());
    assert_eq!(started.device.waits_begun(SECRET_KEPT), 0);
}
