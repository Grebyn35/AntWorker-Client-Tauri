//! The device store: one whose bytes are no text, which the shell reads as what the store holds in
//! another form (SHELL-033), and what the person chose on this device, which the window reads of it
//! (SHELL-073).

use serde_json::{Value, json};

use crate::support::{Started, sign_in_body, started};

/// What the command `chosen` answers.
fn chosen(started: &Started) -> Value {
    started
        .command("chosen", json!({}))
        .expect("the command answers")
}

#[test]
fn shell_033_a_store_whose_bytes_are_no_text_gets_a_new_id_and_a_line_of_the_kind_unreadable() {
    for held in [
        &b"{\"installation_id\":\"one\xff\"}"[..],
        b"\xff{\"installation_id\":\"one\"}",
    ] {
        let started = started();
        started.device.keep_device_store(held);

        let body = sign_in_body(&started);

        let line = started.wait_for_line("device_store.failed");
        assert_eq!(line["level"], "warn");
        assert_eq!(line["what"], "read");
        assert_eq!(line["kind"], "Unreadable");
        let kept = started.device.device_stored();
        assert!(kept["installation_id"].is_string(), "{kept}");
        assert_eq!(kept["installation_id"], body["device_id"]);
    }
}

#[test]
fn shell_033_a_store_with_no_id_keeps_what_the_person_chose_beside_the_id_that_the_shell_makes() {
    for (held, chose) in [
        (
            r#"{"theme":"dark","sidebar_folded":true}"#,
            json!({ "theme": "dark", "sidebar_folded": true }),
        ),
        (r#"{"theme":"light"}"#, json!({ "theme": "light" })),
        (
            r#"{"zoom":67,"sidebar_folded":true}"#,
            json!({ "sidebar_folded": true, "zoom": 67 }),
        ),
        (r#"{"sidebar_folded":false}"#, json!({})),
        ("{}", json!({})),
    ] {
        let started = started();
        started.device.keep_device_store(held.as_bytes());

        let body = sign_in_body(&started);

        let mut kept = chose;
        kept["installation_id"] = body["device_id"].clone();
        assert_eq!(started.device.device_stored(), kept, "{held}");
        assert!(
            started
                .log_lines()
                .iter()
                .all(|line| line["event"] != "device_store.failed"),
            "{held}"
        );
    }
}

#[test]
fn shell_073_the_window_reads_the_theme_and_the_folded_sidebar_that_the_store_keeps() {
    for (held, answer) in [
        (
            Some(r#"{"installation_id":"k","theme":"dark","sidebar_folded":true}"#),
            json!({ "theme": "dark", "sidebar_folded": true }),
        ),
        (
            Some(r#"{"sidebar_folded":false,"theme":"light"}"#),
            json!({ "theme": "light", "sidebar_folded": false }),
        ),
        (
            Some(r#"{"installation_id":"k"}"#),
            json!({ "theme": "system", "sidebar_folded": false }),
        ),
        (None, json!({ "theme": "system", "sidebar_folded": false })),
    ] {
        let started = started();
        if let Some(held) = held {
            started.device.keep_device_store(held.as_bytes());
        }

        assert_eq!(chosen(&started), answer, "{held:?}");
        assert!(
            started
                .log_lines()
                .iter()
                .all(|line| line["event"] != "device_store.failed"),
            "{held:?}"
        );
    }
}

#[test]
fn shell_073_a_store_in_another_form_reads_as_nothing_chosen_with_a_line_and_its_id_is_made_anew() {
    for held in [
        r#"{"installation_id":"k","theme":"dark","theme":"light"}"#,
        r#"{"installation_id":"k","theme":"system"}"#,
        r#"{"installation_id":"k","theme":"Dark"}"#,
        r#"{"installation_id":"k","theme":1}"#,
        r#"{"installation_id":"k","theme":null}"#,
        r#"{"installation_id":"k","sidebar_folded":"true"}"#,
        r#"{"installation_id":"k","sidebar_folded":1}"#,
        r#"{"installation_id":"k","sidebar_folded":true,"width":2}"#,
        r#"{"installation_id":"k","zoom":100}"#,
        r#"{"installation_id":"k","zoom":126}"#,
        r#"{"installation_id":"k","zoom":125.0}"#,
        r#"{"installation_id":"k","zoom":1e2}"#,
        r#"{"installation_id":"k","zoom":-125}"#,
        r#"{"installation_id":"k","zoom":"125"}"#,
        r#"{"installation_id":"k","zoom":null}"#,
        r#"{"installation_id":"k","zoom":125,"zoom":150}"#,
        r#"{"installation_id":"k","theme":"dark""#,
    ] {
        let started = started();
        started.device.keep_device_store(held.as_bytes());

        assert_eq!(
            chosen(&started),
            json!({ "theme": "system", "sidebar_folded": false }),
            "{held}"
        );
        let line = started.wait_for_line("device_store.failed");
        assert_eq!(line["level"], "warn", "{held}");
        assert_eq!(line["what"], "read", "{held}");
        assert_eq!(line["kind"], "Unreadable", "{held}");
        let body = sign_in_body(&started);
        assert_ne!(body["device_id"], "k", "{held}");
        assert_eq!(
            started.device.device_stored(),
            json!({ "installation_id": body["device_id"] }),
            "{held}"
        );
    }
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_073_a_store_that_cant_be_read_reads_as_nothing_chosen_with_a_line() {
    let started = started();
    // A directory in the place of the store's file, which the system then can't read as a file.
    std::fs::create_dir_all(started.device.device_store()).expect("the directory is made");

    assert_eq!(
        chosen(&started),
        json!({ "theme": "system", "sidebar_folded": false })
    );
    let line = started.wait_for_line("device_store.failed");
    assert_eq!(line["what"], "read");
    let kind = if cfg!(windows) {
        "PermissionDenied"
    } else {
        "IsADirectory"
    };
    assert_eq!(line["kind"], kind);
}
