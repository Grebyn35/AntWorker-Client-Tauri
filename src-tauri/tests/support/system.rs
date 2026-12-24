//! What the tests of the system that the app runs on ask of its own programs.

use std::process::Command;
use std::sync::mpsc;
use std::time::Duration;

/// How long a program of the system's may take to print what a test asks of it.
const BOUND: Duration = Duration::from_secs(60);

/// What `program` prints with `arguments`, without the end of its last line.
///
/// # Panics
///
/// Panics where the program doesn't start, doesn't end within [`BOUND`], fails, or prints no text
/// in UTF-8.
pub fn printed_by(program: &str, arguments: &[&str]) -> String {
    let (tell, told) = mpsc::channel();
    let mut command = Command::new(program);
    command.args(arguments);
    std::thread::spawn(move || tell.send(command.output()));
    let ends = format!("{program} {arguments:?} ends");
    let output = test_support::wait_for(&ends, BOUND, || told.try_recv().ok())
        .unwrap_or_else(|error| panic!("{program} starts: {error}"));
    assert!(
        output.status.success(),
        "{program} {arguments:?} ended with {}: {}",
        output.status,
        String::from_utf8_lossy(&output.stderr)
    );
    let printed = String::from_utf8(output.stdout).expect("the program prints text in UTF-8");
    printed.trim_end_matches(['\r', '\n']).to_owned()
}
