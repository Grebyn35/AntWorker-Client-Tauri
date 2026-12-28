//! The upload of a file that the person chose (SHELL-112 to SHELL-116). What each of its tries sends is
//! in `upload_tries.rs`.

use serde_json::{Value, json};
use test_support::{Received, Reply};

use crate::support::telemetry::{attributes, sending, sent_after_a_read, spans, text};
use crate::support::{
    ANSWER_WAIT, BYTES, FILE_WAIT, UPLOAD, answer, chosen_file, file, joined, lines_so_far,
    next_message, next_try, overloaded, percents, refusal, refused, started, started_taking,
    started_with_a_file, stop, unreadable, upload, upload_aside, upload_request, uploaded,
    wait_for,
};

#[test]
fn shell_112_the_upload_sends_the_bytes_of_the_file_with_its_name_and_gives_the_window_the_answer()
{
    let (started, number) = started_taking("report.pdf");

    let ended = upload(&started, number);

    assert_eq!(ended, answer(UPLOAD, 201, &uploaded("report.pdf")));
    let sent = started.api.requests().remove(0);
    assert_eq!(sent.body, BYTES);
    assert_eq!(sent.query, [("visibility".to_owned(), "public".to_owned())]);
    assert_eq!(
        sent.header("content-type"),
        Some("application/octet-stream")
    );
    assert_eq!(sent.header("content-length"), Some("12"));
    assert_eq!(
        sent.header("content-disposition"),
        Some("attachment; filename*=UTF-8''report.pdf")
    );
}

/// What the app sends the API for the upload of a picture whose request holds `more` beside its
/// operation, which the API refuses.
fn picture_sent(more: &Value) -> Received {
    const AVATAR: &str = "PUT /v1/users/me/avatar";
    let (started, number) = started_with_a_file("ada.png", BYTES);
    started
        .api
        .reply(AVATAR, refused(413, "request.payload_too_large"));
    let mut request = json!({ "operation": AVATAR });
    if let (Some(request), Some(more)) = (request.as_object_mut(), more.as_object()) {
        request.extend(more.clone());
    }
    let input = json!({ "request": request, "file": number, "transfer": 7 });

    let ended = started.command("upload", input);

    assert_eq!(ended, refusal(413, "request.payload_too_large", &json!({})));
    started.api.requests().remove(0)
}

#[test]
fn shell_112_the_name_of_the_file_goes_only_where_the_operation_takes_it() {
    let sent = picture_sent(&json!({}));

    assert_eq!(
        (sent.path.as_str(), sent.body.as_slice()),
        ("/v1/users/me/avatar", BYTES)
    );
    assert_eq!(sent.header("content-disposition"), None);
    assert_eq!(sent.header("if-match"), None);
}

#[test]
fn shell_112_the_upload_carries_the_if_match_that_its_request_gives() {
    let sent = picture_sent(&json!({ "if_match": "\"7\"" }));

    assert_eq!(sent.header("if-match"), Some("\"7\""));
}

#[test]
fn shell_112_the_name_of_the_file_is_encoded_as_rfc_8187_says() {
    for (name, written) in [
        (
            "Q3 rapport – räksmörgås.pdf",
            "Q3%20rapport%20%E2%80%93%20r%C3%A4ksm%C3%B6rg%C3%A5s.pdf",
        ),
        ("a'b(c)%20;d=e,f.txt", "a%27b%28c%29%2520%3Bd%3De%2Cf.txt"),
        ("!#$&+-.^_`~.md", "!#$&+-.^_`~.md"),
    ] {
        let (started, number) = started_taking(name);

        upload(&started, number).expect("the upload succeeds");

        let sent = started.api.requests().remove(0);
        assert_eq!(
            sent.header("content-disposition"),
            Some(format!("attachment; filename*=UTF-8''{written}").as_str())
        );
    }
}

#[test]
fn shell_112_a_file_that_is_larger_than_what_the_shell_reads_at_once_goes_whole() {
    let started = started();
    let bytes: Vec<u8> = (0..1_000_003_u32).map(|n| n.to_le_bytes()[0]).collect();
    let number = chosen_file(&started, file(&started, "large.csv", &bytes));
    started
        .api
        .reply(UPLOAD, Reply::json(201, &uploaded("large.csv")));

    upload(&started, number).expect("the upload succeeds");

    assert!(started.api.requests().remove(0).body == bytes);
}

