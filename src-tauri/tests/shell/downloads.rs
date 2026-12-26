//! The download of a file into the place that the person chose (SHELL-124 to SHELL-131).

use std::path::PathBuf;

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    ANSWER_WAIT, DOWNLOAD, ETAG, FILE, FILE_ID, FILE_WAIT, Panel, Started, WORKSPACE, bytes_at,
    chosen_place, download, download_aside, download_of, joined, lines_so_far, next_message,
    overloaded, place, refusal, refused, rest, saved_names, started, started_with_a_place,
    wait_for, whole, write_at,
};

/// The failure of a download of the kind `kind`.
fn failure(kind: &str) -> Result<Value, Value> {
    Err(json!({ "kind": kind }))
}

/// The value of the header `name` of each request that the API got, in their order.
fn headers(started: &Started, name: &str) -> Vec<Option<String>> {
    let requests = started.api.requests();
    let value = |sent: &test_support::Received| sent.header(name).map(str::to_owned);
    requests.iter().map(value).collect()
}

/// Sends the download of the file into the place numbered `place`, which the API, whose next reply is
/// [`Reply::silent`], never answers, and has the time of its answer pass.
fn unanswered(started: &Started, place: u64) {
    let sent = started.api.requests().len() + 1;
    let asked = download_aside(started, place);
    assert_eq!(started.api.wait_for_requests(sent).len(), sent);
    started.device.pass_the_wait_of(ANSWER_WAIT);
    assert_eq!(joined("the download ends", asked), failure("no_answer"));
}

#[test]
fn shell_124_the_panel_opens_with_the_files_name_in_the_folder_for_downloads_and_then_in_the_one_chosen_last()
 {
    let started = started();
    let chosen = place(&started, "Q3.pdf");
    started.device.will_choose(chosen.clone());
    let open = || started.command("choose_place", json!({ "name": "Q3 report.pdf" }));

    let answers = [open(), open(), open()];

    let place = json!({ "place": 1, "name": "Q3.pdf", "folder": "Reports" });
    assert_eq!(answers, [Ok(place), Ok(Value::Null), Ok(Value::Null)]);
    let panel = |folder: PathBuf| Panel {
        name: "Q3 report.pdf".to_owned(),
        folder: Some(folder),
    };
    let reports = started.device.of_the_test("Reports");
    assert_eq!(
        started.device.panels(),
        [
            panel(started.device.of_the_test("Downloads")),
            panel(reports.clone()),
            panel(reports),
        ]
    );
}

#[test]
fn shell_124_the_name_that_is_filled_in_names_no_folder_and_no_device() {
    let started = started();
    for name in [
        "../../.profile",
        r"C:\a\b.pdf",
        "a:b*c?d\"e<f>g|h.txt",
        "line\nfeed\u{7f}.txt",
        "..",
        "",
        " .",
        ".hidden",
    ] {
        started
            .command("choose_place", json!({ "name": name }))
            .expect("the panel opens");
    }

    let names: Vec<String> = started
        .device
        .panels()
        .into_iter()
        .map(|panel| panel.name)
        .collect();
    assert_eq!(
        names,
        [
            ".._.._.profile",
            "C__a_b.pdf",
            "a_b_c_d_e_f_g_h.txt",
            "line_feed_.txt",
            "_..",
            "_",
            "_ .",
            ".hidden",
        ]
    );
}

#[test]
fn shell_125_the_file_is_saved_at_the_place_in_the_place_of_the_one_that_stands_there() {
    let started = started();
    started.api.reply(DOWNLOAD, whole(FILE));
    let path = place(&started, "report.pdf");
    write_at(&path, b"what stood there before");
    let number = chosen_place(&started, path.clone());

    assert_eq!(download(&started, number), Ok(Value::Null));

    assert_eq!(bytes_at(&path), FILE);
    assert_eq!(saved_names(&started), ["report.pdf"]);
    let sent = started.api.requests().remove(0);
    let asked = format!("/v1/workspaces/{WORKSPACE}/files/{FILE_ID}/content");
    assert_eq!((sent.path, sent.query), (asked, Vec::new()));
}

