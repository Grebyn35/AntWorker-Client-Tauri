//! The log: its two places, the file's size, and a panic.

use serde_json::{Value, json};

use crate::support::{
    DEVICE_FILE, PRINT_PANIC, Start, Started, build_with_updater, quiet, send_line, start,
    start_alone, wait_for, wait_for_start,
};

/// The size that the log file never grows past, as SHELL-007 gives it.
const SIZE: usize = 1_048_576;

/// What is left at most once the oldest lines have gone, as SHELL-007 gives it.
const LEFT: usize = 524_288;

/// A log file of `bytes` bytes, made of whole lines of JSON whose `n` counts up from 1.
fn filled(bytes: usize) -> Vec<u8> {
    let mut log = String::new();
    let mut n = 0;
    while log.len() < bytes {
        n += 1;
        let line = format!("{{\"n\":{n},\"pad\":\"{}\"}}\n", "x".repeat(80));
        if log.len() + line.len() > bytes || bytes - log.len() - line.len() < 20 {
            // The last line is as long as the bytes that are left.
            let pad = bytes - log.len() - format!("{{\"n\":{n},\"pad\":\"\"}}\n").len();
            log.push_str(&format!("{{\"n\":{n},\"pad\":\"{}\"}}\n", "x".repeat(pad)));
        } else {
            log.push_str(&line);
        }
    }
    assert_eq!(log.len(), bytes);
    log.into_bytes()
}

/// How many bytes the two lines of a quiet start add to the log file.
fn bytes_of_a_start() -> usize {
    let started = start(quiet());
    wait_for_start(&started);
    started.log_bytes().len()
}

#[test]
fn shell_005_each_line_is_in_the_file_and_on_the_standard_output_as_one_json_object() {
    let started = start(quiet());
    wait_for_start(&started);

    let file = started.log_text();
    let in_file: Vec<&str> = file.lines().collect();
    let printed = started.device.printed();
    assert_eq!(in_file.len(), 2);
    assert_eq!(printed, in_file);
    let first: Value = serde_json::from_str(in_file[0]).expect("a line is one JSON object");
    let second: Value = serde_json::from_str(in_file[1]).expect("a line is one JSON object");
    assert_eq!(first["event"], "app.started");
    assert_eq!(first["level"], "info");
    assert_eq!(first["half"], "shell");
    assert_eq!(first["version"], started.version());
    assert_eq!(first["time"], "2026-01-02T03:04:05.678Z");
    assert_eq!(second["event"], "update.off");
}