#[test]
fn shell_112_a_refusal_ends_the_upload_as_it_ends_any_request() {
    let (started, number) = started_with_a_file("setup.exe", BYTES);
    started
        .api
        .reply(UPLOAD, refused(422, "files.unsupported_type"));

    let ended = upload(&started, number);

    assert_eq!(ended, refusal(422, "files.unsupported_type", &json!({})));
}

#[test]
fn shell_112_one_upload_takes_the_file_that_was_chosen_last_and_no_other_is_sent() {
    let (started, first) = started_taking("report.pdf");
    let second = chosen_file(&started, file(&started, "notes.txt", b"notes"));

    assert_eq!(upload(&started, first), unreadable());
    assert_eq!(upload(&started, second + 1), unreadable());
    upload(&started, second).expect("the upload succeeds");
    assert_eq!(upload(&started, second), unreadable());

    let bodies: Vec<Vec<u8>> = started
        .api
        .requests()
        .into_iter()
        .map(|request| request.body)
        .collect();
    assert_eq!(bodies, [b"notes"]);
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_112_a_file_that_has_gone_since_it_was_chosen_ends_the_upload_as_unreadable() {
    let started = started();
    let path = file(&started, "report.pdf", BYTES);
    let number = chosen_file(&started, path.clone());
    std::fs::remove_file(path).expect("the file is removed");

    assert_eq!(upload(&started, number), unreadable());

    let line = started.wait_for_line("file.unreadable");
    assert_eq!(
        (&line["level"], &line["kind"]),
        (&json!("error"), &json!("NotFound"))
    );
    assert!(started.api.requests().is_empty());
}

#[test]
fn shell_112_the_shell_sends_nothing_of_an_upload_that_names_none_or_gives_what_the_copy_doesnt() {
    let (started, number) = started_taking("report.pdf");
    let mut requests = vec![
        json!([]),
        json!({}),
        json!({ "operation": "POST /v1/workspaces" }),
    ];
    for (at, value) in [
        ("/query/visibility", json!("secret")),
        ("/path/workspace_id", json!("no UUID")),
    ] {
        let mut request = upload_request();
        *request.pointer_mut(at).expect("the request holds it") = value;
        requests.push(request);
    }
    let mut named = upload_request();
    named["body"] = json!("bytes");
    requests.push(named);

    for request in requests {
        let input = json!({ "request": request, "file": number, "transfer": 7 });
        // Tauri refuses a command whose input its type doesn't read with a text of its own (ARCH-15).
        let ended = started.command("upload", input);
        assert!(ended.is_err_and(|failure| failure.is_string()), "{request}");
    }

    assert!(started.api.requests().is_empty());
}

#[test]
fn shell_113_the_window_is_told_each_percent_that_went_from_0_to_100() {
    let started = started();
    let number = chosen_file(
        &started,
        file(&started, "large.csv", &vec![b'a'; 1_000_000]),
    );
    started
        .api
        .reply(UPLOAD, Reply::json(201, &uploaded("large.csv")));
    let told = started.messages("transfer");

    upload(&started, number).expect("the upload succeeds");

    let mut percents = vec![next_message(&told, "transfer")];
    while percents.last().map(|last| &last["percent"]) != Some(&json!(100)) {
        percents.push(next_message(&told, "transfer"));
    }
    assert!(percents.iter().all(|message| message["transfer"] == 7));
    let percents: Vec<u64> = percents
        .iter()
        .map(|message| message["percent"].as_u64().expect("a percent"))
        .collect();
    // 65,536 of 1,000,000 bytes are 6 percent of them, rounded down, and twice as many 13.
    assert_eq!(percents[..3], [0, 6, 13]);
    assert!(
        percents.is_sorted_by(|one, next| one < next),
        "{percents:?}"
    );
    assert!(told.try_recv().is_err());
}

#[test]
fn shell_113_a_try_after_the_first_is_told_from_0_and_a_file_of_no_bytes_as_100() {
    let (started, number) = started_taking("report.pdf");
    started.api.replies(
        UPLOAD,
        vec![overloaded(), Reply::json(201, &uploaded("report.pdf"))],
    );
    let told = started.messages("transfer");
    let sent = upload_aside(&started, number);
    next_try(&started);
    joined("the upload ends", sent).expect("the upload succeeds");
    assert_eq!(percents(&told, 4), [0, 100, 0, 100]);

    let empty = chosen_file(&started, file(&started, "empty.txt", b""));
    upload(&started, empty).expect("the upload succeeds");

    assert_eq!(next_message(&told, "transfer")["percent"], 100);
}

#[test]
fn shell_114_an_upload_ends_once_60_seconds_passed_in_which_nothing_of_the_file_went_and_no_sooner()
{
    let (started, number) = started_with_a_file("report.pdf", BYTES);
    started.api.reply(UPLOAD, Reply::silent());
    let told = started.messages("transfer");
    let sent = upload_aside(&started, number);
    assert_eq!(started.api.wait_for_requests(1).len(), 1);
    while next_message(&told, "transfer")["percent"] != 100 {}

    // The first look finds that the file went since the upload began.
    started.device.pass_the_next_wait_of(FILE_WAIT);
    started.device.wait_until_shell_waits_for(FILE_WAIT);
    assert!(!sent.is_finished());
    assert_eq!(started.device.waits_of(ANSWER_WAIT), 0);
    started.device.pass_the_wait_of(FILE_WAIT);

    assert_eq!(
        joined("the upload ends", sent),
        Err(json!({ "kind": "no_answer" }))
    );
    assert_eq!(started.api.requests().len(), 1);
}

#[test]
fn shell_116_a_transfer_that_the_window_stops_ends_as_stopped_with_its_connection_and_no_line() {
    let (started, number) = started_with_a_file("report.pdf", BYTES);
    started.api.reply(UPLOAD, Reply::silent());
    let sent = upload_aside(&started, number);
    assert_eq!(started.api.wait_for_requests(1).len(), 1);

    stop(&started, 7);

    assert_eq!(
        joined("the upload ends", sent),
        Err(json!({ "kind": "stopped" }))
    );
    wait_for("the shell waits for the file no more", || {
        (started.device.waits_of(FILE_WAIT) == 0).then_some(())
    });
    assert!(lines_so_far(&started, "request.unanswered").is_empty());
}

#[test]
fn shell_116_a_stop_of_a_number_that_is_not_under_way_ends_no_other_upload() {
    let (started, number) = started_taking("report.pdf");
    let taken = Reply::json(201, &uploaded("report.pdf"));
    started.api.reply(UPLOAD, taken.held());
    let sent = upload_aside(&started, number);
    assert_eq!(started.api.wait_for_requests(1).len(), 1);

    stop(&started, 8);
    started.api.release();

    joined("the upload ends", sent).expect("the upload succeeds");
}

#[test]
fn shell_052_an_upload_that_ends_since_nothing_of_its_file_went_is_a_timeout() {
    let started = sending();
    let number = chosen_file(&started, file(&started, "report.pdf", BYTES));
    started.api.reply(UPLOAD, Reply::silent());
    let told = started.messages("transfer");
    let sent = upload_aside(&started, number);
    while next_message(&told, "transfer")["percent"] != 100 {}

    // The first look finds that the file went, and the second that nothing did since. The wait to send
    // the telemetry, which began before, is as long.
    for _ in 0..2 {
        wait_for("the shell waits for the file", || {
            (started.device.waits_of(FILE_WAIT) == 2).then_some(())
        });
        started.device.pass_the_last_wait_of(FILE_WAIT);
    }

    joined("the upload ends", sent).expect_err("no answer came");
    let spans = spans(&sent_after_a_read(&started)[0]);
    let span = spans.iter().find(|span| span["name"] == UPLOAD);
    let attributes = attributes(span.expect("the try is a span"));
    assert_eq!(attributes["error.type"], text("timeout"));
}

#[test]
fn shell_047_a_try_that_a_stop_ends_is_no_span() {
    let started = sending();
    let number = chosen_file(&started, file(&started, "report.pdf", BYTES));
    started.api.reply(UPLOAD, Reply::silent());
    let before = started.api.requests().len();
    let sent = upload_aside(&started, number);
    assert_eq!(started.api.wait_for_requests(before + 1).len(), before + 1);

    stop(&started, 7);

    joined("the upload ends", sent).expect_err("the upload is stopped");
    let of_uploads = |span: &Value| span["name"] == UPLOAD;
    let batch = &sent_after_a_read(&started)[0];
    assert!(!spans(batch).iter().any(of_uploads));
}
