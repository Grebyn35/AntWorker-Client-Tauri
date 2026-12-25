//! A request of which the shell can't make a try: one whose `If-Match` holds a line feed, which no
//! header can hold, one to an address that can hold no path, and one for whose key, or for the
//! installation's ID that it carries, the system gives no random number.

use serde_json::{Value, json};

use crate::support::{
    CREATE, REMOVE_AVATAR, SIGN_IN, Start, Started, create, members, quiet, refused, sign_in,
    started, started_with,
};

/// An app that has started, whose window sent a request of [`REMOVE_AVATAR`] whose `If-Match` holds a
/// line feed, ending no wait of the shell's, and how the request ended.
fn sent_unmade() -> (Started, Result<Value, Value>) {
    let started = started();
    let request = json!({ "operation": REMOVE_AVATAR, "if_match": "\"7\"\n" });
    let (ended, waits) = started.send_through_waits(request, 0);
    assert!(waits.is_empty());
    (started, ended)
}

#[test]
fn shell_024_a_try_that_the_shell_cant_make_ends_the_request_with_no_answer() {
    let (started, ended) = sent_unmade();

    assert_eq!(ended, Err(json!({ "kind": "no_answer" })));
    assert!(started.api.requests().is_empty());
}

#[test]
fn shell_026_a_try_that_the_shell_cant_make_is_one_line_request_unsent_at_error() {
    let (started, ended) = sent_unmade();
    ended.expect_err("the request ends with no answer");

    let line = started.wait_for_line("request.unsent");

    assert_eq!(line["level"], "error");
    assert_eq!(line["operation"], REMOVE_AVATAR);
    assert_eq!(line["try"], "1");
    assert_eq!(line["kind"], "InvalidHeaderValue");
    let tries: Vec<Value> = started
        .log_lines()
        .into_iter()
        .filter(|line| {
            line["event"]
                .as_str()
                .is_some_and(|event| event.starts_with("request."))
        })
        .collect();
    assert_eq!(tries, [line]);
}

#[test]
fn shell_036_a_try_that_the_shell_cant_make_is_not_tried_again() {
    let (started, ended) = sent_unmade();
    ended.expect_err("the request ends with no answer");

    started.wait_for_line("request.unsent");

    let lines = started.log_lines();
    let tries = lines.iter().filter(|line| line["try"].is_string());
    assert_eq!(tries.count(), 1);
    assert_eq!(started.device.waits(), 0);
}

#[test]
fn shell_024_a_try_to_an_address_that_can_hold_no_path_ends_the_request_with_no_answer() {
    let started = started_with(Start {
        api_address: Some("data:,api"),
        ..quiet()
    });

    let (ended, waits) = started.send_through_waits(members(), 0);

    assert_eq!(ended, Err(json!({ "kind": "no_answer" })));
    assert!(waits.is_empty());
    assert!(started.api.requests().is_empty());
    let line = started.wait_for_line("request.unsent");
    assert_eq!(line["kind"], "Address");
}

#[test]
fn shell_024_a_request_for_whose_id_the_system_gives_no_random_number_is_not_sent_and_the_next_is()
{
    for (operation, request) in [
        (CREATE, create("Acme")),
        (SIGN_IN, sign_in("ada@example.com")),
    ] {
        let started = started();
        started
            .api
            .reply(operation, refused(500, "request.internal_error"));
        started.device.fail_random_bytes(true);

        let unsent = started.send(request.clone());

        assert_eq!(unsent, Err(json!({ "kind": "no_answer" })));
        assert!(started.api.requests().is_empty());
        let line = started.wait_for_line("request.unsent");
        assert_eq!(line["level"], "error");
        assert_eq!(line["operation"], operation);
        assert_eq!(line["try"], "1");
        assert_eq!(line["kind"], "TestFailure");
        started.device.fail_random_bytes(false);
        started.send(request).expect_err("the API refuses it");
        assert_eq!(started.api.requests().len(), 1);
    }
}
