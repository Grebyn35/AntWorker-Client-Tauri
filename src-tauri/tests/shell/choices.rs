//! What the person chooses on this device, which the window keeps in the device store through the
//! command `choose` (SHELL-074).

use serde_json::{Value, json};

use crate::support::{
    Started, chosen, sign_in_body, started, store_failures, store_made_a_directory,
};

/// Sends the command `choose` with `choice`, and gives what it answers, or its failure.
fn choose(started: &Started, choice: Value) -> Result<Value, Value> {
    started.command("choose", json!({ "choice": choice }))
}

#[test]
fn shell_074_each_choice_is_kept_in_place_of_the_one_before_beside_the_id_and_the_other_choice() {
    let started = started();
    started
        .device
        .keep_device_store(br#"{"installation_id":"k","sidebar_folded":true,"zoom":150}"#);

    for (choice, answer, kept) in [
        (
            json!({ "theme": "dark" }),
            json!({ "theme": "dark", "sidebar_folded": true }),
            json!({ "installation_id": "k", "theme": "dark", "sidebar_folded": true, "zoom": 150 }),
        ),
        (
            json!({ "sidebar_folded": false }),
            json!({ "theme": "dark", "sidebar_folded": false }),
            json!({ "installation_id": "k", "theme": "dark", "zoom": 150 }),
        ),
        (
            json!({ "theme": "light" }),
            json!({ "theme": "light", "sidebar_folded": false }),
            json!({ "installation_id": "k", "theme": "light", "zoom": 150 }),
        ),
        (
            json!({ "sidebar_folded": true }),
            json!({ "theme": "light", "sidebar_folded": true }),
            json!({ "installation_id": "k", "theme": "light", "sidebar_folded": true, "zoom": 150 }),
        ),
        (
            json!({ "theme": "system" }),
            json!({ "theme": "system", "sidebar_folded": true }),
            json!({ "installation_id": "k", "sidebar_folded": true, "zoom": 150 }),
        ),
    ] {
        assert_eq!(
            choose(&started, choice.clone()),
            Ok(Value::Null),
            "{choice}"
        );

        assert_eq!(chosen(&started), answer, "{choice}");
        assert_eq!(started.device.device_stored(), kept, "{choice}");
    }
    assert_eq!(store_failures(&started), Vec::<Value>::new());
    assert_eq!(sign_in_body(&started)["device_id"], "k");
}

#[test]
fn shell_074_a_choice_where_the_store_holds_no_id_writes_none_and_the_first_sign_in_adds_one() {
    for held in [None, Some(&b"{\"theme\":\"dark\"\xff}"[..])] {
        let started = started();
        if let Some(held) = held {
            started.device.keep_device_store(held);
        }

        assert_eq!(
            choose(&started, json!({ "theme": "light" })),
            Ok(Value::Null)
        );

        assert_eq!(
            started.device.device_stored(),
            json!({ "theme": "light" }),
            "{held:?}"
        );
        let body = sign_in_body(&started);
        assert_eq!(
            started.device.device_stored(),
            json!({ "installation_id": body["device_id"], "theme": "light" }),
            "{held:?}"
        );
        let reads: Vec<Value> = store_failures(&started)
            .into_iter()
            .map(|line| json!([line["what"], line["kind"]]))
            .collect();
        let read = if held.is_some() {
            vec![json!(["read", "Unreadable"])]
        } else {
            Vec::new()
        };
        assert_eq!(reads, read, "{held:?}");
    }
}

#[test]
fn shell_074_a_choice_in_another_form_is_refused_and_changes_nothing() {
    let held = r#"{"installation_id":"k","theme":"dark","sidebar_folded":true}"#;
    let started = started();
    started.device.keep_device_store(held.as_bytes());

    for input in [
        json!({ "choice": { "theme": "light", "sidebar_folded": false } }),
        json!({ "choice": { "theme": "Light" } }),
        json!({ "choice": { "theme": 1 } }),
        json!({ "choice": { "theme": null } }),
        json!({ "choice": { "theme": { "light": null } } }),
        json!({ "choice": { "theme": { "system": null } } }),
        json!({ "choice": { "sidebar_folded": "false" } }),
        json!({ "choice": { "sidebar_folded": 0 } }),
        json!({ "choice": { "zoom": 125 } }),
        json!({ "choice": { "width": 2 } }),
        json!({ "choice": {} }),
        json!({ "choice": "theme" }),
        json!({ "choice": ["theme", "light"] }),
        json!({ "choice": null }),
        json!({ "theme": "light" }),
        json!({}),
    ] {
        assert!(started.command("choose", input.clone()).is_err(), "{input}");

        assert_eq!(
            chosen(&started),
            json!({ "theme": "dark", "sidebar_folded": true }),
            "{input}"
        );
        assert_eq!(
            started.device.device_stored(),
            serde_json::from_str::<Value>(held).expect("JSON"),
            "{input}"
        );
    }
    assert_eq!(store_failures(&started), Vec::<Value>::new());
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_074_where_the_store_cant_be_written_the_choice_holds_while_the_app_runs_and_the_log_says_so()
 {
    let started = started();
    store_made_a_directory(&started);

    assert_eq!(
        choose(&started, json!({ "sidebar_folded": true })),
        Ok(Value::Null)
    );

    assert_eq!(
        chosen(&started),
        json!({ "theme": "system", "sidebar_folded": true })
    );
    let lines = store_failures(&started);
    assert_eq!(lines.len(), 2, "{lines:?}");
    assert_eq!(lines[0]["what"], "read");
    assert_eq!(lines[1]["what"], "write");
    assert_eq!(lines[1]["level"], "warn");
    assert!(lines[1]["kind"].is_string(), "{lines:?}");
    assert!(started.device.device_store().is_dir());
}
