//! The value of a lock that a panic may have poisoned, taken in one place (CODE-14).

use std::sync::{LockResult, PoisonError};

/// The value of a lock, also after a thread panicked while it held the lock.
pub trait Held<G> {
    /// What the lock holds. Where a panic poisoned the lock, that is what the thread that
    /// panicked left there, taken as it is: the doc comment of each lock that is taken this way
    /// says why that is a whole value.
    fn held(self) -> G;
}

impl<G> Held<G> for LockResult<G> {
    #[expect(
        clippy::disallowed_methods,
        reason = "the one place that takes the value of a lock that a panic poisoned (CODE-14)"
    )]
    fn held(self) -> G {
        self.unwrap_or_else(PoisonError::into_inner)
    }
}
