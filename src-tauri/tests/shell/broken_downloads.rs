//! A download whose connection broke, and how it goes on (SHELL-127, SHELL-128, SHELL-130).

use serde_json::{Value, json};
use test_support::{Reply, TRACE_ID};

use crate::support::{
    ANSWER_WAIT, DOWNLOAD, ETAG, FILE, FILE_WAIT, Started, bytes_at, chosen_place, download,
    download_as, download_aside, failure, joined, next_message, place, refused, rest, saved_names,
    started, started_with_a_place, stop, unanswered, whole,
};

/// The value of the header `name` of each request that the API got, in their order.
fn headers(started: &Started, name: &str) -> Vec<Option<String>> {
    let requests = started.api.requests();
    let value = |sent: &test_support::Received| sent.header(name).map(str::to_owned);
    requests.iter().map(value).collect()
}

#[test]
fn shell_026_the_lines_of_a_download_and_of_its_rest_name_the_status_of_each_answer() {
    let (started, number) = started_with_a_place(vec![whole(FILE).closed_in_body(), rest(6)]);
    download(&started, number).expect_err("the connection breaks");
    download(&started, number).expect("the file is saved");

    let lines = started.wait_for_lines("request.answered", 2);

    let named = |line: &Value| (line["operation"].clone(), line["status"].clone());
    let named: Vec<(Value, Value)> = lines.iter().map(named).collect();
    assert_eq!(
        named,
        [
            (json!(DOWNLOAD), json!("200")),
            (json!(DOWNLOAD), json!("206"))
        ]
    );
}

#[test]
fn shell_127_a_download_whose_connection_broke_goes_on_where_it_stopped() {
    let (started, number) = started_with_a_place(vec![whole(FILE).closed_in_body(), rest(6)]);
    let told = started.messages("transfer");

    assert_eq!(download(&started, number), failure("broke"));

    assert_eq!(saved_names(&started), Vec::<String>::new());
    let line = started.wait_for_line("download.broke");
    assert_eq!(
        (&line["level"], &line["operation"], &line["trace_id"]),
        (&json!("warn"), &json!(DOWNLOAD), &json!(TRACE_ID))
    );
    assert_eq!(line["kind"], "Body");
    download(&started, number).expect("the file is saved");
    assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
    assert_eq!(
        headers(&started, "range"),
        [None, Some("bytes=6-".to_owned())]
    );
    assert_eq!(headers(&started, "if-range"), [None, Some(ETAG.to_owned())]);
    let percents: Vec<Value> = (0..4)
        .map(|_| next_message(&told, "transfer")["percent"].clone())
        .collect();
    assert_eq!(percents, [0, 50, 50, 100]);
}

#[test]
fn shell_127_the_line_of_one_whose_answer_gave_no_trace_id_holds_none() {
    let answer = whole(FILE).closed_in_body().untraced();
    let (started, number) = started_with_a_place(vec![answer]);

    download(&started, number).expect_err("the connection breaks");

    let line = started.wait_for_line("download.broke");
    assert_eq!(line.get("trace_id"), None, "{line}");
}

#[test]
fn shell_127_one_that_breaks_again_goes_on_from_there() {
    let (started, number) = started_with_a_place(vec![
        whole(FILE).closed_in_body(),
        rest(6).closed_in_body(),
        rest(9),
    ]);
    download(&started, number).expect_err("the connection breaks");
    assert_eq!(download(&started, number), failure("broke"));

    download(&started, number).expect("the file is saved");

    let asked = headers(&started, "range");
    assert_eq!(
        asked,
        [
            None,
            Some("bytes=6-".to_owned()),
            Some("bytes=9-".to_owned())
        ]
    );
    assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
}

#[test]
fn shell_127_of_two_that_broke_each_goes_on_and_is_stopped_by_its_own_number() {
    let started = started();
    let broken = || whole(FILE).closed_in_body();
    started
        .api
        .replies(DOWNLOAD, vec![broken(), broken(), broken(), rest(6)]);
    let places: Vec<u64> = [(6, "first.pdf"), (7, "second.pdf"), (8, "third.pdf")]
        .into_iter()
        .map(|(transfer, name)| {
            let number = chosen_place(&started, place(&started, name));
            assert_eq!(download_as(&started, number, transfer), failure("broke"));
            number
        })
        .collect();

    stop(&started, 8);
    download_as(&started, places[1], 7).expect("the file is saved");
    download_as(&started, places[0], 6).expect("the file is saved");

    assert_eq!(saved_names(&started), ["first.pdf", "second.pdf"]);
    assert_eq!(download_as(&started, places[2], 8), failure("unwritable"));
    started
        .command("show_in_folder", json!({ "transfer": 7 }))
        .expect("the folder is shown");
    let shown = started.device.shown_in_folders();
    assert_eq!(shown, [place(&started, "second.pdf")]);
}

#[test]
fn shell_127_where_the_api_gives_the_whole_file_again_it_starts_again() {
    // The second is shorter than what came of the first.
    for again in [&b"another file"[..], b"new"] {
        let (started, number) =
            started_with_a_place(vec![whole(FILE).closed_in_body(), whole(again)]);
        download(&started, number).expect_err("the connection breaks");

        download(&started, number).expect("the file is saved");

        assert_eq!(bytes_at(&place(&started, "report.pdf")), again);
    }
}

