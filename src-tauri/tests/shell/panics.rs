//! A panic: its line of the log, and when the line is written (SHELL-008), and a panic of the
//! shell's write to the standard output (SHELL-005).

use std::sync::mpsc::{self, Receiver, TryRecvError};

use serde_json::{Value, json};
use test_support::log_lines;

use crate::support::{
    DEVICE_FILE, PRINT_PANIC, Start, Started, build_with_updater, events_printed, joined_panicked,
    quiet, send_line, start_alone, started_alone_with,
};

#[test]
fn shell_008_a_panic_is_a_line_with_its_place_and_its_own_message() {
    let started = start_alone(quiet());

    let place = format!("{}:{}:", file!(), line!() + 1);
    let panics = std::thread::spawn(|| panic!("a message of the code's own"));

    joined_panicked("the panic is handled", panics);
    let line = started.wait_for_line("shell.panicked");
    assert_eq!(line["level"], "error");
    assert!(
        line["at"].as_str().is_some_and(|at| at.starts_with(&place)),
        "the line names {place}: {line}"
    );
    assert_eq!(line["message"], "a message of the code's own");
}

/// A quiet start whose process's own handling of a panic tells whether the log file held the line
/// of a panic as it ran.
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn telling_of_the_line() -> (Start, Receiver<bool>) {
    let (tell, told) = mpsc::channel();
    let start = Start {
        handling: Some(Box::new(move |log_file| {
            let written =
                std::fs::read_to_string(log_file).is_ok_and(|log| log.contains("shell.panicked"));
            // The panics of the tests after the one that starts the app are handled here too, and
            // that test hears none of them.
            let _ended = tell.send(written);
        })),
        ..quiet()
    };
    (start, told)
}

#[test]
fn shell_008_a_panics_line_is_written_before_the_processs_own_handling_of_the_panic_goes_on() {
    let (start, told) = telling_of_the_line();
    let started = started_alone_with(start);
    started.device.hold_next_print();

    let panics = std::thread::spawn(|| panic!("a message of the code's own"));
    started.device.wait_until_print_is_held();
    send_line(&started, "window.after");
    let while_held = told.try_recv();
    started.device.let_print_go();

    // A panic of this test's own while the write is held would wait for the write too, so the
    // test asserts once it is let go.
    joined_panicked("the panic is handled", panics);
    assert_eq!(while_held, Err(TryRecvError::Empty));
    assert_eq!(told.try_recv(), Ok(true));
}

/// An app started alone from `start`, a quiet one, whose next write to the standard output, on the
/// log's writer's own thread, panics, once the log has its two lines of the start, and once it was
/// given the lines `window.first` and `window.second` after them.
fn a_print_panicked(start: Start) -> Started {
    let started = started_alone_with(start);
    started.device.panic_next_print();

    send_line(&started, "window.first");
    send_line(&started, "window.second");
    started
}

#[test]
fn shell_005_once_a_write_to_the_standard_output_panicked_it_takes_no_more_lines_and_the_file_takes_them()
 {
    let started = a_print_panicked(quiet());

    started.wait_for_line("window.second");
    assert_eq!(started.wait_for_lines("window.first", 1).len(), 1);
    assert_eq!(
        events_printed(&started, 2),
        ["app.started", "update.off"],
        "no line came to the standard output once a write to it panicked"
    );
}

#[test]
fn shell_008_a_panic_on_the_log_writers_own_thread_is_a_line_with_its_place_and_its_own_message() {
    let started = a_print_panicked(quiet());

    let line = started.wait_for_line("shell.panicked");

    assert_eq!(line["level"], "error");
    assert!(
        line["at"]
            .as_str()
            .is_some_and(|at| at.starts_with(&format!("{DEVICE_FILE}:"))),
        "the line names the stand-in device's print: {line}"
    );
    assert_eq!(line["message"], PRINT_PANIC);
}

#[test]
fn shell_008_the_line_of_a_panic_on_the_log_writers_own_thread_is_written_once_the_handling_ended()
{
    let (start, told) = telling_of_the_line();

    let started = a_print_panicked(start);

    started.wait_for_line("shell.panicked");
    assert_eq!(told.try_recv(), Ok(false));
}

#[test]
fn shell_008_a_panic_once_a_setting_of_the_updater_that_doesnt_parse_failed_the_start_is_a_line() {
    let (failed, log_file, _kept) = build_with_updater(json!({ "endpoints": 7 }));
    assert!(failed, "the build fails");

    // The app's `run` panics where the build fails, and a panic returns once its line is written.
    let panics = std::thread::spawn(|| panic!("the app could not be built"));

    joined_panicked("the panic is handled", panics);
    let lines = log_lines(&log_file);
    let messages: Vec<&Value> = lines
        .iter()
        .filter(|line| line["event"] == "shell.panicked")
        .map(|line| &line["message"])
        .collect();
    assert_eq!(messages, ["the app could not be built"], "{lines:?}");
}

#[test]
fn shell_008_a_panic_whose_message_was_put_together_leaves_the_message_out() {
    let started = start_alone(quiet());
    let name = String::from("Olivia Owner");

    let panics = std::thread::spawn(move || panic!("no profile for {name}"));

    joined_panicked("the panic is handled", panics);
    let line = started.wait_for_line("shell.panicked");
    assert_eq!(line["message"], "");
    assert!(!started.log_text().contains("Olivia"));
}
