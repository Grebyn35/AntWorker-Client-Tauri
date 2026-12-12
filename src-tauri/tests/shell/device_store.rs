//! A device store whose bytes are no text, which the shell reads as what the store holds in
//! another form (SHELL-033).

use crate::support::{sign_in_body, started};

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
