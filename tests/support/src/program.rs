//! The end of a program of the system's that a test runs, which a test waits for within a bound
//! (TEST-05).

use std::io;
use std::process::{Command, ExitStatus, Output};
use std::sync::mpsc;
use std::thread;
use std::time::Duration;

use crate::{try_for, wait_for};

/// How long a program of the system's may take to end.
pub const PROGRAM_BOUND: Duration = Duration::from_secs(60);

/// How long a program that copies or unpacks a whole app may take to end, such as an installer, the
/// removal of an app that one installed, or the mount of a disk image.
pub const INSTALLER_BOUND: Duration = Duration::from_secs(300);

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

/// Runs `command`, which prints where the test does, and gives its status once it has ended, or
/// `None` where it doesn't start or doesn't end within `bound`: for a program whose answer a test
/// leaves as it ends, which panics for nothing, and for one that starts another, which a wait for
/// all that is printed would wait for too.
#[must_use]
pub fn status_within(mut command: Command, bound: Duration) -> Option<ExitStatus> {
    let (tell, told) = mpsc::channel();
    thread::spawn(move || tell.send(command.status()));
    try_for(bound, || told.try_recv().ok())?.ok()
}
