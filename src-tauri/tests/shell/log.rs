//! The log: its two places, the file's size, a panic, and the window's lines.

use serde_json::{Value, json};

use crate::support::{Start, Started, start, start_alone, wait_for};

/// The size that the log file never grows past, as SHELL-007 gives it.
const SIZE: usize = 1_048_576;

/// What is left at most once the oldest lines have gone, as SHELL-007 gives it.
const LEFT: usize = 524_288;

/// The start with the fewest lines: an app that no installer installed asks for no update, so
/// its log holds the line of its start and the line that says so.
fn quiet() -> Start {
    Start {
        installed: false,
        ..Start::default()
    }
}

/// Waits until `started`, a quiet app, has written the two lines of its start.
fn wait_for_start(started: &Started) {
    started.wait_for_line("update.off");
}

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

    let printed = wait_for("the start is on the standard output", || {
        let printed = started.device.printed();
        (printed.len() >= 3).then_some(printed)
    });
    let events: Vec<Value> = printed
        .iter()
        .map(|line| {
            serde_json::from_str::<Value>(line).expect("a line is one JSON object")["event"].clone()
        })
        .collect();
    assert_eq!(events, ["log.file_not_opened", "app.started", "update.off"]);
    assert!(!started.log_file().exists());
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

    for event in ["window.first", "window.second"] {
        let line = json!({ "line": { "level": "info", "event": event, "values": {} } });
        assert_eq!(started.command("log", line), Ok(Value::Null));
    }

    let printed = wait_for("the window's lines are on the standard output", || {
        let printed = started.device.printed();
        (printed.len() >= 5).then_some(printed)
    });
    let events: Vec<Value> = printed[2..]
        .iter()
        .map(|line| {
            serde_json::from_str::<Value>(line).expect("a line is one JSON object")["event"].clone()
        })
        .collect();
    assert_eq!(
        events,
        ["window.first", "log.file_stopped", "window.second"]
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
fn shell_008_a_panic_whose_message_was_put_together_leaves_the_message_out() {
    let started = start_alone(quiet());
    let name = String::from("Olivia Owner");

    let panicked = std::thread::spawn(move || panic!("no profile for {name}")).join();

    assert!(panicked.is_err());
    let line = started.wait_for_line("shell.panicked");
    assert_eq!(line["message"], "");
    assert!(!started.log_text().contains("Olivia"));
}

#[test]
fn shell_009_a_line_of_the_windows_logger_is_in_the_log_as_the_windows() {
    let started = start(quiet());

    let answer = started.command(
        "log",
        json!({ "line": { "level": "error", "event": "window.error", "values": { "name": "TypeError", "at": "index.js:1:20" } } }),
    );

    assert_eq!(answer, Ok(Value::Null));
    let line = started.wait_for_line("window.error");
    assert_eq!(line["half"], "window");
    assert_eq!(line["level"], "error");
    assert_eq!(line["name"], "TypeError");
    assert_eq!(line["at"], "index.js:1:20");
}

/// A line of the window's logger whose event has `event` characters, with `values` values, the
/// first under a name of `name` characters and with `value` characters.
fn line_of(event: usize, values: usize, name: usize, value: usize) -> Value {
    let mut held = serde_json::Map::new();
    held.insert("n".repeat(name), Value::from("v".repeat(value)));
    for n in 1..values {
        held.insert(format!("more{n}"), Value::from("v"));
    }
    json!({ "line": { "level": "info", "event": "e".repeat(event), "values": held } })
}

#[test]
fn shell_009_a_line_at_each_bound_is_taken_and_one_past_any_bound_is_refused() {
    let started = start(quiet());

    assert_eq!(
        started.command("log", line_of(64, 8, 32, 256)),
        Ok(Value::Null)
    );
    started.wait_for_line(&"e".repeat(64));
    assert_eq!(started.command("log", line_of(1, 1, 1, 0)), Ok(Value::Null));
    started.wait_for_line("e");

    for past in [
        line_of(65, 8, 32, 256),
        line_of(64, 9, 32, 256),
        line_of(64, 8, 33, 256),
        line_of(64, 8, 32, 257),
    ] {
        assert!(started.command("log", past).is_err());
    }
    wait_for_start(&started);
    assert_eq!(
        started.log_lines().len(),
        4,
        "a refused line is not written"
    );
}

#[test]
fn shell_009_a_line_that_is_not_as_the_command_takes_it_is_refused() {
    let started = start(quiet());
    let refused = [
        json!({ "line": { "level": "fatal", "event": "window.error", "values": {} } }),
        json!({ "line": { "level": "info", "event": "Window Error", "values": {} } }),
        json!({ "line": { "level": "info", "event": "", "values": {} } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "time": "then" } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "half": "shell" } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "Name": "v" } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "": "v" } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "name": 4 } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": [], "more": true } }),
        json!({ "line": "window.error" }),
        json!({}),
    ];

    for line in refused {
        assert!(started.command("log", line.clone()).is_err(), "{line}");
    }
    wait_for_start(&started);
    assert_eq!(
        started.log_lines().len(),
        2,
        "a refused line is not written"
    );
}
