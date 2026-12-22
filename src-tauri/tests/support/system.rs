//! What the tests of the system that the app runs on ask of its own programs.

use std::process::Command;

/// What `program` prints with `arguments`, without the end of its last line.
///
/// # Panics
///
/// Panics where the program doesn't start, fails, or prints no text in UTF-8.
pub fn printed_by(program: &str, arguments: &[&str]) -> String {
    let output = Command::new(program)
        .args(arguments)
        .output()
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
