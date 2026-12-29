//! What a test reads of the stand-in for the system's opener of addresses, and how it makes the
//! opener fail.

use super::TestDevice;

impl TestDevice {
    /// Each address that the shell gave the system's opener, in the order in which it gave them.
    pub fn opened(&self) -> Vec<String> {
        self.state().opened.clone()
    }

    /// Holds each address that the shell gives the system's opener from here on, once [`Self::opened`] gives it.
    pub fn hold_opens(&self) {
        self.hold(|state| &mut state.openings);
    }

    /// Lets the opener take the address that has been held the longest.
    pub fn let_an_open_go(&self) {
        self.let_one_go(|state| &mut state.openings);
    }

    /// Makes the system's opener take no address from here on.
    pub fn fail_opens(&self) {
        self.state().opens_fail = true;
    }
}
