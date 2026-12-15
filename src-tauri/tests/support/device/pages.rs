//! What a test reads of the stand-in for the system's opener of addresses, and how it makes the
//! opener fail.

use super::TestDevice;

impl TestDevice {
    /// Each address that the shell gave the system's opener, in the order in which it gave them.
    pub fn opened(&self) -> Vec<String> {
        self.state().opened.clone()
    }

    /// Makes the system's opener take no address from here on.
    pub fn fail_opens(&self) {
        self.state().opens_fail = true;
    }
}
