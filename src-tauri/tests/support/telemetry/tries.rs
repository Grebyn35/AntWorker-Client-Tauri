//! A read of the session in several tries, for the tests of what the telemetry says of each, and
//! the shell's wait before a further try of a request.

use std::time::Duration;

use serde_json::Value;
use test_support::Reply;

use super::{SEND_EVERY, path, sending};
use crate::support::{
    ANSWER_WAIT, CURRENT, REFRESH_WAIT, STREAM_FIRST_FRAME_WAIT, Started, current, joined,
    overloaded, send_aside, session, wait_for,
};

/// An app that [`sending`] started, which read the session in two tries: the stand-in turned the
/// first away with `request.overloaded`, and answered the second with the session.
pub fn session_read_in_two_tries() -> Started {
    let started = sending();
    let tries = [(overloaded(), 0), (Reply::json(200, &session()), 0)];
    session_read_in_timed_tries(&started, &tries, 0).expect("the second try succeeds");
    started
}

/// Reads the session of `started`, an app that [`sending`] started, in a try for each of `tries`,
/// whose answer, the reply beside it, the stand-in holds while the device's clock moves the
/// milliseconds beside it, and gives what the read ended with. Before each try after the first,
/// the clock moves `between` milliseconds during the shell's wait before it
/// ([`pass_the_wait_before_a_further_try`]).
///
/// # Panics
///
/// Panics where `tries` holds more than 3, the tries of a request at most (SHELL-036), and where
/// the shell doesn't make each try within the bound.
pub fn session_read_in_timed_tries(
    started: &Started,
    tries: &[(Reply, u64)],
    between: u64,
) -> Result<Value, Value> {
    assert!(tries.len() <= 3, "a read in 3 tries at most (SHELL-036)");
    let before = session_reads(started);
    let replies = tries
        .iter()
        .map(|(reply, _)| reply.clone().held())
        .collect();
    started.api.replies(CURRENT, replies);
    let request = send_aside(started, current());
    for (at, (_, milliseconds)) in tries.iter().enumerate() {
        if at > 0 {
            pass_the_wait_before_a_further_try(started, between);
        }
        wait_for("the stand-in holds the try", || {
            (session_reads(started) > before + at).then_some(())
        });
        started.device.move_clock(*milliseconds);
        started.api.release();
    }
    joined("the request ends", request)
}

/// How many reads of the session the stand-in of `started` took.
fn session_reads(started: &Started) -> usize {
    started
        .api
        .requests()
        .iter()
        .filter(|request| request.path == path(CURRENT))
        .count()
}

/// The waits that the shell may be in beside its wait before a further try of a request: the
/// stream's for its first frame, the telemetry's to send, the request's 30 seconds, and
/// `startup`'s of [`REFRESH_WAIT`], which a session's time left begins (STARTUP-011).
const BESIDE_A_FURTHER_TRY: [Duration; 4] = [
    STREAM_FIRST_FRAME_WAIT,
    SEND_EVERY,
    ANSWER_WAIT,
    REFRESH_WAIT,
];

/// Waits until the shell of `started` waits before a further try of a request: in a wait that is
/// none of [`BESIDE_A_FURTHER_TRY`].
pub fn wait_before_a_further_try(started: &Started) {
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &BESIDE_A_FURTHER_TRY);
}

/// Waits until the shell of `started` waits before a further try of a request
/// ([`wait_before_a_further_try`]), moves the device's clock `milliseconds` further, and ends that
/// wait.
pub fn pass_the_wait_before_a_further_try(started: &Started, milliseconds: u64) {
    wait_before_a_further_try(started);
    started.device.move_clock(milliseconds);
    started.device.pass_the_last_wait_but(&BESIDE_A_FURTHER_TRY);
}
