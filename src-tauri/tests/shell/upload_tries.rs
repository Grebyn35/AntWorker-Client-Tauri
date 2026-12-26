//! What the tries of an upload send, and how it ends where one gets no answer (SHELL-112, SHELL-137), and
//! the key that its next upload takes (SHELL-115).

use std::fs::File;
use std::path::PathBuf;
use std::time::{Duration, SystemTime};

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    BYTES, FILE_WAIT, HELD_BACK, REFRESH, Started, UPLOAD, answer, chosen_file, expired, file,
    joined, keys, lines_so_far, next_try, overloaded, percents, refusal, refused, renewed,
    signed_in, started, started_taking, started_with_no_api, unreadable, upload, upload_aside,
    upload_request, upload_with_aside, uploaded, wait_for, write_at,
};

/// The body of each request that the API got, in their order.
fn bodies(started: &Started) -> Vec<Vec<u8>> {
    let requests = started.api.requests().into_iter();
    requests.map(|request| request.body).collect()
}

#[test]
fn shell_112_each_try_sends_the_whole_file() {
    let (started, number) = started_taking("report.pdf");
    let taken = Reply::json(201, &uploaded("report.pdf"));
    started.api.replies(UPLOAD, vec![overloaded(), taken]);

    let sent = upload_aside(&started, number);
    next_try(&started);

    let ended = joined("the upload ends", sent);
    assert_eq!(ended, answer(UPLOAD, 201, &uploaded("report.pdf")));
    assert_eq!(bodies(&started), [BYTES, BYTES]);
}

#[test]
fn shell_112_an_upload_whose_access_token_has_expired_goes_again_whole_with_the_renewed_one() {
    let (started, _) = started_taking("report.pdf");
    signed_in(&started, "A1", "R1");
    started.api.reply(REFRESH, renewed("A2", "R2"));
    let taken = Reply::json(201, &uploaded("report.pdf"));
    started.api.replies(UPLOAD, vec![expired(), taken]);
    let number = chosen_file(&started, file(&started, "report.pdf", BYTES));

    upload(&started, number).expect("the upload succeeds");

    let uploads: Vec<_> = started
        .api
        .requests()
        .into_iter()
        .filter(|sent| sent.path.ends_with("/files"))
        .collect();
    let carried: Vec<_> = uploads
        .iter()
        .map(|sent| (sent.header("authorization"), sent.body.as_slice()))
        .collect();
    assert_eq!(
        carried,
        [(Some("Bearer A1"), BYTES), (Some("Bearer A2"), BYTES)]
    );
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_112_a_file_that_goes_between_two_tries_ends_the_upload_as_unreadable() {
    let started = started();
    let path = file(&started, "report.pdf", BYTES);
    let number = chosen_file(&started, path.clone());
    started.api.reply(UPLOAD, overloaded());

    let sent = upload_aside(&started, number);
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &[FILE_WAIT]);
    std::fs::remove_file(path).expect("the file is removed");
    next_try(&started);

    assert_eq!(joined("the upload ends", sent), unreadable());
    assert_eq!(started.wait_for_line("request.unsent")["kind"], "NotFound");
    assert!(lines_so_far(&started, "file.unreadable").is_empty());
    assert_eq!(started.api.requests().len(), 1);
}

#[test]
fn shell_137_of_a_file_that_grew_since_the_upload_began_what_it_held_then_goes() {
    let (started, _) = started_taking("report.pdf");
    let path = file(&started, "growing.pdf", BYTES);
    let number = chosen_file(&started, path.clone());
    let taken = Reply::json(201, &uploaded("growing.pdf"));
    started.api.replies(UPLOAD, vec![overloaded(), taken]);
    let told = started.messages("transfer");

    let sent = upload_aside(&started, number);
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &[FILE_WAIT]);
    write_at(&path, b"twelve bytes, and more");
    next_try(&started);

    joined("the upload ends", sent).expect("the upload succeeds");
    assert_eq!(bodies(&started), [BYTES, BYTES]);
    assert_eq!(percents(&told, 4), [0, 100, 0, 100]);
}

#[test]
fn shell_137_a_file_that_got_shorter_since_the_upload_began_ends_it_with_no_answer() {
    let started = started();
    // What of a try reaches the API that ends before its file does, the system decides.
    started.api.replies(
        UPLOAD,
        vec![overloaded(), Reply::silent().before_the_body()],
    );
    let path = file(&started, "shrinking.pdf", BYTES);
    let number = chosen_file(&started, path.clone());
    let sent = upload_aside(&started, number);
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &[FILE_WAIT]);

    write_at(&path, b"twelve");
    next_try(&started);
    next_try(&started);
    started.device.wait_until_shell_waits_for(HELD_BACK);
    started.device.pass_the_wait_of(HELD_BACK);

    let ended = joined("the upload ends", sent);
    assert_eq!(ended, Err(json!({ "kind": "no_answer" })));
}

