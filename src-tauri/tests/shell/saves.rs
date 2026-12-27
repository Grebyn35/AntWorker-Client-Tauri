//! The save of a download whose file came whole: a restart waits for it, and it for a restart
//! (SHELL-125), a stop ends it until the file takes its place (SHELL-130), and so does the app's end
//! (SHELL-139).

use std::path::{Path, PathBuf};
use std::thread::{self, JoinHandle};

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    DIRECTORY_NOT_REMOVED, DOWNLOAD, Ended, FILE, Started, but_its_time, bytes_at, chosen_place,
    command_in, download, download_as_aside, download_aside, failure, joined, names_beside,
    next_message, place, saved_names, shown, started, started_with_a_place,
    started_with_an_update_ready, stop, wait_for, whole, write_at,
};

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
    let restart = asked_to(started, command);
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

    let restart = asked_to(&started, "plugin:shell|restart");

    assert_eq!(joined("the restart ends", restart), Ok(Value::Null));
    assert_eq!(started.device.restarts(), 1);
}

/// Has the window ask for the restart `command` of `started`, on a thread of its own, which ends as the
/// restart does.
fn asked_to(started: &Started, command: &'static str) -> JoinHandle<Result<Value, Value>> {
    let window = started.window();
    thread::spawn(move || command_in(&window, command, json!({})))
}

/// Has a file come whole while the test holds a step of `started` that may end the app, which it then lets
/// go on, and fails unless the file isn't saved until then. Gives how the download ended, whose file was
/// saved whole.
fn saved_once_an_ending_went_on(started: &Started) -> Result<Value, Value> {
    started.api.reply(DOWNLOAD, whole(FILE));
    let told = started.messages("transfer");
    let path = place(started, "report.pdf");
    let sent = download_aside(started, chosen_place(started, path.clone()));
    while next_message(&told, "transfer")["percent"] != 100 {}

    // A turn of the event loop in which the file would be saved.
    started.command("version", json!({})).expect("the version");
    assert_eq!(saved_names(started), Vec::<String>::new());
    started.device.let_an_ending_go();

    let ended = joined("the download ends", sent);
    assert_eq!(bytes_at(&path), FILE);
    ended
}

/// Has the window ask for the restart `command` of `started`, of which the test holds each step that may
/// end the app, and a file come whole during the first of them, which is saved once that step went on
/// ([`saved_once_an_ending_went_on`]). Gives the thread on which the restart was asked for.
fn saved_once_a_step_went_on(
    started: &Started,
    command: &'static str,
) -> JoinHandle<Result<Value, Value>> {
    started.device.hold_endings();
    let restart = asked_to(started, command);
    started.device.wait_until_endings_are_held(1);
    assert_eq!(saved_once_an_ending_went_on(started), Ok(Value::Null));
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
fn shell_125_a_file_that_comes_whole_during_two_restarts_waits_for_both() {
    let started = started_with_an_update_ready();
    started.device.fail_installs();
    started.device.hold_endings();
    let first = asked_to(&started, "plugin:shell|restart_to_update");
    started.device.wait_until_endings_are_held(1);
    let second = asked_to(&started, "plugin:shell|restart");
    started.device.wait_until_endings_are_held(2);
    started.device.let_an_ending_go();
    let ended = joined("the first restart fails", first);
    assert_eq!(ended, Err(json!("install_failed")));

    assert_eq!(saved_once_an_ending_went_on(&started), Ok(Value::Null));

    let ended = joined("the second restart ends", second);
    assert_eq!(ended, Ok(Value::Null));
}

/// Has the window of an app that has just started ask for a file, which the API answers with `reply`, to be
/// saved at a place at which another stands, and gives the app, the place and how the download ends. The
/// test holds each copy to a place that begins.
fn asked_for_over_another(reply: Reply) -> (Started, PathBuf, JoinHandle<Result<Value, Value>>) {
    let (started, number) = started_with_a_place(vec![reply]);
    let place = place(&started, "report.pdf");
    write_at(&place, BEFORE);
    started.device.hold_saves();
    let sent = download_aside(&started, number);
    (started, place, sent)
}

/// An app that has ended while a file that came whole was copied to its place, at which another stood.
struct EndedDuringACopy {
    ended: Ended,
    place: PathBuf,
    sent: JoinHandle<Result<Value, Value>>,
}

/// Has an app end while a file is copied to its place, once `meanwhile` had the path of the file beside
/// the place into which it is copied. The test holds the copy on.
fn ended_during_a_copy(meanwhile: impl FnOnce(&Path)) -> EndedDuringACopy {
    let (started, place, sent) = asked_for_over_another(whole(FILE));
    started.device.wait_until_saves_are_held(1);
    let names = names_beside(&place);
    let copy = names.iter().find(|name| *name != "report.pdf");
    meanwhile(&place.with_file_name(copy.expect("the file is copied beside the place")));
    let ended = started.end();
    EndedDuringACopy { ended, place, sent }
}

/// What stands at the place of a file before the file comes.
const BEFORE: &[u8] = b"what stood there before";

#[test]
fn shell_139_nothing_of_a_file_that_is_copied_as_the_app_ends_stays_beside_its_place() {
    let EndedDuringACopy { ended, place, sent } = ended_during_a_copy(|_| ());

    assert_eq!(names_beside(&place), ["report.pdf"]);
    ended.device.let_a_save_go();
    assert_eq!(joined("the download ends", sent), failure("stopped"));
    assert_eq!(bytes_at(&place), BEFORE);
    assert_eq!(ended.lines("file.unremoved"), Vec::<Value>::new());
}

#[test]
fn shell_139_a_file_that_comes_whole_once_the_app_ends_is_copied_to_no_place() {
    // A copy that began would be held, as one that the end of the process cuts off.
    let (started, place, sent) = asked_for_over_another(whole(FILE).held());
    assert_eq!(started.api.wait_for_requests(1).len(), 1);

    let ended = started.end();
    ended.api.release();

    assert_eq!(joined("the download ends", sent), failure("stopped"));
    assert_eq!(names_beside(&place), ["report.pdf"]);
    assert_eq!(bytes_at(&place), BEFORE);
}

/// Removes the file at `path`.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn removed(path: &Path) {
    std::fs::remove_file(path).expect("the file goes");
}

