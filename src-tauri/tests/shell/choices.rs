//! What the person chooses on this device, which the window keeps in the device store through the
//! command `choose` (SHELL-074).

use serde_json::{Value, json};

use crate::support::{
    Started, chosen, sign_in_body, started, store_failures, store_made_a_directory,
    store_write_failures,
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
}

#[test]
fn shell_074_the_workspace_is_kept_in_place_of_the_one_before_as_it_was_given_beside_the_rest() {
    let started = started();
    started
        .device
        .keep_device_store(br#"{"installation_id":"k","theme":"dark","zoom":150}"#);

    for workspace in [
        "7c6b5a49-3827-4f16-8e5d-4c3b2a190807",
        "1F2E3D4C-5B6A-4978-8695-A4B3C2D1E0F9",
    ] {
        assert_eq!(
            choose(&started, json!({ "workspace_id": workspace })),
            Ok(Value::Null),
            "{workspace}"
        );

        assert_eq!(
            chosen(&started),
            json!({ "theme": "dark", "sidebar_folded": false, "workspace_id": workspace }),
            "{workspace}"
        );
        assert_eq!(
            started.device.device_stored(),
            json!({ "installation_id": "k", "theme": "dark", "workspace_id": workspace, "zoom": 150 }),
            "{workspace}"
        );
    }
    assert_eq!(
        choose(&started, json!({ "sidebar_folded": true })),
        Ok(Value::Null)
    );
    assert_eq!(
        started.device.device_stored(),
        json!({
            "installation_id": "k",
            "theme": "dark",
            "sidebar_folded": true,
            "workspace_id": "1F2E3D4C-5B6A-4978-8695-A4B3C2D1E0F9",
            "zoom": 150,
        })
    );
    assert_eq!(store_failures(&started), Vec::<Value>::new());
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
        json!({ "choice": { "workspace_id": "7c6b5a4938274f168e5d4c3b2a190807" } }),
        json!({ "choice": { "workspace_id": "{7c6b5a49-3827-4f16-8e5d-4c3b2a190807}" } }),
        json!({ "choice": { "workspace_id": "urn:uuid:7c6b5a49-3827-4f16-8e5d-4c3b2a190807" } }),
        json!({ "choice": { "workspace_id": "7c6b5a49-3827-4f16-8e5d-4c3b2a19080g" } }),
        json!({ "choice": { "workspace_id": " 7c6b5a49-3827-4f16-8e5d-4c3b2a190807" } }),
        json!({ "choice": { "workspace_id": 7 } }),
        json!({ "choice": { "workspace_id": null } }),
        json!({ "choice": { "theme": "light", "workspace_id": "7c6b5a49-3827-4f16-8e5d-4c3b2a190807" } }),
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
    let writes = store_write_failures(&started);
    assert_eq!(writes.len(), 1, "{writes:?}");
    assert_eq!(writes[0]["level"], "warn");
    assert!(writes[0]["kind"].is_string(), "{writes:?}");
    assert!(started.device.device_store().is_dir());
}
