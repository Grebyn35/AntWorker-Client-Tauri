//! A device store whose bytes are no text, which the shell reads as what the store holds in
//! another form (SHELL-033).

use serde_json::Value;

use crate::support::{SIGN_IN, refused, sign_in, started};

/// The device store's file, in the directory that the device gives for the app's data.
const DEVICE_STORE: &str = "device.json";

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_033_a_store_whose_bytes_are_no_text_gets_a_new_id_and_a_line_of_the_kind_unreadable() {
    for held in [
        &b"{\"installation_id\":\"one\xff\"}"[..],
        b"\xff{\"installation_id\":\"one\"}",
    ] {
        let started = started();
        let dir = started.device.data_dir();
        std::fs::create_dir_all(&dir).expect("the directory is made");
        std::fs::write(dir.join(DEVICE_STORE), held).expect("the store is written");
        started
            .api
            .reply(SIGN_IN, refused(400, "request.invalid_body"));

        started
            .send(sign_in("ada@example.com"))
            .expect_err("the sign-in is refused");

        let line = started.wait_for_line("device_store.failed");
        assert_eq!(line["level"], "warn");
        assert_eq!(line["what"], "read");
        assert_eq!(line["kind"], "Unreadable");
        let kept: Value = serde_json::from_slice(
            &std::fs::read(dir.join(DEVICE_STORE)).expect("the store is written"),
        )
        .expect("the store is JSON");
        assert!(kept["installation_id"].is_string(), "{kept}");
    }
}
