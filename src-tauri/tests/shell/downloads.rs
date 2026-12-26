//! The download of a file into the place that the person chose (SHELL-124 to SHELL-131). One that broke
//! is in `broken_downloads.rs`.

use std::path::PathBuf;
use std::thread::{self, JoinHandle};

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    DOWNLOAD, FILE, FILE_ID, FILE_WAIT, Panel, Started, WORKSPACE, authorization, bytes_at,
    chosen_place, command_in, download, download_as_aside, download_aside, download_of, failure,
    joined, lines_so_far, next_message, percents, place, refusal, refused, rest, saved_names,
    signed_in, started, started_with_a_place, started_with_an_update_ready, stop, unanswered,
    wait_for, whole, write_at,
};

/// Has the shell show the file that the transfer `transfer` saved in its folder.
fn shown(started: &Started, transfer: u32) -> Result<Value, Value> {
    started.command("show_in_folder", json!({ "transfer": transfer }))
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
fn shell_124_the_name_that_is_filled_in_holds_no_sign_that_parts_a_path_and_is_no_name_of_dots() {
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
fn shell_125_a_download_carries_the_sessions_access_token() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    signed_in(&started, "A1", "R1");

    download(&started, number).expect("the file is saved");

    assert_eq!(authorization(&started), Some("Bearer A1".to_owned()));
}

/// Has the window ask for the restart `command` of `started` while two files that came whole are copied
/// to their places, the first of which is there first, and fails unless `untouched` holds until both
/// are. Gives how the restart ended.
fn restarted_during_two_copies(
    started: &Started,
    command: &'static str,
    untouched: impl Fn() -> bool,
) -> Result<Value, Value> {
    started.api.reply(DOWNLOAD, whole(FILE));
    started.device.hold_saves();
    // The shell holds the number of a transfer that was stopped before, whose file never came.
    stop(started, 1);
    let paths = ["first.pdf", "second.pdf"].map(|name| place(started, name));
    let sent = [(0, 7), (1, 8)].map(|(at, transfer)| {
        let number = chosen_place(started, paths[at].clone());
        let sent = download_as_aside(started, number, transfer);
        started.device.wait_until_saves_are_held(at + 1);
        sent
    });
    let window = started.window();
    let restart = thread::spawn(move || command_in(&window, command, json!({})));
    started.wait_for_line(match command {
        "plugin:shell|restart" => "app.restarting",
        _ => "update.installing",
    });

    for (sent, path) in sent.into_iter().zip(paths) {
        assert!(untouched());
        started.device.let_a_save_go();
        assert_eq!(joined("the download ends", sent), Ok(Value::Null));
        assert_eq!(bytes_at(&path), FILE);
    }
    joined("the restart ends", restart)
}

#[test]
fn shell_125_a_restart_to_an_update_waits_until_each_file_that_came_whole_is_at_its_place() {
    let started = started_with_an_update_ready();
    started.device.fail_installs();

    let ended = restarted_during_two_copies(&started, "plugin:shell|restart_to_update", || {
        started.device.installs().is_empty()
    });

    assert_eq!(ended, Err(json!("install_failed")));
}

#[test]
fn shell_125_a_restart_of_the_app_waits_until_each_file_that_came_whole_is_at_its_place() {
    let started = started();

    let ended = restarted_during_two_copies(&started, "plugin:shell|restart", || {
        started.device.restarts() == 0
    });

    assert_eq!(ended, Ok(Value::Null));
    assert_eq!(started.device.restarts(), 1);
}

#[test]
fn shell_125_a_file_that_failed_to_be_saved_holds_back_no_restart() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    started.device.fail_saves();
    assert_eq!(download(&started, number), failure("unwritable"));

    let window = started.window();
    let restart = thread::spawn(move || command_in(&window, "plugin:shell|restart", json!({})));

    assert_eq!(joined("the restart ends", restart), Ok(Value::Null));
    assert_eq!(started.device.restarts(), 1);
}

/// Has the window ask for the restart `command` of `started`, of which the test holds each step that may
/// end the app, and a file come whole during the first of them. Fails unless the file isn't saved until
/// that step went on, and then is. Gives the thread on which the restart was asked for.
fn saved_once_a_step_went_on(
    started: &Started,
    command: &'static str,
) -> JoinHandle<Result<Value, Value>> {
    started.device.hold_endings();
    let window = started.window();
    let restart = thread::spawn(move || command_in(&window, command, json!({})));
    started.device.wait_until_endings_are_held(1);
    started.api.reply(DOWNLOAD, whole(FILE));
    let told = started.messages("transfer");
    let path = place(started, "report.pdf");
    let sent = download_aside(started, chosen_place(started, path.clone()));
    while next_message(&told, "transfer")["percent"] != 100 {}

    // A turn of the event loop in which the file would be saved.
    started.command("version", json!({})).expect("the version");
    assert_eq!(saved_names(started), Vec::<String>::new());
    started.device.let_an_ending_go();

    assert_eq!(joined("the download ends", sent), Ok(Value::Null));
    assert_eq!(bytes_at(&path), FILE);
    restart
}

