//! The clipboard: what the `copy` command puts on the system's clipboard, and what the
//! `copy_secret` command puts there until its clearing.

use std::time::Duration;

use serde_json::{Value, json};
use test_support::TRACE_ID;

use crate::support::{
    OTHER_TRACE_ID, SECRET, Started, assert_cleared_line, assert_uncleared_line, lines_so_far,
    quiet, start, started, wait_for, with_a_secret,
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
    let started = started();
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

/// The path of a public file of a workspace, as an answer gives it in `content_url`.
const PUBLIC_FILE: &str = "/v1/public/workspace-files/3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b6a";

#[test]
fn shell_135_the_public_link_of_a_file_is_the_apis_address_with_the_path_of_the_file() {
    let started = started();
    let persons = PUBLIC_FILE.replace("workspace-files", "user-files");

    for path in [PUBLIC_FILE, &persons] {
        let answer = started.command("copy_public_link", json!({ "file": path }));

        assert_eq!(answer, Ok(json!(null)));
    }

    let links = [PUBLIC_FILE, &persons].map(|path| started.api.address() + path);
    assert_eq!(started.device.copied(), links);
}

#[test]
fn shell_135_the_shell_copies_nothing_of_what_is_no_path_of_a_public_file() {
    let started = started();
    let signed = "/v1/workspaces/w/files/f/content?expires=1&signature=s";

    let answers = [
        signed.to_owned(),
        format!("{PUBLIC_FILE}?a=1"),
        format!("{PUBLIC_FILE}/.."),
        format!("https://example.com{PUBLIC_FILE}"),
        PUBLIC_FILE.replace("3f2e1d0c", "3f2e1d0"),
        PUBLIC_FILE.replace("workspace-files", "avatars"),
    ]
    .map(|path| started.command("copy_public_link", json!({ "file": path })));

    assert!(answers.iter().all(Result::is_err), "{answers:?}");
    assert!(started.device.copied().is_empty());
}

#[test]
fn shell_135_a_link_that_the_clipboard_doesnt_take_is_a_line_of_the_log() {
    let started = started();
    started.device.fail_copies();

    let answer = started.command("copy_public_link", json!({ "file": PUBLIC_FILE }));

    assert_eq!(answer, Err(json!("not_copied")));
    let line = started.wait_for_line("clipboard.failed");
    assert!(!line.to_string().contains("workspace-files"), "{line}");
}

/// How long the clipboard keeps a secret that the app copied, where nothing else is copied since
/// (SHELL-071).
const SECRET_KEPT: Duration = Duration::from_secs(60);

/// An app that [`with_a_secret`] gives, since whose copy another program copied something else.
fn with_a_secret_copied_over() -> Started {
    let started = with_a_secret();
    started.device.copy_elsewhere();
    started
}

/// An app that [`with_a_secret`] gives, of whose secret no clearing can empty the clipboard.
fn with_a_secret_that_stays() -> Started {
    let started = with_a_secret();
    started.device.fail_clears();
    started
}

/// Ends the last minute of a secret that `started` copied, waits until the log holds the line
/// `clipboard.cleared`, and gives the first.
fn emptied_after_the_minute(started: &Started) -> Value {
    started.device.pass_the_last_wait_of(SECRET_KEPT);
    started.wait_for_line("clipboard.cleared")
}

/// Ends the last minute of a secret that `started` copied, waits until the shell has asked for its
/// first clearing of the clipboard, and fails where a clearing emptied it.
fn left_after_the_minute(started: &Started) {
    started.device.pass_the_last_wait_of(SECRET_KEPT);
    wait_for("the shell's clearing", || {
        (started.device.clearings() == 1).then_some(())
    });
    assert!(started.device.cleared().is_empty());
}

#[test]
fn shell_071_a_secret_is_on_the_clipboard_until_its_minute_ends_and_is_emptied_then() {
    let started = start(quiet());

    let answer = started.command("copy_secret", json!({ "text": SECRET }));

    assert_eq!(answer, Ok(json!(null)));
    assert_eq!(started.device.copied(), [SECRET]);
    assert_eq!(started.device.waits_of(SECRET_KEPT), 1);
    assert!(started.device.cleared().is_empty());
    assert_cleared_line(&emptied_after_the_minute(&started));
    assert_eq!(started.device.cleared(), [SECRET]);
}

#[test]
fn shell_071_what_another_program_copied_since_stays_on_the_clipboard() {
    let started = with_a_secret_copied_over();

    left_after_the_minute(&started);
    assert!(lines_so_far(&started, "clipboard.cleared").is_empty());
}

#[test]
fn shell_071_what_the_app_copied_since_stays_on_the_clipboard() {
    let started = with_a_secret();

    started
        .command("copy", json!({ "text": TRACE_ID }))
        .expect("the trace ID is copied");

    left_after_the_minute(&started);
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
    emptied_after_the_minute(&started);
    assert_eq!(started.device.cleared(), ["ABCD-EFGH"]);
    assert_eq!(started.device.clearings(), 1);
}

#[test]
fn shell_071_a_secret_that_the_clipboard_doesnt_take_fails_and_leaves_the_earlier_ones_wait() {
    let started = with_a_secret();
    started.device.fail_copies();

    let answer = started.command("copy_secret", json!({ "text": "ABCD-EFGH" }));

    assert_eq!(answer, Err(json!("not_copied")));
    let line = started.wait_for_line("clipboard.failed");
    assert_eq!(line["level"], "error");
    assert_eq!(line["kind"], "TestFailure");
    assert!(!line.to_string().contains("ABCD-EFGH"), "{line}");
    assert_eq!(started.device.waits_begun(SECRET_KEPT), 1);
    emptied_after_the_minute(&started);
    assert_eq!(started.device.cleared(), [SECRET]);
}

#[test]
fn shell_071_a_secret_whose_mark_cant_be_read_is_emptied_fails_and_leaves_the_earlier_wait_nothing()
{
    for emptying in ["empties", "fails"] {
        let started = with_a_secret();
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
        left_after_the_minute(&started);
        assert!(
            lines_so_far(&started, "clipboard.cleared").is_empty(),
            "{emptying}"
        );
    }
}

#[test]
fn shell_071_a_clearing_that_fails_is_a_line_of_the_log() {
    let started = with_a_secret_that_stays();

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
    let started = with_a_secret_that_stays();

    let ended = started.end();

    assert_uncleared_line(&ended.wait_for_line("clipboard.uncleared"));
}

#[test]
fn shell_071_the_apps_end_after_the_minute_empties_nothing_more() {
    let started = with_a_secret();
    emptied_after_the_minute(&started);

    let ended = started.end();

    assert_eq!(ended.device.clearings(), 2);
    assert_eq!(ended.device.cleared(), [SECRET]);
}

#[test]
fn shell_071_the_apps_end_leaves_what_was_copied_since() {
    let started = with_a_secret_copied_over();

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
