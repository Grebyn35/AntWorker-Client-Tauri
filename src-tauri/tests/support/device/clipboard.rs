//! What a test reads of the stand-in for the system's clipboard, what it copies there as another
//! program would, and how it makes the clipboard fail.

use super::TestDevice;

/// A secret that the window copies: the key of an authenticator app's setup, as an area copies
/// it.
pub const SECRET: &str = "JBSWY3DPEHPK3PXP";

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
    /// on, which the clipboard takes first: the device then empties the clipboard of the secret,
    /// but where [`Self::fail_clears`] makes the emptying fail, forgets the secret of the copy
    /// before it, and fails the copy, as [`client::Device::copy_secret`] says.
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

    /// Makes each emptying of the clipboard fail from here on: a clearing's, and a copy's whose
    /// mark couldn't be read.
    pub fn fail_clears(&self) {
        self.state().clears_fail = true;
    }
}