#[test]
fn shell_125_a_file_that_comes_whole_as_an_update_is_put_in_place_is_saved_once_that_failed() {
    let started = started_with_an_update_ready();
    started.device.fail_installs();

    let restart = saved_once_a_step_went_on(&started, "plugin:shell|restart_to_update");

    let ended = joined("the restart fails", restart);
    assert_eq!(ended, Err(json!("install_failed")));
}

#[test]
fn shell_125_a_file_that_comes_whole_as_an_update_is_put_in_place_is_saved_before_the_app_is_opened_again()
 {
    let started = started_with_an_update_ready();

    let restart = saved_once_a_step_went_on(&started, "plugin:shell|restart_to_update");

    assert_eq!(started.device.restarts(), 0);
    started.device.let_an_ending_go();
    assert_eq!(joined("the restart ends", restart), Ok(Value::Null));
    assert_eq!(started.device.restarts(), 1);
}

#[test]
fn shell_125_a_file_that_comes_whole_as_the_app_is_opened_again_is_saved_once_that_failed() {
    let started = started();
    started.device.panic_next_restart();

    let restart = saved_once_a_step_went_on(&started, "plugin:shell|restart");

    let ended = joined("the restart fails", restart);
    assert_eq!(ended, Err(json!("not_opened_again")));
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

#[test]
fn shell_025_a_download_that_is_larger_than_what_the_shell_reads_of_an_answer_is_saved_whole() {
    let bytes = vec![b'a'; client::ANSWER_BOUND + 1_000_000];
    let (started, number) = started_with_a_place(vec![whole(&bytes)]);

    download_of(&started, number, bytes.len()).expect("the file is saved");

    assert!(bytes_at(&place(&started, "report.pdf")) == bytes);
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
fn shell_126_the_percent_is_of_the_size_that_the_window_gave() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    let told = started.messages("transfer");

    download_of(&started, number, 2 * FILE.len()).expect("the file is saved");

    assert_eq!(percents(&told, 2), [0, 50]);
    assert!(told.try_recv().is_err());
}

#[test]
fn shell_129_where_the_device_takes_a_part_of_the_file_alone_what_stands_at_the_place_stays() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    let path = place(&started, "report.pdf");
    write_at(&path, b"what stood there before");
    started.device.fail_saves();

    assert_eq!(download(&started, number), failure("unwritable"));

    let line = started.wait_for_line("file.unwritable");
    assert_eq!(line["kind"], "TestFailure");
    assert_eq!(bytes_at(&path), b"what stood there before");
    assert_eq!(saved_names(&started), ["report.pdf"]);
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

    stop(&started, 7);

    assert_eq!(joined("the download ends", sent), failure("stopped"));
    wait_for("the shell waits for the file no more", || {
        (started.device.waits_of(FILE_WAIT) == 0).then_some(())
    });
    assert_eq!(saved_names(&started), Vec::<String>::new());
    assert_eq!(download(&started, number), failure("unwritable"));
    // The try that the stop ended is no line, and no other line says what came of it.
    assert!(lines_so_far(&started, "request.unanswered").is_empty());
}

#[test]
fn shell_130_a_stop_while_the_file_is_copied_to_its_place_leaves_what_stands_there() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    let path = place(&started, "report.pdf");
    write_at(&path, b"what stood there before");
    started.device.hold_saves();
    let sent = download_aside(&started, number);
    started.device.wait_until_saves_are_held(1);

    stop(&started, 7);
    assert_eq!(joined("the download ends", sent), failure("stopped"));
    started.device.let_a_save_go();

    wait_for("the copy has gone", || {
        (saved_names(&started) == ["report.pdf"]).then_some(())
    });
    assert_eq!(bytes_at(&path), b"what stood there before");
    assert_eq!(shown(&started, 7), Err(json!("not_shown")));
}

#[test]
fn shell_130_a_stop_of_a_download_whose_file_took_its_place_changes_nothing() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    download(&started, number).expect("the file is saved");

    stop(&started, 7);

    assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
    assert_eq!(shown(&started, 7), Ok(Value::Null));
}

#[test]
fn shell_131_the_system_shows_a_saved_file_in_its_folder() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    let show = || shown(&started, 7);
    assert_eq!(show(), Err(json!("not_shown")));
    download(&started, number).expect("the file is saved");

    assert_eq!(show(), Ok(Value::Null));

    let saved = [place(&started, "report.pdf")];
    assert_eq!(started.device.shown_in_folders(), saved);
    assert_eq!(lines_so_far(&started, "folder.failed"), Vec::<Value>::new());
    started.device.fail_folders();
    assert_eq!(show(), Err(json!("not_shown")));
    let line = started.wait_for_line("folder.failed");
    assert_eq!(
        (&line["level"], &line["kind"]),
        (&json!("error"), &json!("TestFailure"))
    );
}
