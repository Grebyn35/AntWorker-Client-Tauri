//! The window's lines in the log: what the shell takes of a line of the window's logger.

use serde_json::{Value, json};

use crate::support::{log_so_far, quiet, start, started};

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

#[test]
fn shell_009_a_line_at_each_level_and_with_each_kind_of_character_is_taken() {
    let started = start(quiet());

    for level in ["info", "warn", "error"] {
        // An event and a name of each kind of character that the shell takes.
        let event = format!("window.{level}_2");
        let line =
            json!({ "line": { "level": level, "event": event, "values": { "kind_9.z": "v" } } });
        assert_eq!(started.command("log", line), Ok(Value::Null), "{level}");
        let written = started.wait_for_line(&event);
        assert_eq!(written["level"], level);
        assert_eq!(written["kind_9.z"], "v");
    }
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
    let started = started();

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
    // The start's two lines, the two that were taken, and the one that `log_so_far` gives the log.
    assert_eq!(
        log_so_far(&started).len(),
        5,
        "a refused line is not written"
    );
}

#[test]
fn shell_009_a_line_that_is_not_as_the_command_takes_it_is_refused() {
    let started = started();
    let refused = [
        json!({ "line": { "level": "fatal", "event": "window.error", "values": {} } }),
        json!({ "line": { "level": { "error": null }, "event": "window.error", "values": {} } }),
        json!({ "line": { "level": "info", "event": "Window Error", "values": {} } }),
        json!({ "line": { "level": "info", "event": "", "values": {} } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "time": "then" } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "half": "shell" } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "level": "info" } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "event": "e" } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "Name": "v" } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "": "v" } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": { "name": 4 } } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": [] } }),
        json!({ "line": { "level": "info", "event": "window.error", "values": {}, "more": true } }),
        json!({ "line": "window.error" }),
        json!({}),
    ];

    for line in refused {
        assert!(started.command("log", line.clone()).is_err(), "{line}");
    }
    // The start's two lines, and the one that `log_so_far` gives the log.
    assert_eq!(
        log_so_far(&started).len(),
        3,
        "a refused line is not written"
    );
}
