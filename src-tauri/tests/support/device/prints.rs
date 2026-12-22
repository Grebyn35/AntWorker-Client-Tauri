//! What a test reads of the standard output of the stand-in for the device, and how it makes the
//! next write to it fail, panic or wait.

use super::TestDevice;
use crate::support::wait_for;

/// A write to the standard output that a test holds.
#[derive(PartialEq, Eq)]
pub(super) enum HeldPrint {
    /// It hasn't begun: it is the next one.
    Next,
    /// It has begun, and waits for the test to let it go.
    Begun,
}

impl TestDevice {
    /// The lines that the shell wrote to the standard output.
    pub fn printed(&self) -> Vec<String> {
        self.state().printed.clone()
    }

    /// Makes the next write to the standard output fail, and the writes after it take their
    /// lines, so that a line that is written after the failure shows.
    pub fn fail_next_print(&self) {
        self.state().prints_to_fail = 1;
    }

    /// Makes the next write to the standard output panic, with [`super::PRINT_PANIC`], on the
    /// thread that writes it, and the writes after it take their lines, so that a line that is
    /// written after the panic shows.
    pub fn panic_next_print(&self) {
        self.state().print_panics = true;
    }

    /// Holds the next write to the standard output, on the thread that writes it, until
    /// [`Self::let_print_go`].
    pub fn hold_next_print(&self) {
        self.state().held_print = Some(HeldPrint::Next);
    }

    /// Waits until the write that [`Self::hold_next_print`] holds has begun.
    pub fn wait_until_print_is_held(&self) {
        wait_for("a write to the standard output begins", || {
            (self.state().held_print == Some(HeldPrint::Begun)).then_some(())
        });
    }

    /// Lets the write go that [`Self::hold_next_print`] holds.
    pub fn let_print_go(&self) {
        self.state().held_print = None;
    }

    /// Waits, where a test holds this write to the standard output, until the test lets it go.
    pub(super) fn wait_while_print_is_held(&self) {
        {
            let mut state = self.state();
            if state.held_print.is_none() {
                return;
            }
            state.held_print = Some(HeldPrint::Begun);
        }
        wait_for("the test lets the write go", || {
            self.state().held_print.is_none().then_some(())
        });
    }
}
