//! A hold of what the shell does on the stand-in device: each time, it waits until the test lets it
//! go on, in the order in which they came.

use super::{State, TestDevice};
use crate::support::wait_for;

/// A hold, which is off until a test turns it on.
#[derive(Default)]
pub(super) struct Hold {
    is_on: bool,
    /// How many have waited so.
    held: usize,
    /// How many of them the test let go on.
    let_go: usize,
}

/// The hold of a device's state that a call means.
type Of = fn(&mut State) -> &mut Hold;

impl TestDevice {
    /// Holds from here on what waits in the hold `of`.
    pub(super) fn hold(&self, of: Of) {
        of(&mut self.state()).is_on = true;
    }

    /// Waits until the test lets this go on, where the hold `of` is on.
    pub(super) fn waits_in(&self, of: Of) {
        let held = {
            let mut state = self.state();
            let hold = of(&mut state);
            hold.held += usize::from(hold.is_on);
            hold.is_on.then_some(hold.held)
        };
        let Some(held) = held else {
            return;
        };
        wait_for("the test lets what it holds go on", || {
            (of(&mut self.state()).let_go >= held).then_some(())
        });
    }

    /// Waits until `count` in all have been held in the hold `of`.
    pub(super) fn wait_until_held(&self, of: Of, count: usize) {
        wait_for(&format!("{count} are held"), || {
            (of(&mut self.state()).held >= count).then_some(())
        });
    }

    /// Lets the one that has been held the longest in the hold `of` go on.
    pub(super) fn let_one_go(&self, of: Of) {
        of(&mut self.state()).let_go += 1;
    }
}
