//! What the shell tests and the app tests share (TEST-07): the stand-in for the place that
//! serves updates, the key that signs what it serves (TEST-03), which the tests of the checks use
//! too, the reading of the log file, and the tests' one wait (TEST-05).

mod key;
mod log;
mod updates;
mod wait;

pub use key::SigningKey;
pub use log::{log_lines, wait_for_lines};
pub use updates::{Offer, UpdatePlace};
pub use wait::{try_for, wait_for};
