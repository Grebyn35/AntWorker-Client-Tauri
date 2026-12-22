//! What a test reads of the stand-in for the system's clipboard, and of the lines of the log that
//! the shell's clearings of it give, what it copies there as the window and as another program
//! would, and how it makes the clipboard fail.

use serde_json::{Value, json};

use super::TestDevice;
use crate::support::Started;

/// A secret that the window copies: the key of an authenticator app's setup, as an area copies
/// it.
pub const SECRET: &str = "JBSWY3DPEHPK3PXP";

/// Has the shell of `started` copy [`SECRET`] as a secret, as the window asks it to.
///
/// # Panics
///
/// Panics where the copy fails.
pub fn copy_a_secret(started: &Started) {
    started
        .command("copy_secret", json!({ "text": SECRET }))
        .expect("the secret is copied");
}

/// Fails where `line`, a line `clipboard.cleared`, is not the shell's at `info`, or holds
/// [`SECRET`] (SHELL-071).
pub fn assert_cleared_line(line: &Value) {
    assert_eq!(line["level"], "info");
    assert_eq!(line["half"], "shell");
    assert!(!line.to_string().contains(SECRET), "{line}");
}

/// Fails where `line`, a line `clipboard.uncleared`, is not the shell's at `error` with the kind of
/// the stand-in's failure, or holds [`SECRET`] (SHELL-071).
pub fn assert_uncleared_line(line: &Value) {
    assert_eq!(line["level"], "error");
    assert_eq!(line["half"], "shell");
    assert_eq!(line["kind"], "TestFailure");
    assert!(!line.to_string().contains(SECRET), "{line}");
}

impl TestDevice {
    /// Each text that the shell put on the clipboard, in the order in which it put them.
    pub fn copied(&self) -> Vec<String> {
        self.state().copied.clone()
    }

    /// Makes each copy to the clipboard fail from here on.
    pub fn fail_copies(&self) {
        self.state().copies_fail = true;
    }

    /// Makes the mark of the clipboard's changes unreadable after each copy of a secret from here
    /// on, which the clipboard takes first: the device then forgets the secret of the copy before
    /// it, empties the clipboard of the secret where [`Self::fail_clears`] doesn't make the
    /// emptying fail, and fails the copy, as [`client::Device::copy_secret`] says.
    pub fn fail_marks(&self) {
        self.state().marks_fail = true;
    }

    /// Copies something to the clipboard, as another program of the person's would.
    pub fn copy_elsewhere(&self) {
        self.state().copied_since = true;
    }

    /// Each secret that a clearing emptied the clipboard of, in the order of the clearings.
    pub fn cleared(&self) -> Vec<String> {
        self.state().cleared.clone()
    }

    /// Each secret that a copy of it whose mark couldn't be read emptied the clipboard of, in the
    /// order of the copies ([`Self::fail_marks`]).
    pub fn emptied(&self) -> Vec<String> {
        self.state().emptied.clone()
    }

    /// How many clearings of the clipboard the shell asked for.
    pub fn clearings(&self) -> usize {
        self.state().clearings
    }

    /// How many secrets a clearing had emptied the clipboard of as the shell began each install,
    /// in the order of the installs.
    pub fn cleared_at_installs(&self) -> Vec<usize> {
        self.state().cleared_at_installs.clone()
    }

    /// How many secrets the clipboard was cleared of as the shell opened the app again, each time.
    pub fn cleared_at_restarts(&self) -> Vec<usize> {
        self.state().cleared_at_restarts.clone()
    }

    /// Makes each emptying of the clipboard fail from here on: a clearing's, and a copy's whose
    /// mark couldn't be read.
    pub fn fail_clears(&self) {
        self.state().clears_fail = true;
    }
}
