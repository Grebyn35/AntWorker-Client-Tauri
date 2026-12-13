//! The bound of the bytes of a batch in which the shell sends what it holds (SHELL-048).

use serde_json::{Map, Value, json};

use crate::support::Started;
use crate::support::telemetry::{LOGS, path, records, sending, sent};

/// The most bytes of a batch.
const BOUND: usize = 1_048_576;

/// How many values a line of the window's holds at most (SHELL-009).
const VALUES: usize = 8;

/// How many characters a value of a line of the window's holds at most (SHELL-009).
const CHARS: usize = 256;

/// How many lines the window gives for the batches at the bound, fewer than the 512 that the shell
/// holds (SHELL-046).
const LINES: usize = 500;

/// Sends the shell of `started` the window's line `window.long`, whose values hold as many
/// characters as `lengths` gives, in its order.
fn send_long_line(started: &Started, lengths: &[usize]) {
    let values: Map<String, Value> = lengths
        .iter()
        .enumerate()
        .map(|(at, length)| (format!("value_{at}"), json!("x".repeat(*length))))
        .collect();
    let line = json!({ "line": { "level": "info", "event": "window.long", "values": values } });
    assert_eq!(started.command("log", line), Ok(Value::Null));
}

/// Sends the shell of `started` `count` lines of [`VALUES`] values of 1 character, and gives the
/// bytes of the one batch, of the lines, that it sends once its wait has passed.
fn bytes_of_least_lines(started: &Started, count: usize) -> usize {
    for _ in 0..count {
        send_long_line(started, &[1; VALUES]);
    }
    let batches = sent(started, 1);
    assert_eq!(batches[0].path, path(LOGS));
    assert_eq!(records(&batches[0]).len(), count);
    batches[0].body.len()
}

#[test]
fn shell_048_a_batch_of_1048576_bytes_goes_as_one_and_one_of_a_byte_more_as_two() {
    for (bytes, count) in [(BOUND, 1), (BOUND + 1, 2)] {
        let started = sending();
        // From the second sending on, the shell holds the window's lines alone: a batch of one line
        // whose values hold 1 character each has `one` bytes, and each such line more adds
        // `record`, those of its record and of a comma. A line whose values hold more characters
        // adds as many more bytes.
        sent(&started, 3);
        let one = bytes_of_least_lines(&started, 1);
        let record = bytes_of_least_lines(&started, 2) - one;
        let mut more = bytes - one - (LINES - 1) * record;
        assert!(more <= LINES * VALUES * (CHARS - 1), "{more}");
        for _ in 0..LINES {
            let lengths: Vec<usize> = (0..VALUES)
                .map(|_| {
                    let added = more.min(CHARS - 1);
                    more -= added;
                    1 + added
                })
                .collect();
            send_long_line(&started, &lengths);
        }

        let batches = sent(&started, count);

        assert_eq!(batches.len(), count, "{bytes}");
        assert!(batches.iter().all(|batch| batch.path == path(LOGS)));
        let held: usize = batches.iter().map(|batch| records(batch).len()).sum();
        assert_eq!(held, LINES, "{bytes}");
        if count == 1 {
            assert_eq!(batches[0].body.len(), BOUND);
        }
        for batch in &batches {
            assert!(batch.body.len() <= BOUND, "{}", batch.body.len());
        }
    }
}
