//! What the shell sends of what it held once it took what it held a first time: the count of what
//! the bounds dropped (SHELL-050), and the start of the points of the measures (SHELL-051).

use serde_json::Value;
use test_support::Reply;

use crate::support::telemetry::{
    LOGS, METRICS, TRACES, hold_lines, points, sending, sent, wait_for_tries, wait_for_try,
};
use crate::support::{CURRENT, current, nanos_at, send_line, session};

/// How many lines the shell holds at most (SHELL-046).
const LINES: usize = 512;

#[test]
fn shell_050_the_count_at_a_second_take_is_of_what_went_since_the_first() {
    let started = sending();
    hold_lines(&started, LINES + 1);
    sent(&started, 3);
    wait_for_try(&started, LOGS);
    for _ in 0..=LINES {
        send_line(&started, "after.taking");
    }
    started.wait_for_lines("after.taking", LINES + 1);

    sent(&started, 1);
    // The line of what went comes before the batch, whose try's line the log writes after it.
    wait_for_tries(&started, LOGS, 2);

    let lines = started.log_lines();
    let dropped: Vec<usize> = (0..lines.len())
        .filter(|at| lines[*at]["event"] == "telemetry.dropped")
        .collect();
    assert_eq!(dropped.len(), 2, "{dropped:?}");
    // From its first take to its second, the shell holds the line of what went, which the log got
    // as the shell took what it held, and each line after it but those of the tries of the batches
    // (SHELL-046): 514 lines, with the window's 513.
    let batches = [TRACES, METRICS, LOGS].map(Value::from);
    let held = lines[dropped[0]..dropped[1]]
        .iter()
        .filter(|line| !batches.contains(&line["operation"]))
        .count();
    assert_eq!(held, LINES + 2);
    let counts: Vec<&Value> = dropped.iter().map(|at| &lines[*at]["count"]).collect();
    assert_eq!(counts, ["1", "2"]);
}

#[test]
fn shell_051_a_points_start_is_that_of_the_first_try_whose_measure_the_shell_held_since_it_last_took_them()
 {
    let started = sending();
    started.device.move_clock(1_000);
    sent(&started, 3);
    // From the first take, at 1 s, the shell holds the window's line of 2 s, and then the measure of
    // the read of the session of 3 s, and it takes what it holds at 4 s. It began to hold at its
    // start, at 0 s.
    started.device.move_clock(1_000);
    send_line(&started, "before.read");
    started.device.move_clock(1_000);
    started.api.reply(CURRENT, Reply::json(200, &session()));
    started.send(current()).expect("the session is read");
    started.device.move_clock(1_000);

    let batches = sent(&started, 3);

    let points = points(&batches[1]);
    assert_eq!(points.len(), 1, "{points:?}");
    assert_eq!(points[0]["startTimeUnixNano"], nanos_at(3_000));
    assert_eq!(points[0]["timeUnixNano"], nanos_at(4_000));
}
