//! What a test does with the waits of the stand-in for the device: the waits that the shell is
//! in and began, their ends, which the test makes, and the clock, which it moves.

use std::sync::MutexGuard;
use std::sync::atomic::Ordering;
use std::time::Duration;

use super::{State, TestDevice};
use crate::support::wait_for;

impl TestDevice {
    /// Each wait that the shell is in, in the order in which it began: those that it has dropped
    /// are gone.
    fn live_waits(&self) -> MutexGuard<'_, State> {
        let mut state = self.state();
        state.waits.retain(|(_, ends)| !ends.is_closed());
        state
    }

    /// Waits until the shell waits for a length of time, and gives the length of the first wait
    /// that it is in.
    pub fn wait_until_shell_waits(&self) -> Duration {
        wait_for("the shell waits for a length of time", || {
            self.live_waits().waits.first().map(|(time, _)| *time)
        })
    }

    /// How many waits for a length of time the shell is in.
    pub fn waits(&self) -> usize {
        self.live_waits().waits.len()
    }

    /// How many waits of `length` the shell is in.
    pub fn waits_of(&self, length: Duration) -> usize {
        let state = self.live_waits();
        state
            .waits
            .iter()
            .filter(|(time, _)| *time == length)
            .count()
    }

    /// Waits until the shell is in `count` waits of none of the lengths of `but`, and gives the
    /// length of the one of them that began last.
    pub fn wait_until_shell_is_in_waits_but(&self, count: usize, but: &[Duration]) -> Duration {
        wait_for(&format!("the shell is in {count} waits"), || {
            let state = self.live_waits();
            let others: Vec<Duration> = state
                .waits
                .iter()
                .map(|(time, _)| *time)
                .filter(|time| !but.contains(time))
                .collect();
            (others.len() >= count)
                .then(|| others.last().copied())
                .flatten()
        })
    }

    /// The length of each wait that the shell is in, but of the lengths of `but`, in the order in
    /// which it began them.
    pub fn wait_lengths_but(&self, but: &[Duration]) -> Vec<Duration> {
        let state = self.live_waits();
        let lengths = state.waits.iter().map(|(time, _)| *time);
        lengths.filter(|time| !but.contains(time)).collect()
    }

    /// Ends the wait of none of the lengths of `but` that the shell began last, of those that it is
    /// in.
    ///
    /// # Panics
    ///
    /// Panics as [`Self::pass_the_wait`] does.
    pub fn pass_the_last_wait_but(&self, but: &[Duration]) {
        let last = {
            let mut state = self.live_waits();
            let at = state
                .waits
                .iter()
                .rposition(|(time, _)| !but.contains(time));
            at.map(|at| state.waits.remove(at))
        };
        let (_, ends) = last.expect("the shell is in a wait");
        ends.send(()).expect("the shell still waits");
    }

    /// Waits until the shell is in a wait of `length`.
    pub fn wait_until_shell_waits_for(&self, length: Duration) {
        wait_for(&format!("the shell waits for {length:?}"), || {
            let state = self.live_waits();
            state
                .waits
                .iter()
                .any(|(time, _)| *time == length)
                .then_some(())
        });
    }

    /// Ends the first wait of `length` that the shell is in.
    ///
    /// # Panics
    ///
    /// Panics as [`Self::pass_the_wait`] does, where the shell is in no wait of `length`.
    pub fn pass_the_wait_of(&self, length: Duration) {
        let first = {
            let mut state = self.live_waits();
            let at = state.waits.iter().position(|(time, _)| *time == length);
            at.map(|at| state.waits.remove(at))
        };
        let (_, ends) = first.expect("the shell is in a wait of the length");
        ends.send(()).expect("the shell still waits");
    }

    /// Waits until the shell is in a wait of `length`, and ends the first that it is in.
    ///
    /// # Panics
    ///
    /// Panics where the shell is in no wait of `length` within the bound.
    pub fn pass_the_next_wait_of(&self, length: Duration) {
        self.wait_until_shell_waits_for(length);
        self.pass_the_wait_of(length);
    }

    /// Ends the last wait of `length` that the shell began, of those that it is in.
    ///
    /// # Panics
    ///
    /// Panics as [`Self::pass_the_wait`] does, where the shell is in no wait of `length`.
    pub fn pass_the_last_wait_of(&self, length: Duration) {
        let last = {
            let mut state = self.live_waits();
            let at = state.waits.iter().rposition(|(time, _)| *time == length);
            at.map(|at| state.waits.remove(at))
        };
        let (_, ends) = last.expect("the shell is in a wait of the length");
        ends.send(()).expect("the shell still waits");
    }

    /// How many waits of `length` the shell began.
    pub fn waits_begun(&self, length: Duration) -> usize {
        self.state()
            .begun
            .iter()
            .filter(|begun| **begun == length)
            .count()
    }

    /// How many times the shell read the device's clock first after a wait of the device's that
    /// the test ended took its end, on the thread on which it took it, with no other device's wait
    /// ending there between: the code that waited reads the clock so where it reads it before it
    /// waits for anything else. A read on another thread, and each read after the first since the
    /// wait's end, count for none.
    pub fn clock_reads_after_waits(&self) -> usize {
        self.clock_reads.load(Ordering::SeqCst)
    }

    /// Moves the clock `milliseconds` further, and ends no wait.
    pub fn move_clock(&self, milliseconds: u64) {
        self.moved.fetch_add(milliseconds, Ordering::SeqCst);
    }

    /// Ends the first wait that the shell is in.
    ///
    /// # Panics
    ///
    /// Panics where the shell is in no wait, or has ended the wait. It panics where it holds no
    /// lock of the device's, since the shell's hook of a panic waits for the log to write the
    /// panic's line, which a print to the device's standard output takes that lock for.
    pub fn pass_the_wait(&self) {
        let first = {
            let mut state = self.live_waits();
            (!state.waits.is_empty()).then(|| state.waits.remove(0))
        };
        let (_, ends) = first.expect("the shell is in a wait");
        ends.send(()).expect("the shell still waits");
    }
}
