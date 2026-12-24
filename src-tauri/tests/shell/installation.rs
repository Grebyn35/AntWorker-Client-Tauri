//! The installation's ID, which the device store keeps, and the device's name, which a sign-in
//! and a registration carry.

use serde_json::{Value, json};

use crate::support::{
    DEVICE_NAME, DIRECTORY_NOT_REMOVED, PROVIDER, REGISTER, SIGN_IN, Start, provider_sign_in,
    quiet, register, sent_refused, sign_in, sign_in_body, start, started, started_keeping,
    store_failures,
};

/// The window's request of each operation that carries the device's fields.
fn requests() -> [(&'static str, Value); 3] {
    [
        (SIGN_IN, sign_in("ada@example.com")),
        (PROVIDER, provider_sign_in()),
        (REGISTER, register("ada@example.com", "Ada")),
    ]
}

/// Whether `id` has the form of a UUID of version 4, written with its hyphens.
fn is_uuid_v4(id: &Value) -> bool {
    id.as_str()
        .and_then(|id| {
            uuid::Uuid::try_parse(id)
                .ok()
                .map(|uuid| (id.to_owned(), uuid))
        })
        .is_some_and(|(id, uuid)| {
            uuid.get_version_num() == 4 && uuid.hyphenated().to_string() == id
        })
}

#[test]
fn shell_033_the_first_sign_in_makes_the_id_and_the_next_sends_the_same() {
    let started = started();

    let first = sign_in_body(&started);
    let second = sign_in_body(&started);

    assert!(is_uuid_v4(&first["device_id"]), "{first}");
    assert_eq!(second["device_id"], first["device_id"]);
    assert_eq!(
        started.device.device_stored(),
        json!({ "installation_id": first["device_id"] })
    );
}

#[test]
fn shell_033_an_id_of_1_to_64_characters_that_the_store_held_is_sent() {
    let longest = format!("kept_ID-{}", "9".repeat(56));
    for id in ["k", "kept_ID-1", longest.as_str()] {
        let started = started_keeping(format!(r#"{{"installation_id":"{id}"}}"#).as_bytes());

        assert_eq!(sign_in_body(&started)["device_id"], id);
    }
}

#[test]
fn shell_033_a_store_in_another_form_gets_a_new_id_and_a_line() {
    let long = "a".repeat(65);
    for held in [
        r#"{"installation_id":"one","installation_id":"two"}"#.to_owned(),
        r#"{"installation_id":7}"#.to_owned(),
        r#"{"installation_id":""}"#.to_owned(),
        r#"{"installation_id":"a b"}"#.to_owned(),
        format!(r#"{{"installation_id":"{long}"}}"#),
        r#"{"installation_id":"one","colour":"dark"}"#.to_owned(),
        r#"{"installation_id":"one","theme":"system"}"#.to_owned(),
        r#"{"installation_id":"one","zoom":100}"#.to_owned(),
        r#"{"installation_id":"one","zoom":125.0}"#.to_owned(),
        r#"{"installation_id":"one","workspace_id":"one"}"#.to_owned(),
        r#"{"installation_id":"one","theme":"dark","sidebar_folded":true,"workspace_id":"7c6b5a49-3827-4f16-8e5d-4c3b2a190807","zoom":125,"colour":"dark"}"#
            .to_owned(),
        r#"["one"]"#.to_owned(),
        r#"{"installation_id":"one""#.to_owned(),
        "not JSON".to_owned(),
    ] {
        let started = started_keeping(held.as_bytes());

        let body = sign_in_body(&started);

        assert!(is_uuid_v4(&body["device_id"]), "{held}: {body}");
        assert_eq!(
            started.device.device_stored(),
            json!({ "installation_id": body["device_id"] }),
            "{held}"
        );
        let line = started.wait_for_line("device_store.failed");
        assert_eq!(line["level"], "warn", "{held}");
        assert_eq!(line["what"], "read", "{held}");
        assert_eq!(line["kind"], "Unreadable", "{held}");
    }
}

#[test]
fn shell_033_a_store_that_cant_be_read_keeps_the_id_that_the_shell_makes_while_the_app_runs() {
    let started = start(Start {
        device_store_taken: true,
        ..quiet()
    });

    let first = sign_in_body(&started);
    let second = sign_in_body(&started);

    assert!(is_uuid_v4(&first["device_id"]), "{first}");
    assert_eq!(second["device_id"], first["device_id"]);
    assert_eq!(store_failures(&started)[0]["what"], "read");
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_033_a_store_that_cant_be_written_keeps_its_id_while_the_app_runs() {
    let started = started();
    // A file in the place of the store's directory, so that the shell can't make it.
    let data_dir = started.device.data_dir();
    std::fs::create_dir_all(data_dir.parent().expect("the directory has a parent"))
        .expect("the directory above is made");
    std::fs::write(&data_dir, b"").expect("a file takes the directory's place");

    let first = sign_in_body(&started);
    let second = sign_in_body(&started);

    assert!(is_uuid_v4(&first["device_id"]), "{first}");
    assert_eq!(second["device_id"], first["device_id"]);
    // The shell read the store as it started, when nothing stood in the directory's place, so the
    // write alone fails, where the system says that a file stands where the directory would be made.
    let lines: Vec<Value> = store_failures(&started)
        .into_iter()
        .map(|line| json!({ "what": line["what"], "kind": line["kind"] }))
        .collect();
    assert_eq!(lines, [json!({ "what": "write", "kind": "AlreadyExists" })]);
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_033_a_store_whose_new_file_cant_be_made_keeps_its_id_while_the_app_runs() {
    let started = started();
    // A directory in the place of the file that the shell writes the store into first.
    let new = started.device.device_store().with_extension("json.new");
    std::fs::create_dir_all(new).expect("the directory is made");

    let first = sign_in_body(&started);
    let second = sign_in_body(&started);

    assert!(is_uuid_v4(&first["device_id"]), "{first}");
    assert_eq!(second["device_id"], first["device_id"]);
    let lines: Vec<Value> = store_failures(&started)
        .into_iter()
        .map(|line| json!({ "what": line["what"], "kind": line["kind"] }))
        .collect();
    assert_eq!(
        lines,
        [json!({ "what": "write", "kind": DIRECTORY_NOT_REMOVED })]
    );
}

#[test]
fn shell_033_a_store_of_the_five_fields_keeps_its_id() {
    let started = started_keeping(br#"{"installation_id":"k","theme":"dark","sidebar_folded":true,"workspace_id":"7c6b5a49-3827-4f16-8e5d-4c3b2a190807","zoom":125}"#);

    assert_eq!(sign_in_body(&started)["device_id"], "k");
    assert_eq!(store_failures(&started), Vec::<Value>::new());
}

#[test]
fn shell_033_the_shell_reads_the_store_once_as_it_starts() {
    let started = started_keeping(br#"{"installation_id":"one"}"#);
    assert_eq!(sign_in_body(&started)["device_id"], "one");

    started
        .device
        .keep_device_store(br#"{"installation_id":"two"}"#);

    assert_eq!(sign_in_body(&started)["device_id"], "one");
}

#[test]
fn shell_034_each_sign_in_and_the_registration_carry_the_id_and_the_name() {
    let started = started();
    for (operation, request) in requests() {
        let body = sent_refused(&started, operation, request);

        assert!(is_uuid_v4(&body["device_id"]), "{operation}: {body}");
        assert_eq!(body["device_name"], DEVICE_NAME, "{operation}");
    }
    let bodies: Vec<Value> = started
        .api
        .requests()
        .iter()
        .map(test_support::Received::json)
        .collect();
    assert!(
        bodies
            .iter()
            .all(|body| body["device_id"] == bodies[0]["device_id"])
    );
}

#[test]
fn shell_034_a_name_is_cut_to_100_characters() {
    let started = started();
    for (given, cut) in [
        ("å".repeat(101), "å".repeat(100)),
        ("n".repeat(100), "n".repeat(100)),
    ] {
        started.device.set_device_name(Some(&given));

        assert_eq!(sign_in_body(&started)["device_name"], cut.as_str());
    }
}

#[test]
fn shell_034_no_name_an_empty_one_and_a_failed_read_leave_the_name_out() {
    let started = started();
    for name in [None, Some("")] {
        started.device.set_device_name(name);

        let body = sign_in_body(&started);

        assert!(body.get("device_name").is_none(), "{name:?}: {body}");
        assert!(is_uuid_v4(&body["device_id"]), "{name:?}: {body}");
    }
    started.device.fail_device_name();

    let body = sign_in_body(&started);

    assert!(body.get("device_name").is_none(), "{body}");
    let line = started.wait_for_line("device.name_unread");
    assert_eq!(line["level"], "warn");
    assert_eq!(line["kind"], "TestFailure");
}

#[cfg(unix)]
#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_035_the_store_and_its_directory_are_the_accounts_alone() {
    use std::os::unix::fs::PermissionsExt;

    let started = started();

    sign_in_body(&started);

    let mode = |path: &std::path::Path| {
        std::fs::metadata(path)
            .expect("the path is there")
            .permissions()
            .mode()
            & 0o777
    };
    assert_eq!(mode(&started.device.device_store()), 0o600);
    assert_eq!(mode(&started.device.data_dir()), 0o700);
}