#[test]
fn shell_139_a_file_that_is_there_no_more_as_the_app_ends_is_no_line() {
    let EndedDuringACopy { ended, sent, .. } = ended_during_a_copy(removed);

    assert_eq!(ended.lines("file.unremoved"), Vec::<Value>::new());
    ended.device.let_a_save_go();
    assert_eq!(joined("the download ends", sent), failure("stopped"));
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_139_a_file_that_the_system_doesnt_remove_as_the_app_ends_is_a_line_that_holds_no_path() {
    // The system removes no folder as a file.
    let EndedDuringACopy { ended, sent, .. } = ended_during_a_copy(|copy| {
        removed(copy);
        std::fs::create_dir(copy).expect("a folder takes its name");
    });

    assert_eq!(
        but_its_time(ended.wait_for_line("file.unremoved")),
        json!({
            "event": "file.unremoved",
            "half": "shell",
            "kind": DIRECTORY_NOT_REMOVED,
            "level": "error",
        })
    );
    ended.device.let_a_save_go();
    assert_eq!(joined("the download ends", sent), failure("stopped"));
}

#[test]
fn shell_130_a_stop_while_the_file_is_copied_to_its_place_leaves_what_stands_there() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    let path = place(&started, "report.pdf");
    write_at(&path, BEFORE);
    started.device.hold_saves();
    let sent = download_aside(&started, number);
    started.device.wait_until_saves_are_held(1);

    stop(&started, 7);
    assert_eq!(joined("the download ends", sent), failure("stopped"));
    started.device.let_a_save_go();

    wait_for("the copy has gone", || {
        (saved_names(&started) == ["report.pdf"]).then_some(())
    });
    assert_eq!(bytes_at(&path), BEFORE);
    assert_eq!(shown(&started, 7), Err(json!("not_shown")));
}

#[test]
fn shell_130_a_stop_while_the_file_takes_its_place_changes_nothing() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    started.device.hold_places();
    let sent = download_aside(&started, number);
    started.device.wait_until_places_are_held(1);

    stop(&started, 7);
    started.device.let_a_place_go();

    assert_eq!(joined("the download ends", sent), Ok(Value::Null));
    assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
    assert_eq!(shown(&started, 7), Ok(Value::Null));
}

#[test]
fn shell_130_a_stop_ends_a_download_of_the_number_that_a_saved_one_had() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    download(&started, number).expect("the file is saved");
    started.api.reply(DOWNLOAD, whole(FILE).stalled_in_body());
    let told = started.messages("transfer");
    let again = chosen_place(&started, place(&started, "again.pdf"));
    let sent = download_aside(&started, again);
    while next_message(&told, "transfer")["percent"] != 50 {}

    stop(&started, 7);

    assert_eq!(joined("the download ends", sent), failure("stopped"));
    assert_eq!(saved_names(&started), ["report.pdf"]);
}

#[test]
fn shell_130_a_stop_of_a_download_whose_file_took_its_place_changes_nothing() {
    let (started, number) = started_with_a_place(vec![whole(FILE)]);
    download(&started, number).expect("the file is saved");

    stop(&started, 7);

    assert_eq!(bytes_at(&place(&started, "report.pdf")), FILE);
    assert_eq!(shown(&started, 7), Ok(Value::Null));
}
