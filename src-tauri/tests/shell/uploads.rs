//! The upload of a file that the person chose (SHELL-112 to SHELL-116).

use std::io::{BufRead, BufReader, Read, Write};
use std::net::{Ipv4Addr, TcpListener};
use std::sync::mpsc::Receiver;
use std::thread;

use serde_json::{Value, json};
use test_support::{Reply, problem_body};

use crate::support::{
    ANSWER_WAIT, FILE_WAIT, HELD_BACK, Start, Started, UPLOAD, answer, chosen_file, file, joined,
    keys, next_message, overloaded, quiet, refusal, refused, start, started, started_with_a_file,
    upload, upload_aside, upload_request, uploaded, wait_for, write_at,
};

/// The bytes of a file.
const BYTES: &[u8] = b"twelve bytes";

/// The failure of an upload whose file the shell can't read.
fn unreadable() -> Result<Value, Value> {
    Err(json!({ "kind": "unreadable" }))
}

/// An app that has started, whose uploads the API answers with a file, and in which the person chose
/// a file named `name`, with the file's number.
fn started_taking(name: &str) -> (Started, u64) {
    let (started, number) = started_with_a_file(name, BYTES);
    started.api.reply(UPLOAD, Reply::json(201, &uploaded(name)));
    (started, number)
}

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
fn shell_112_each_try_sends_the_whole_file() {
    let (started, number) = started_taking("report.pdf");
    started.api.replies(
        UPLOAD,
        vec![overloaded(), Reply::json(201, &uploaded("report.pdf"))],
    );

    let sent = upload_aside(&started, number);
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &[FILE_WAIT]);
    started.device.pass_the_last_wait_but(&[FILE_WAIT]);

    assert_eq!(
        joined("the upload ends", sent),
        answer(UPLOAD, 201, &uploaded("report.pdf"))
    );
    let bodies: Vec<Vec<u8>> = started
        .api
        .requests()
        .into_iter()
        .map(|request| request.body)
        .collect();
    assert_eq!(bodies, [BYTES, BYTES]);
}

#[test]
fn shell_137_of_a_file_that_grew_since_the_upload_began_what_it_held_then_goes() {
    let (started, _) = started_taking("report.pdf");
    let path = file(&started, "growing.pdf", BYTES);
    let number = chosen_file(&started, path.clone());
    started.api.replies(
        UPLOAD,
        vec![overloaded(), Reply::json(201, &uploaded("growing.pdf"))],
    );
    let told = started.messages("transfer");

    let sent = upload_aside(&started, number);
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &[FILE_WAIT]);
    write_at(&path, b"twelve bytes, and more");
    started.device.pass_the_last_wait_but(&[FILE_WAIT]);

    joined("the upload ends", sent).expect("the upload succeeds");
    let requests = started.api.requests();
    let bodies: Vec<&[u8]> = requests.iter().map(|sent| sent.body.as_slice()).collect();
    assert_eq!(bodies, [BYTES, BYTES]);
    assert_eq!(percents(&told, 4), [0, 100, 0, 100]);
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

    assert_eq!(started.wait_for_line("file.unreadable")["kind"], "NotFound");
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

/// Reads the head of a request from the next connection of `listener`, answers it with the refusal of
/// `status` and `code`, and closes the connection, as an API that turns a file away by its length may,
/// which reads nothing of the file.
fn turn_a_file_away(listener: &TcpListener, status: u16, code: &str) {
    let (mut stream, _) = listener.accept().expect("the shell connects");
    let mut head = BufReader::new(stream.try_clone().expect("the stream is held twice"));
    let mut line = String::new();
    while line != "\r\n" {
        line.clear();
        head.read_line(&mut line).expect("the head is read");
    }
    let body = problem_body(status, code).to_string();
    let head = format!(
        "HTTP/1.1 {status} Reply\r\nContent-Type: application/problem+json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        body.len()
    );
    // The connection of a try that broke takes no more.
    drop(stream.write_all((head + &body).as_bytes()));
}

/// An app whose API is `answers`, on a thread of its own, which takes the app's connections.
fn started_on(
    answers: impl FnOnce(&TcpListener) + Send + 'static,
) -> (Started, thread::JoinHandle<()>) {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).expect("a loopback port is free");
    let port = listener.local_addr().expect("it listens").port();
    let address: &'static str = Box::leak(format!("http://127.0.0.1:{port}").into_boxed_str());
    let answers = thread::spawn(move || answers(&listener));
    let started = start(Start {
        api_address: Some(address),
        ..quiet()
    });
    (started, answers)
}