/// Waits until the shell has written `count` lines to the standard output, and gives the event
/// of each.
fn events_printed(started: &Started, count: usize) -> Vec<Value> {
    let printed = wait_for(&format!("{count} lines on the standard output"), || {
        let printed = started.device.printed();
        (printed.len() >= count).then_some(printed)
    });
    printed
        .iter()
        .map(|line| {
            serde_json::from_str::<Value>(line).expect("a line is one JSON object")["event"].clone()
        })
        .collect()
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_005_where_the_file_cant_be_opened_each_line_is_on_the_standard_output_after_one_that_says_so()
 {
    let started = start(Start {
        log_place_taken: true,
        ..quiet()
    });
    assert_eq!(
        events_printed(&started, 3),
        ["log.file_not_opened", "app.started", "update.off"]
    );
    // The file could be made now, so a line that went to it would show.
    let directory = started
        .log_file()
        .parent()
        .map(std::path::Path::to_path_buf);
    let directory = directory.expect("the file has a directory");
    std::fs::remove_file(&directory).expect("what took the directory's place goes");

    send_line(&started, "window.later");
    send_line(&started, "window.last");

    assert_eq!(
        events_printed(&started, 5)[3..],
        ["window.later", "window.last"]
    );
    assert!(!directory.exists(), "no line went to a file");
}

#[cfg(unix)]
#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_005_once_a_write_to_the_file_failed_each_line_is_on_the_standard_output_after_one_that_says_so()
 {
    let started = start(quiet());
    wait_for_start(&started);
    // The file can't be opened for the next line once a directory has taken its place.
    std::fs::remove_file(started.log_file()).expect("the log file is removed");
    std::fs::create_dir(started.log_file()).expect("a directory takes the log file's place");

    send_line(&started, "window.first");
    assert_eq!(
        events_printed(&started, 4)[2..],
        ["window.first", "log.file_stopped"]
    );
    // The file could be made again now, so a line that went to it would show.
    std::fs::remove_dir(started.log_file()).expect("the directory in the file's place goes");
    send_line(&started, "window.second");
    send_line(&started, "window.third");

    assert_eq!(
        events_printed(&started, 6)[4..],
        ["window.second", "window.third"]
    );
    assert!(!started.log_file().exists(), "no line went to the file");
}

#[test]
fn shell_005_once_the_oldest_lines_cant_go_each_line_is_on_the_standard_output_after_one_that_says_so()
 {
    let started = start(Start {
        log: Some(filled(SIZE - bytes_of_a_start() + 1)),
        cut_place_taken: true,
        ..quiet()
    });

    assert_eq!(
        events_printed(&started, 3),
        ["app.started", "update.off", "log.file_stopped"]
    );
    send_line(&started, "window.later");
    send_line(&started, "window.last");

    assert_eq!(
        events_printed(&started, 5)[3..],
        ["window.later", "window.last"]
    );
    let in_file = started.log_lines();
    for event in ["update.off", "window.later", "window.last"] {
        assert!(
            in_file.iter().all(|line| line["event"] != event),
            "{event} is not in the file"
        );
    }
}

#[test]
fn shell_005_once_a_write_to_the_standard_output_failed_each_line_goes_to_the_file_alone() {
    let started = start(quiet());
    wait_for_start(&started);
    // The standard output takes the lines after the one that it fails, so a line that went to it
    // would show.
    started.device.fail_next_print();

    send_line(&started, "window.first");
    send_line(&started, "window.second");

    started.wait_for_line("window.second");
    assert_eq!(started.wait_for_lines("window.first", 1).len(), 1);
    assert_eq!(
        events_printed(&started, 2),
        ["app.started", "update.off"],
        "no line came to the standard output once a write to it failed"
    );
}

/// An app started alone, whose next write to the standard output, on the log's writer's own
/// thread, panics, once the log has its two lines of the start, and once it was given the lines
/// `window.first` and `window.second` after them.
fn a_print_panicked() -> Started {
    let started = start_alone(quiet());
    wait_for_start(&started);
    started.device.panic_next_print();

    send_line(&started, "window.first");
    send_line(&started, "window.second");
    started
}

#[test]
fn shell_005_once_a_write_to_the_standard_output_panicked_it_takes_no_more_lines_and_the_file_takes_them()
 {
    let started = a_print_panicked();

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
    let started = a_print_panicked();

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
fn shell_005_once_a_write_to_the_standard_output_failed_no_line_says_that_the_file_takes_no_more_lines()
 {
    let log = filled(SIZE - bytes_of_a_start());
    let started = start_alone(Start {
        log: Some(log),
        cut_place_taken: true,
        ..quiet()
    });
    wait_for_start(&started);
    started.device.fail_next_print();

    // The file is full, and its oldest lines can't go, so it takes no more from this line on.
    send_line(&started, "window.last");
    // The handling of a panic returns once the lines given before it are written, the line that
    // would say that the file stopped among them.
    let panicked = std::thread::spawn(|| panic!("the lines before this are written")).join();

    assert!(panicked.is_err());
    assert_eq!(
        events_printed(&started, 2),
        ["app.started", "update.off"],
        "no line came to the standard output once a write to it failed"
    );
    assert!(
        started
            .log_lines()
            .iter()
            .all(|line| line["event"] != "window.last"),
        "the file took no more lines"
    );
}

#[cfg(unix)]
#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_006_the_file_and_each_directory_made_for_it_are_the_persons_alone() {
    use std::os::unix::fs::PermissionsExt;

    let started = start(quiet());
    wait_for_start(&started);

    let mode = |path: &std::path::Path| {
        std::fs::metadata(path)
            .expect("what the shell made is there")
            .permissions()
            .mode()
            & 0o777
    };
    let file = started.log_file();
    let directory = file.parent().expect("the file has a directory");
    let above = directory.parent().expect("the directory has one above it");
    assert_eq!(mode(&file), 0o600);
    assert_eq!(mode(directory), 0o700);
    assert_eq!(mode(above), 0o700, "the shell made this directory too");
}

#[cfg(unix)]
#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_006_the_file_that_the_shell_makes_when_the_oldest_lines_go_is_the_persons_alone() {
    use std::os::unix::fs::PermissionsExt;

    // The file that the test writes has the system's mode for a new file, which the shell
    // didn't make.
    let started = start(Start {
        log: Some(filled(SIZE - bytes_of_a_start() + 1)),
        ..quiet()
    });
    wait_for_start(&started);

    let file = std::fs::metadata(started.log_file()).expect("the log file is there");
    assert!(started.log_bytes().len() < SIZE, "the oldest lines went");
    assert_eq!(file.permissions().mode() & 0o777, 0o600);
}

#[test]
fn shell_007_a_part_of_a_line_at_the_files_end_goes_and_the_lines_before_it_stay() {
    // A part longer than what the shell reads of the file's end at a time.
    let long_part = format!("{{\"n\":3,\"pad\":\"{}", "x".repeat(5000));
    let cases = [
        (String::from("{\"n\":1}\n{\"n\":2}\n"), vec![1, 2]),
        (
            String::from("{\"n\":1}\n{\"n\":2}\n{\"n\":3,\"pad\":\"x"),
            vec![1, 2],
        ),
        (format!("{{\"n\":1}}\n{{\"n\":2}}\n{long_part}"), vec![1, 2]),
        (long_part.clone(), vec![]),
    ];

    for (log, kept) in cases {
        let started = start(Start {
            log: Some(log.clone().into_bytes()),
            ..quiet()
        });
        // The shell cuts the file on a thread of its own before its first line, and writes each
        // line to the standard output before the file, so the file is read once the start's two
        // lines are printed. Where the file couldn't be opened, another line comes first.
        assert_eq!(
            events_printed(&started, 2),
            ["app.started", "update.off"],
            "{log:.40}"
        );
        wait_for_start(&started);
        // Each line of the file is read as one JSON object, which a line joined to a part isn't.
        let lines = started.log_lines();
        let numbers: Vec<u64> = lines.iter().filter_map(|line| line["n"].as_u64()).collect();
        assert_eq!(numbers, kept, "{log:.40}");
        assert_eq!(lines.len(), kept.len() + 2, "{log:.40}");
    }
}

