//! The tests' one wait (TEST-05): a test waits for what it expects, within a bound.

use std::thread;
use std::time::{Duration, Instant};

/// How long a wait pauses between two looks.
const PAUSE: Duration = Duration::from_millis(10);

/// Looks until `look` gives something, and gives it, or nothing once `bound` has passed.
#[expect(
    clippy::disallowed_methods,
    reason = "the tests' one read of a clock and their one pause: the bound of a wait for what a test expects, and the time between two looks (TEST-05)"
)]
pub fn try_for<T>(bound: Duration, mut look: impl FnMut() -> Option<T>) -> Option<T> {
    let until = Instant::now() + bound;
    loop {
        if let Some(found) = look() {
            return Some(found);
        }
        if Instant::now() >= until {
            return None;
        }
        thread::sleep(PAUSE);
    }
}

/// Waits until `look` gives something, and gives it.
///
/// # Panics
///
/// Panics, naming `what`, where `look` gives nothing within `bound`.
pub fn wait_for<T>(what: &str, bound: Duration, look: impl FnMut() -> Option<T>) -> T {
    try_for(bound, look).unwrap_or_else(|| panic!("waited for: {what}"))
}