#[test]
fn shell_137_a_file_that_got_shorter_since_the_upload_began_ends_it_with_no_answer() {
    let (started, answers) = started_on(|listener| {
        turn_a_file_away(listener, 503, "request.overloaded");
        for _ in 0..2 {
            let (mut stream, _) = listener.accept().expect("the shell connects");
            // What of a try reaches the API that ends before its file does, the system decides.
            drop(stream.read_to_end(&mut Vec::new()));
        }
    });
    let path = file(&started, "shrinking.pdf", BYTES);
    let number = chosen_file(&started, path.clone());
    let sent = upload_aside(&started, number);
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &[FILE_WAIT]);
    write_at(&path, b"twelve");
    started.device.pass_the_last_wait_but(&[FILE_WAIT]);
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &[FILE_WAIT]);
    started.device.pass_the_last_wait_but(&[FILE_WAIT]);
    started.device.wait_until_shell_waits_for(HELD_BACK);
    started.device.pass_the_wait_of(HELD_BACK);

    assert_eq!(
        joined("the upload ends", sent),
        Err(json!({ "kind": "no_answer" }))
    );
    joined("each try is read", answers);
}

#[test]
fn shell_112_an_answer_to_the_head_of_a_try_whose_file_was_still_going_is_read() {
    let (started, answers) = started_on(|listener| {
        (0..2).for_each(|_| turn_a_file_away(listener, 413, "request.payload_too_large"));
    });
    let bytes = vec![b'a'; 32 * 1024 * 1024];
    let number = chosen_file(&started, file(&started, "film.csv", &bytes));

    let sent = upload_aside(&started, number);
    // The first try breaks before its answer is read, where the system says so first: the next holds
    // the file back.
    wait_for("the upload ends, or waits for its next try", || {
        let waits = started.device.wait_lengths_but(&[FILE_WAIT]);
        if !waits.is_empty() && !waits.contains(&HELD_BACK) {
            started.device.pass_the_last_wait_but(&[FILE_WAIT]);
        }
        (sent.is_finished() || waits.contains(&HELD_BACK)).then_some(())
    });

    assert_eq!(
        joined("the upload ends", sent),
        refusal(413, "request.payload_too_large", &json!({}))
    );
    drop(answers);
}

#[test]
fn shell_112_a_try_after_one_that_broke_holds_the_file_back_for_2_seconds_after_its_head() {
    let (started, number) = started_taking("report.pdf");
    started.api.replies(
        UPLOAD,
        vec![Reply::closed(), Reply::json(201, &uploaded("report.pdf"))],
    );
    let sent = upload_aside(&started, number);
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &[FILE_WAIT]);
    started.device.pass_the_last_wait_but(&[FILE_WAIT]);

    started.device.wait_until_shell_waits_for(HELD_BACK);
    assert_eq!(started.api.requests().len(), 1);
    started.device.pass_the_wait_of(HELD_BACK);

    joined("the upload ends", sent).expect("the upload succeeds");
    assert_eq!(started.api.requests()[1].body, BYTES);
}

/// The next `count` percents that the messages `told` hold.
fn percents(told: &Receiver<Value>, count: usize) -> Vec<Value> {
    (0..count)
        .map(|_| next_message(told, "transfer")["percent"].clone())
        .collect()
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
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &[FILE_WAIT]);
    started.device.pass_the_last_wait_but(&[FILE_WAIT]);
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
fn shell_115_the_key_of_an_upload_that_got_no_answer_is_the_same_files_and_no_other_files() {
    let started = started();
    started
        .api
        .replies(UPLOAD, vec![refused(503, "request.timed_out"); 12]);
    let path = file(&started, "report.pdf", BYTES);
    let sends = |path| {
        let number = chosen_file(&started, path);
        let before = started.api.requests().len();
        let sent = upload_aside(&started, number);
        for _ in 0..2 {
            started
                .device
                .wait_until_shell_is_in_waits_but(1, &[FILE_WAIT]);
            started.device.pass_the_last_wait_but(&[FILE_WAIT]);
        }
        joined("the upload ends", sent).expect_err("the upload is refused");
        keys(&started).split_off(before)
    };

    let first = sends(path.clone());
    let again = sends(path.clone());
    let other = sends(file(&started, "other.pdf", BYTES));
    let changed = sends(file(&started, "report.pdf", b"thirteen bytes"));

    assert_eq!(first, again);
    assert!(first.windows(2).all(|two| two[0] == two[1]));
    assert_ne!(other[0], first[0]);
    assert!(![&first[0], &other[0]].contains(&&changed[0]));
}

#[test]
fn shell_116_a_transfer_that_the_window_stops_ends_as_stopped_with_its_connection() {
    let (started, number) = started_with_a_file("report.pdf", BYTES);
    started.api.reply(UPLOAD, Reply::silent());
    let sent = upload_aside(&started, number);
    assert_eq!(started.api.wait_for_requests(1).len(), 1);

    // Another transfer, which isn't under way, ends nothing.
    started
        .command("stop_transfer", json!({ "transfer": 8 }))
        .expect("the shell takes the stop");
    assert!(!sent.is_finished());
    started
        .command("stop_transfer", json!({ "transfer": 7 }))
        .expect("the shell takes the stop");

    assert_eq!(
        joined("the upload ends", sent),
        Err(json!({ "kind": "stopped" }))
    );
    wait_for("the shell waits for the file no more", || {
        (started.device.waits_of(FILE_WAIT) == 0).then_some(())
    });
}