#[test]
fn shell_127_one_that_started_again_goes_on_by_the_tag_of_the_file_that_it_started_with() {
    const NEWER: &str = "\"8d7c\"";
    let newer = |reply: Reply| reply.without("ETag").header("ETag", NEWER);
    let (started, number) = started_with_a_place(vec![
        whole(b"another file").closed_in_body(),
        newer(whole(FILE)).closed_in_body(),
        newer(rest(6)),
    ]);
    for _ in 0..2 {
        assert_eq!(download(&started, number), failure("broke"));
    }

    download(&started, number).expect("the file is saved");

    let tags = [None, Some(ETAG.to_owned()), Some(NEWER.to_owned())];
    assert_eq!(headers(&started, "if-range"), tags);
    assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
}

#[test]
fn shell_127_where_the_api_gave_no_tag_of_the_bytes_the_file_is_asked_for_whole() {
    for first in [
        whole(FILE).without("ETag"),
        whole(FILE).without("ETag").header("ETag", "W/\"7c6b\""),
    ] {
        let (started, number) = started_with_a_place(vec![first.closed_in_body(), whole(FILE)]);
        download(&started, number).expect_err("the connection breaks");

        download(&started, number).expect("the file is saved");

        assert_eq!(headers(&started, "range"), [None, None]);
        assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
    }
}

#[test]
fn shell_127_where_nothing_came_before_the_connection_broke_the_file_is_asked_for_whole() {
    // The stand-in closes the connection after the first half of the body, which is none of 1 byte.
    let (started, number) = started_with_a_place(vec![whole(b"x").closed_in_body(), whole(FILE)]);
    assert_eq!(download(&started, number), failure("broke"));

    download(&started, number).expect("the file is saved");

    assert_eq!(headers(&started, "range"), [None, None]);
    assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
}

#[test]
fn shell_127_one_of_which_nothing_came_can_go_on_after_an_ask_that_got_no_answer() {
    let (started, number) =
        started_with_a_place(vec![whole(b"x").closed_in_body(), Reply::silent()]);
    download(&started, number).expect_err("the connection breaks");
    unanswered(&started, number);
    started.api.reply(DOWNLOAD, whole(FILE));

    download(&started, number).expect("the file is saved");

    assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
}

#[test]
fn shell_127_a_download_of_its_number_at_another_place_begins_anew() {
    let (started, number) = started_with_a_place(vec![whole(FILE).closed_in_body(), whole(FILE)]);
    download(&started, number).expect_err("the connection breaks");
    let second = chosen_place(&started, place(&started, "second.pdf"));

    download(&started, second).expect("the file is saved");

    assert_eq!(headers(&started, "range"), [None, None]);
    assert_eq!(saved_names(&started), ["second.pdf"]);
}

#[test]
fn shell_127_an_answer_of_another_part_than_the_rest_is_one_that_the_copy_doesnt_document() {
    for range in [
        "bytes 5-11/12",
        "bytes 6-10/12",
        "bytes 6-5/6",
        "bytes 6-11/*",
        "bytes 6-+11/12",
        "6-11/12",
    ] {
        let answer = Reply::bytes(206, "application/pdf", FILE[6..].to_vec())
            .header("ETag", ETAG)
            .header("Content-Range", range);
        let (started, number) = started_with_a_place(vec![whole(FILE).closed_in_body(), answer]);
        download(&started, number).expect_err("the connection breaks");

        assert_eq!(
            download(&started, number),
            failure("undocumented"),
            "{range}"
        );

        assert_eq!(saved_names(&started), Vec::<String>::new());
    }
}

#[test]
fn shell_127_what_came_stays_where_the_next_ask_gets_no_answer_and_goes_where_it_is_refused() {
    let (started, number) = started_with_a_place(vec![whole(FILE).closed_in_body()]);
    download(&started, number).expect_err("the connection breaks");
    started.api.reply(DOWNLOAD, Reply::silent());
    unanswered(&started, number);

    started
        .api
        .reply(DOWNLOAD, refused(500, "request.internal_error"));
    download(&started, number).expect_err("the download is refused");

    assert_eq!(
        headers(&started, "range"),
        [
            None,
            Some("bytes=6-".to_owned()),
            Some("bytes=6-".to_owned()),
        ]
    );
    assert_eq!(download(&started, number), failure("unwritable"));
}

#[test]
fn shell_128_a_download_breaks_once_60_seconds_passed_in_which_nothing_of_the_file_came() {
    let (started, number) = started_with_a_place(vec![whole(FILE).stalled_in_body(), rest(6)]);
    let told = started.messages("transfer");
    let broken = download_aside(&started, number);
    while next_message(&told, "transfer")["percent"] != 50 {}

    started.device.wait_until_shell_waits_for(FILE_WAIT);
    assert!(!broken.is_finished());
    // The 30 seconds of a request's answer bound the head alone (SHELL-024).
    assert_eq!(started.device.waits_of(ANSWER_WAIT), 0);
    started.device.pass_the_wait_of(FILE_WAIT);

    assert_eq!(joined("the download ends", broken), failure("broke"));
    assert_eq!(started.wait_for_line("download.broke")["kind"], "Waited");
    download(&started, number).expect("the file is saved");
    assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
}

#[test]
fn shell_130_a_stop_drops_what_came_of_a_download_that_broke() {
    let (started, number) = started_with_a_place(vec![whole(FILE).closed_in_body(), rest(6)]);
    download(&started, number).expect_err("the connection breaks");

    stop(&started, 7);

    assert_eq!(download(&started, number), failure("unwritable"));
    assert_eq!(started.api.requests().len(), 1);
}
