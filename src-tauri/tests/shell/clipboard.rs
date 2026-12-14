//! The clipboard: what the `copy` command puts on the system's clipboard.

use serde_json::json;

use crate::support::{quiet, start, wait_for_start};

/// A trace ID, as a refusal gives one, which a screen copies.
const TRACE_ID: &str = "4bf92f3577b34da6a3ce929d0e0e4736";

#[test]
fn shell_058_each_copy_puts_its_text_on_the_clipboard() {
    let started = start(quiet());

    let first = started.command("copy", json!({ "text": TRACE_ID }));
    let second = started.command(
        "copy",
        json!({ "text": "0af7651916cd43dd8448eb211c80319c" }),
    );

    assert_eq!(first, Ok(json!(null)));
    assert_eq!(second, Ok(json!(null)));
    assert_eq!(
        started.device.copied(),
        [TRACE_ID, "0af7651916cd43dd8448eb211c80319c"]
    );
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
