//! A request of which the shell can't make a try: one whose `If-Match` holds a line feed, which no
//! header can hold, and one to an address that can hold no path.

use serde_json::{Value, json};

use crate::support::{Start, Started, members, quiet, start, started, wait_for_start};

/// The removal of the person's picture: an operation of the method `DELETE`, which a further try
/// of would do what the first did, and which takes `If-Match`.
const REMOVE_AVATAR: &str = "DELETE /v1/users/me/avatar";

/// Sends the window's request of [`REMOVE_AVATAR`] whose `If-Match` holds a line feed, moving the
/// clock past no wait, and gives its end.
fn sent_unmade(started: &Started) -> Result<Value, Value> {
    let request = json!({ "operation": REMOVE_AVATAR, "if_match": "\"7\"\n" });
    let (ended, waits) = started.send_through_waits(request, 0);
    assert!(waits.is_empty());
    ended
}

#[test]
fn shell_024_a_try_that_the_shell_cant_make_ends_the_request_with_no_answer() {
    let started = started();

    let ended = sent_unmade(&started);

    assert_eq!(ended, Err(json!({ "kind": "no_answer" })));
    assert!(started.api.requests().is_empty());
}

#[test]
fn shell_026_a_try_that_the_shell_cant_make_is_one_line_request_unsent_at_error() {
    let started = started();

    sent_unmade(&started).expect_err("the request ends with no answer");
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
    let started = started();

    sent_unmade(&started).expect_err("the request ends with no answer");
    started.wait_for_line("request.unsent");

    let lines = started.log_lines();
    let tries = lines.iter().filter(|line| line["try"].is_string());
    assert_eq!(tries.count(), 1);
    assert_eq!(started.device.waits(), 0);
}

#[test]
fn shell_024_a_try_to_an_address_that_can_hold_no_path_ends_the_request_with_no_answer() {
    let started = start(Start {
        api_address: Some("data:,api"),
        ..quiet()
    });
    wait_for_start(&started);

    let (ended, waits) = started.send_through_waits(members(), 0);

    assert_eq!(ended, Err(json!({ "kind": "no_answer" })));
    assert!(waits.is_empty());
    assert!(started.api.requests().is_empty());
    let line = started.wait_for_line("request.unsent");
    assert_eq!(line["kind"], "Address");
}
