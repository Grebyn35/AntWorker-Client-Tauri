//! The device store: one whose bytes are no text, which the shell reads as what the store holds in
//! another form (SHELL-033), and what the person chose on this device, which the window reads of it
//! (SHELL-073).

use serde_json::{Value, json};

use crate::support::{chosen, sign_in_body, started, store_failures, store_made_a_directory};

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
        (
            r#"{"workspace_id":"7c6b5a49-3827-4f16-8e5d-4c3b2a190807"}"#,
            json!({ "workspace_id": "7c6b5a49-3827-4f16-8e5d-4c3b2a190807" }),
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
        assert_eq!(store_failures(&started), Vec::<Value>::new(), "{held}");
    }
}

#[test]
fn shell_073_the_window_reads_the_theme_the_folded_sidebar_and_the_workspace_that_the_store_keeps()
{
    for (held, answer) in [
        (
            Some(
                r#"{"installation_id":"k","workspace_id":"7c6b5a49-3827-4F16-8e5d-4C3B2A190807"}"#,
            ),
            json!({ "theme": "system", "sidebar_folded": false, "workspace_id": "7c6b5a49-3827-4F16-8e5d-4C3B2A190807" }),
        ),
        (
            Some(
                r#"{"workspace_id":"7c6b5a49-3827-4f16-8e5d-4c3b2a190807","theme":"dark","sidebar_folded":true}"#,
            ),
            json!({ "theme": "dark", "sidebar_folded": true, "workspace_id": "7c6b5a49-3827-4f16-8e5d-4c3b2a190807" }),
        ),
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
        assert_eq!(store_failures(&started), Vec::<Value>::new(), "{held:?}");
    }
}

#[test]
fn shell_073_a_store_in_another_form_reads_as_nothing_chosen_with_a_line() {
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
        r#"{"installation_id":"k","workspace_id":"7c6b5a4938274f168e5d4c3b2a190807"}"#,
        r#"{"installation_id":"k","workspace_id":"{7c6b5a49-3827-4f16-8e5d-4c3b2a190807}"}"#,
        r#"{"installation_id":"k","workspace_id":"urn:uuid:7c6b5a49-3827-4f16-8e5d-4c3b2a190807"}"#,
        r#"{"installation_id":"k","workspace_id":"7c6b5a49-3827-4f16-8e5d-4c3b2a19080g"}"#,
        r#"{"installation_id":"k","workspace_id":"7c6b5a49-3827-4f16-8e5d-4c3b2a1908077"}"#,
        r#"{"installation_id":"k","workspace_id":"7c6b5a49+3827-4f16-8e5d-4c3b2a190807"}"#,
        r#"{"installation_id":"k","workspace_id":7}"#,
        r#"{"installation_id":"k","workspace_id":null}"#,
        r#"{"installation_id":"k","workspace_id":"7c6b5a49-3827-4f16-8e5d-4c3b2a190807","workspace_id":"7c6b5a49-3827-4f16-8e5d-4c3b2a190807"}"#,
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
    }
}

#[test]
fn shell_073_a_store_that_cant_be_read_reads_as_nothing_chosen_with_a_line() {
    let started = started();
    store_made_a_directory(&started);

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
