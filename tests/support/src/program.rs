//! The end of a program of the system's that a test runs, which a test waits for within a bound
//! (TEST-05).

use std::io;
use std::process::{Command, Output};
use std::sync::mpsc;
use std::thread;
use std::time::Duration;

use crate::wait_for;

/// How long a program of the system's may take to end.
pub const PROGRAM_BOUND: Duration = Duration::from_secs(60);

/// Runs `command`, and gives its status and what it printed, once it has ended.
///
/// # Errors
///
/// Fails where the program doesn't start.
///
/// # Panics
///
/// Panics, naming the program and its arguments, where it doesn't end within [`PROGRAM_BOUND`].
pub fn output_of(mut command: Command) -> io::Result<Output> {
    let ends = format!("{command:?} ends");
    let (tell, told) = mpsc::channel();
    thread::spawn(move || tell.send(command.output()));
    wait_for(&ends, PROGRAM_BOUND, || told.try_recv().ok())
}