#[test]
fn shell_125_a_file_of_many_pieces_and_one_of_no_bytes_are_saved_whole() {
    let started = started();
    let many: Vec<u8> = (0..1_000_003_u32).map(|n| n.to_le_bytes()[0]).collect();
    started
        .api
        .replies(DOWNLOAD, vec![whole(&many), whole(b"")]);

    for (name, bytes) in [("many.pdf", many.as_slice()), ("none.pdf", b"")] {
        let path = place(&started, name);
        let number = chosen_place(&started, path.clone());

        assert_eq!(download_of(&started, number, bytes.len()), Ok(Value::Null));

        assert!(bytes_at(&path) == bytes);
    }
}

#[cfg(unix)]
#[test]
fn shell_125_whom_the_saved_file_lets_is_what_the_persons_setting_for_a_new_file_says() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    let new = crate::support::file(&started, "new.txt", b"new");

    download(&started, number).expect("the file is saved");

    let saved = place(&started, "report.pdf");
    assert_eq!(crate::support::mode(&saved), crate::support::mode(&new));
}

#[test]
fn shell_125_a_refusal_ends_the_download_and_leaves_what_stands_at_the_place() {
    let started = started();
    started.api.reply(DOWNLOAD, refused(404, "files.not_found"));
    let path = place(&started, "report.pdf");
    write_at(&path, b"what stood there before");
    let number = chosen_place(&started, path.clone());

    let ended = download(&started, number);

    assert_eq!(ended, refusal(404, "files.not_found", &json!({})));
    assert_eq!(bytes_at(&path), b"what stood there before");
    assert_eq!(saved_names(&started), ["report.pdf"]);
}

#[test]
fn shell_125_an_answer_that_the_copy_doesnt_document_saves_nothing() {
    for answer in [
        // TEST-04's exception: answers that the copy doesn't document.
        Reply::undocumented(200, "text/html", FILE.to_vec()),
        Reply::undocumented(200, "application/pdf", FILE.to_vec()).header("ETag", "no tag"),
        Reply::undocumented(206, "application/pdf", FILE.to_vec()),
        rest(5),
    ] {
        let (started, number) = started_with_a_place(vec![answer]);

        assert_eq!(download(&started, number), failure("undocumented"));

        assert_eq!(saved_names(&started), Vec::<String>::new());
    }
}

#[test]
fn shell_125_one_download_takes_the_place_that_was_chosen_last_and_no_other() {
    let (started, first) = started_with_a_place(vec![whole(FILE)]);
    let second = chosen_place(&started, place(&started, "second.pdf"));

    assert_eq!(download(&started, first), failure("unwritable"));
    assert_eq!(download(&started, second + 1), failure("unwritable"));
    download(&started, second).expect("the file is saved");
    assert_eq!(download(&started, second), failure("unwritable"));

    assert_eq!(saved_names(&started), ["second.pdf"]);
    assert_eq!(started.api.requests().len(), 1);
}