#[test]
fn shell_007_a_file_that_a_line_fills_to_the_size_keeps_its_oldest_line() {
    let started = start(Start {
        log: Some(filled(SIZE - bytes_of_a_start())),
        ..quiet()
    });
    wait_for_start(&started);

    let held = started.log_bytes();
    assert_eq!(held.len(), SIZE);
    assert_eq!(started.log_lines()[0]["n"], 1);
}

#[test]
fn shell_007_a_line_that_would_take_the_file_past_the_size_drops_the_oldest_half() {
    // Measured before this test's app starts: a test holds one started app at a time.
    let start_bytes = bytes_of_a_start();
    let before = filled(SIZE - start_bytes + 1);
    let lines_before = before.iter().filter(|byte| **byte == b'\n').count();
    let longest = before
        .split(|byte| *byte == b'\n')
        .map(<[u8]>::len)
        .max()
        .expect("the file had lines")
        + 1;
    let started = start(Start {
        log: Some(before),
        ..quiet()
    });
    wait_for_start(&started);

    let held = started.log_bytes();
    let lines = started.log_lines();
    // The start's second line is the one that would take the file past the size, so what was
    // kept is what the file holds but that line.
    let newest = started.log_text().lines().last().map_or(0, str::len) + 1;
    let kept = held.len() - newest;
    assert!(
        kept <= LEFT,
        "{kept} bytes are left, which is more than {LEFT}"
    );
    assert!(
        kept > LEFT - longest,
        "{kept} bytes are left, where a line more would have fit in {LEFT}"
    );
    assert!(
        lines[0]["n"].as_u64().is_some_and(|n| n > 1),
        "the oldest line went"
    );
    let newest_before = &lines[lines.len() - 3];
    assert_eq!(
        newest_before["n"], lines_before,
        "the newest line of before is kept"
    );
    assert_eq!(lines[lines.len() - 2]["event"], "app.started");
    assert_eq!(lines[lines.len() - 1]["event"], "update.off");
}

#[test]
fn shell_008_a_panic_is_a_line_with_its_place_and_its_own_message() {
    let started = start_alone(quiet());

    let place = format!("{}:{}:", file!(), line!() + 1);
    let panicked = std::thread::spawn(|| panic!("a message of the code's own")).join();

    assert!(panicked.is_err());
    let line = started.wait_for_line("shell.panicked");
    assert_eq!(line["level"], "error");
    assert!(
        line["at"].as_str().is_some_and(|at| at.starts_with(&place)),
        "the line names {place}: {line}"
    );
    assert_eq!(line["message"], "a message of the code's own");
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shell_008_the_log_is_open_when_a_setting_of_the_updater_that_doesnt_parse_fails_the_start() {
    let (failed, log_file, _own) = build_with_updater(json!({ "endpoints": 7 }));

    assert!(failed, "the build fails");
    // The log's writer makes the file on its own thread, once the log is open.
    wait_for(
        "the log was open, so the panic that ends such a start is a line of it",
        || log_file.exists().then_some(()),
    );
}

/// The message of the line that a panic on another thread of a quiet app writes, where the panic's
/// message is a text of the code's own (SHELL-008) of `characters` characters.
fn message_of_a_panic_of(characters: usize) -> Value {
    let started = start_alone(quiet());
    let message: &'static str = "x".repeat(characters).leak();

    let panicked = std::thread::spawn(move || std::panic::panic_any(message)).join();

    assert!(panicked.is_err());
    started.wait_for_line("shell.panicked")["message"].clone()
}

#[test]
fn shell_005_a_value_of_256_characters_is_kept_whole() {
    assert_eq!(message_of_a_panic_of(256), "x".repeat(256));
}

#[test]
fn shell_005_a_value_of_257_characters_is_cut_to_256() {
    assert_eq!(message_of_a_panic_of(257), "x".repeat(256));
}

#[test]
fn shell_008_a_panic_whose_message_was_put_together_leaves_the_message_out() {
    let started = start_alone(quiet());
    let name = String::from("Olivia Owner");

    let panicked = std::thread::spawn(move || panic!("no profile for {name}")).join();

    assert!(panicked.is_err());
    let line = started.wait_for_line("shell.panicked");
    assert_eq!(line["message"], "");
    assert!(!started.log_text().contains("Olivia"));
}
