//! What the shell tests and the app tests share (TEST-07): the stand-in for the place that
//! serves updates, the key that signs what it serves (TEST-03), and the tests' one wait (TEST-05).

mod key;
mod updates;
mod wait;

pub use key::SigningKey;
pub use updates::{Offer, UpdatePlace};
pub use wait::{try_for, wait_for};
