//! What the shell tests and the app tests share (TEST-07): the stand-in for the place that
//! serves updates, and the key that signs what it serves (TEST-03).

mod key;
mod updates;

pub use key::SigningKey;
pub use updates::{Offer, UpdatePlace};
