//! The log: its two places, the file's size, a panic, and the window's lines.

use serde_json::{Value, json};

use crate::support::{Start, Started, start, start_alone};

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
    std::fs::read(started.log_file())
        .expect("the log file is read")
        .len()
}

#[test]
fn shell_005_each_line_is_in_the_file_and_on_the_standard_output_as_one_json_object() {
    let started = start(quiet());
    wait_for_start(&started);

    let file = std::fs::read_to_string(started.log_file()).expect("the log file is read");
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
    assert!(
        first["time"]
            .as_str()
            .is_some_and(|time| time.ends_with('Z'))
    );
    assert_eq!(second["event"], "update.off");
}

#[cfg(unix)]
#[test]
fn shell_006_the_file_and_the_directory_made_for_it_are_the_persons_alone() {
    use std::os::unix::fs::PermissionsExt;

    let started = start(quiet());
    wait_for_start(&started);

    let file = std::fs::metadata(started.log_file()).expect("the log file is there");
    let directory = started
        .log_file()
        .parent()
        .map(std::fs::metadata)
        .expect("the file has a directory");
    assert_eq!(file.permissions().mode() & 0o777, 0o600);
    assert_eq!(
        directory
            .expect("the directory is there")
            .permissions()
            .mode()
            & 0o777,
        0o700
    );
}

#[test]
fn shell_007_a_file_that_a_line_fills_to_the_size_keeps_its_oldest_line() {
    let size = usize::try_from(client::LOG_FILE_BYTES).expect("the size fits");
    let started = start(Start {
        log: Some(filled(size - bytes_of_a_start())),
        ..quiet()
    });
    wait_for_start(&started);

    let held = std::fs::read(started.log_file()).expect("the log file is read");
    assert_eq!(held.len(), size);
    assert_eq!(started.log_lines()[0]["n"], 1);
}

#[test]
fn shell_007_a_line_that_would_take_the_file_past_the_size_drops_the_oldest_half() {
    let size = usize::try_from(client::LOG_FILE_BYTES).expect("the size fits");
    // Measured before this test's app starts: a test holds one started app at a time.
    let start_bytes = bytes_of_a_start();
    let before = filled(size - start_bytes + 1);
    let lines_before = before.iter().filter(|byte| **byte == b'\n').count();
    let started = start(Start {
        log: Some(before),
        ..quiet()
    });
    wait_for_start(&started);

    let held = std::fs::read(started.log_file()).expect("the log file is read");
    let lines = started.log_lines();
    assert!(
        held.len() <= size / 2 + start_bytes,
        "half of the size is left at most, and the start's lines"
    );
    assert!(
        held.len() > size / 4,
        "what goes is the oldest, and not all"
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

    let panicked = std::thread::spawn(|| panic!("a message of the code's own")).join();

    assert!(panicked.is_err());
    let line = started.wait_for_line("shell.panicked");
    assert_eq!(line["level"], "error");
    assert!(
        line["at"].as_str().is_some_and(|at| at.contains("log.rs:")),
        "{line}"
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
    let file = std::fs::read_to_string(started.log_file()).expect("the log file is read");
    assert!(!file.contains("Olivia"));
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
        3,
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
