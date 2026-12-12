//! Whether the person consents to the sending of their telemetry, which the shell asks the area
//! that reads it for, through the composition file, so that `shell` names no area (ARCH-12,
//! ARCH-16).

use std::future::Future;
use std::pin::Pin;

/// Whether the person whose session the sender keeps consents to the sending of their telemetry.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Consent {
    /// They consent.
    Given,
    /// They don't.
    Withheld,
    /// It couldn't be read, as where the read got no answer.
    Unread,
}

impl Consent {
    /// The answer's name, as a line of the log holds it: `given`, `withheld` or `unread`.
    #[must_use]
    pub const fn name(self) -> &'static str {
        match self {
            Self::Given => "given",
            Self::Withheld => "withheld",
            Self::Unread => "unread",
        }
    }
}

/// The answer that the shell asks for whether the person consents (SHELL-049).
pub trait Consents: Send + Sync {
    /// Whether the person whose session the sender keeps consents, as the API answers it.
    fn consent(&self) -> Pin<Box<dyn Future<Output = Consent> + Send + '_>>;
}