#[test]
fn shell_112_an_answer_to_the_head_of_a_try_whose_file_was_still_going_is_read() {
    let started = started();
    let turned_away = refused(413, "request.payload_too_large").before_the_body();
    started.api.reply(UPLOAD, turned_away);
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
}

#[test]
fn shell_112_each_try_after_one_that_broke_holds_the_file_back_for_2_seconds_after_its_head() {
    let (started, number) = started_taking("report.pdf");
    let taken = Reply::json(201, &uploaded("report.pdf"));
    started
        .api
        .replies(UPLOAD, vec![Reply::closed(), overloaded(), taken]);
    let sent = upload_aside(&started, number);

    for came in [1, 2] {
        next_try(&started);
        started.device.wait_until_shell_waits_for(HELD_BACK);
        assert_eq!(started.api.requests().len(), came);
        started.device.pass_the_wait_of(HELD_BACK);
    }

    joined("the upload ends", sent).expect("the upload succeeds");
    assert_eq!(bodies(&started), [BYTES; 3]);
}

#[test]
fn shell_112_a_try_after_one_that_made_no_connection_holds_nothing_back() {
    let started = started_with_no_api();
    let number = chosen_file(&started, file(&started, "report.pdf", BYTES));
    let sent = upload_aside(&started, number);

    next_try(&started);
    next_try(&started);

    // Of the waits that the shell began, none is the one of a file that is held back.
    assert_eq!(
        joined("the upload ends", sent),
        Err(json!({ "kind": "no_answer" }))
    );
    assert_eq!(started.device.waits_begun(HELD_BACK), 0);
}

/// Writes `bytes` into the file `name` in the directory `folder` of the test's own, as last changed
/// `after` seconds after the start of 1970, and gives its path.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn changed_at(started: &Started, name: &str, bytes: &[u8], after: u64) -> PathBuf {
    let path = file(started, name, bytes);
    let written = File::options().write(true).open(&path);
    let at = SystemTime::UNIX_EPOCH + Duration::from_secs(after);
    written
        .and_then(|file| file.set_modified(at))
        .expect("the time of the file's change is set");
    path
}

/// Sends the file at `path` with `request`, whose tries the API answers with a refusal for its time, and
/// gives the key of each try.
fn keys_sent(started: &Started, request: &Value, path: PathBuf) -> Vec<Option<String>> {
    let number = chosen_file(started, path);
    let before = started.api.requests().len();
    let sent = upload_with_aside(started, request, number);
    next_try(started);
    next_try(started);
    joined("the upload ends", sent).expect_err("the upload is refused");
    keys(started).split_off(before)
}

#[test]
fn shell_115_the_key_of_an_upload_that_got_no_answer_is_the_same_files_and_no_other_files() {
    let started = started();
    started.api.reply(UPLOAD, refused(503, "request.timed_out"));
    let sends = |path: PathBuf| keys_sent(&started, &upload_request(), path);
    let one = || changed_at(&started, "report.pdf", BYTES, 1_000);

    let first = sends(one());
    assert!(first.windows(2).all(|two| two[0] == two[1]));
    assert_eq!(sends(one()), first);
    // Each differs from the file of the kept key in one of the three alone.
    let others: [(&str, &[u8], u64); 3] = [
        ("other.pdf", BYTES, 1_000),
        ("report.pdf", b"fourteen bytes", 1_000),
        ("report.pdf", BYTES, 2_000),
    ];
    for (name, bytes, after) in others {
        let kept = sends(one());
        let other = sends(changed_at(&started, name, bytes, after));
        assert_ne!(
            other[0],
            kept[0],
            "{name} of {} bytes, {after}",
            bytes.len()
        );
    }
}

#[test]
fn shell_115_the_same_file_goes_with_another_request_under_a_key_of_its_own() {
    let started = started();
    started.api.reply(UPLOAD, refused(503, "request.timed_out"));
    let one = || changed_at(&started, "report.pdf", BYTES, 1_000);
    let public = keys_sent(&started, &upload_request(), one());

    let mut request = upload_request();
    request["query"]["visibility"] = json!("private");
    let private = keys_sent(&started, &request, one());

    assert_ne!(private[0], public[0]);
}
