//! The installation's ID, which the device store keeps, and the device's name, which a sign-in
//! and a registration carry.

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{DEVICE_NAME, PROVIDER, REGISTER, SIGN_IN, Started, started, wait_for};

/// The device store's file, in its directory.
const DEVICE_STORE: &str = "device.json";

/// The window's request of each operation that carries the device's fields.
fn requests() -> [(&'static str, Value); 3] {
    [
        (
            SIGN_IN,
            json!({ "operation": SIGN_IN, "body": { "email": "ada@example.com", "password": "correct horse" } }),
        ),
        (
            PROVIDER,
            json!({ "operation": PROVIDER, "body": {
                "provider": "google",
                "code": "code",
                "code_verifier": "a-verifier-of-pkce-that-holds-43-characters-",
                "redirect_uri": "http://127.0.0.1:5000/callback",
            } }),
        ),
        (
            REGISTER,
            json!({ "operation": REGISTER, "body": {
                "email": "ada@example.com",
                "password": "correct horse",
                "name": "Ada",
            } }),
        ),
    ]
}

/// Sends `request` of `operation`, which the API refuses, and gives the body that reached the
/// API.
fn sent(started: &Started, operation: &str, request: Value) -> Value {
    started.api.reply(
        operation,
        Reply::problem(400, "request.invalid_body", &json!({})),
    );
    started.send(request).expect_err("the request is refused");
    started
        .api
        .requests()
        .last()
        .expect("the request reached the API")
        .json()
}

/// The body of a sign-in that reached the API.
fn signed_in(started: &Started) -> Value {
    let [(operation, request), ..] = requests();
    sent(started, operation, request)
}

/// The device store's file.
fn store(started: &Started) -> std::path::PathBuf {
    started.device.data_dir().join(DEVICE_STORE)
}

/// What the device store's file holds.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn stored(started: &Started) -> Value {
    serde_json::from_slice(&std::fs::read(store(started)).expect("the store is written"))
        .expect("the store is JSON")
}

/// Puts `text` in the place of the device store's file, as an earlier start of the app would.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn keep(started: &Started, text: &str) {
    std::fs::create_dir_all(started.device.data_dir()).expect("the directory is made");
    std::fs::write(store(started), text).expect("the store is written");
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

    let first = signed_in(&started);
    let second = signed_in(&started);

    assert!(is_uuid_v4(&first["device_id"]), "{first}");
    assert_eq!(second["device_id"], first["device_id"]);
    assert_eq!(
        stored(&started),
        json!({ "installation_id": first["device_id"] })
    );
}

#[test]
fn shell_033_an_id_of_1_to_64_characters_that_the_store_held_is_sent() {
    let longest = format!("kept_ID-{}", "9".repeat(56));
    for id in ["k", "kept_ID-1", longest.as_str()] {
        let started = started();
        keep(&started, &format!(r#"{{"installation_id":"{id}"}}"#));

        assert_eq!(signed_in(&started)["device_id"], id);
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
        r#"{"installation_id":"one","theme":"dark"}"#.to_owned(),
        r#"{}"#.to_owned(),
        r#"["one"]"#.to_owned(),
        r#"{"installation_id":"one""#.to_owned(),
        "not JSON".to_owned(),
    ] {
        let started = started();
        keep(&started, &held);

        let body = signed_in(&started);

        assert!(is_uuid_v4(&body["device_id"]), "{held}: {body}");
        assert_eq!(
            stored(&started),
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

    let first = signed_in(&started);
    let second = signed_in(&started);

    assert!(is_uuid_v4(&first["device_id"]), "{first}");
    assert_eq!(second["device_id"], first["device_id"]);
    // The write fails where the system says that a file stands where the directory would be made,
    // and on macOS and Linux the read before it too, where the system says that the path's
    // directory is no directory; on Windows it says that the file isn't there.
    let failed = || {
        started
            .log_lines()
            .into_iter()
            .filter(|line| line["event"] == "device_store.failed")
            .map(|line| json!({ "what": line["what"], "kind": line["kind"] }))
            .collect::<Vec<Value>>()
    };
    let write = json!({ "what": "write", "kind": "AlreadyExists" });
    let lines = wait_for("the line of the failed write", || {
        let lines = failed();
        lines
            .iter()
            .any(|line| line["what"] == "write")
            .then_some(lines)
    });
    let expected = if cfg!(unix) {
        vec![json!({ "what": "read", "kind": "NotADirectory" }), write]
    } else {
        vec![write]
    };
    assert_eq!(lines, expected);
}

#[test]
fn shell_034_each_sign_in_and_the_registration_carry_the_id_and_the_name() {
    let started = started();
    for (operation, request) in requests() {
        let body = sent(&started, operation, request);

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

        assert_eq!(signed_in(&started)["device_name"], cut.as_str());
    }
}

#[test]
fn shell_034_no_name_an_empty_one_and_a_failed_read_leave_the_name_out() {
    let started = started();
    for name in [None, Some("")] {
        started.device.set_device_name(name);

        let body = signed_in(&started);

        assert!(body.get("device_name").is_none(), "{name:?}: {body}");
        assert!(is_uuid_v4(&body["device_id"]), "{name:?}: {body}");
    }
    started.device.fail_device_name();

    let body = signed_in(&started);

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

    signed_in(&started);

    let mode = |path: &std::path::Path| {
        std::fs::metadata(path)
            .expect("the path is there")
            .permissions()
            .mode()
            & 0o777
    };
    assert_eq!(mode(&store(&started)), 0o600);
    assert_eq!(mode(&started.device.data_dir()), 0o700);
}