#[test]
fn shell_125_a_download_that_got_no_answer_took_its_place_too() {
    let (started, number) = started_with_a_place(vec![Reply::silent()]);
    unanswered(&started, number);

    assert_eq!(download(&started, number), failure("unwritable"));

    assert_eq!(started.api.requests().len(), 1);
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
fn shell_126_the_window_is_told_each_percent_that_came_from_0_to_100() {
    let (started, number) = started_with_a_place(vec![whole(&vec![b'a'; 1_000_000])]);
    let told = started.messages("transfer");

    download_of(&started, number, 1_000_000).expect("the file is saved");

    let mut percents = Vec::new();
    while percents.last() != Some(&100) {
        let message = next_message(&told, "transfer");
        assert_eq!(message["transfer"], 7);
        percents.push(message["percent"].as_u64().expect("a percent"));
    }
    assert_eq!(percents[0], 0);
    assert!(
        percents.is_sorted_by(|one, next| one < next),
        "{percents:?}"
    );
    assert!(told.try_recv().is_err());
}

#[test]
fn shell_127_a_download_whose_connection_broke_goes_on_where_it_stopped() {
    let (started, number) = started_with_a_place(vec![whole(FILE).closed_in_body(), rest(6)]);
    let told = started.messages("transfer");

    assert_eq!(download(&started, number), failure("broke"));

    assert_eq!(saved_names(&started), Vec::<String>::new());
    assert_eq!(started.wait_for_line("download.broke")["level"], "warn");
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
fn shell_127_where_the_api_gives_the_whole_file_again_it_starts_again() {
    let (started, number) =
        started_with_a_place(vec![whole(FILE).closed_in_body(), whole(b"another file")]);
    download(&started, number).expect_err("the connection breaks");

    download(&started, number).expect("the file is saved");

    assert_eq!(bytes_at(&place(&started, "report.pdf")), b"another file");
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
    let (started, number) = started_with_a_place(vec![
        whole(FILE).closed_in_body(),
        overloaded().header("Retry-After", "60"),
    ]);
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
    started.device.pass_the_wait_of(FILE_WAIT);

    assert_eq!(joined("the download ends", broken), failure("broke"));
    assert_eq!(started.wait_for_line("download.broke")["kind"], "Waited");
    download(&started, number).expect("the file is saved");
    assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
}

#[test]
fn shell_129_a_file_that_the_device_doesnt_take_ends_the_download_with_a_line_that_holds_no_path() {
    let started = started();
    started.api.reply(DOWNLOAD, whole(FILE));
    let nowhere = started.device.of_the_test("Gone").join("report.pdf");
    let number = chosen_place(&started, nowhere);

    assert_eq!(download(&started, number), failure("unwritable"));

    let line = started.wait_for_line("file.unwritable");
    assert_eq!(
        (&line["level"], &line["kind"]),
        (&json!("error"), &json!("NotFound"))
    );
    assert!(!line.to_string().contains("Gone"), "{line}");
}

#[test]
fn shell_129_where_the_device_holds_no_file_of_the_apps_nothing_is_asked_for() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    write_at(&started.device.of_the_test("cache"), b"no directory");

    assert_eq!(download(&started, number), failure("unwritable"));

    started.wait_for_line("file.unwritable");
    assert_eq!(started.api.requests().len(), 0);
}

#[test]
fn shell_130_a_download_that_the_window_stops_ends_as_stopped_and_leaves_nothing() {
    let (started, number) = started_with_a_place(vec![whole(FILE).stalled_in_body()]);
    let told = started.messages("transfer");
    let sent = download_aside(&started, number);
    while next_message(&told, "transfer")["percent"] != 50 {}

    started
        .command("stop_transfer", json!({ "transfer": 7 }))
        .expect("the shell takes the stop");

    assert_eq!(joined("the download ends", sent), failure("stopped"));
    wait_for("the shell waits for the file no more", || {
        (started.device.waits_of(FILE_WAIT) == 0).then_some(())
    });
    assert_eq!(saved_names(&started), Vec::<String>::new());
    assert_eq!(download(&started, number), failure("unwritable"));
}

#[test]
fn shell_130_a_stop_drops_what_came_of_a_download_that_broke() {
    let (started, number) = started_with_a_place(vec![whole(FILE).closed_in_body(), rest(6)]);
    download(&started, number).expect_err("the connection breaks");

    started
        .command("stop_transfer", json!({ "transfer": 7 }))
        .expect("the shell takes the stop");

    assert_eq!(download(&started, number), failure("unwritable"));
    assert_eq!(started.api.requests().len(), 1);
}

#[test]
fn shell_131_the_system_shows_a_saved_file_in_its_folder() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    let show = || started.command("show_in_folder", json!({ "transfer": 7 }));
    assert_eq!(show(), Err(json!("not_shown")));
    download(&started, number).expect("the file is saved");

    assert_eq!(show(), Ok(Value::Null));

    let saved = [place(&started, "report.pdf")];
    assert_eq!(started.device.shown_in_folders(), saved);
    assert_eq!(lines_so_far(&started, "folder.failed"), Vec::<Value>::new());
    started.device.fail_folders();
    assert_eq!(show(), Err(json!("not_shown")));
    let line = started.wait_for_line("folder.failed");
    assert_eq!(line["level"], "error");
}
