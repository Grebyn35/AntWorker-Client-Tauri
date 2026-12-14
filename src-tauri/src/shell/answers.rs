//! The answers to the general refusals that the sender asks an area for, or tells it of, which the
//! shell's composition file gives the sender as the app starts, so that `shell` names no area that
//! answers a refusal (ADR-0034, ARCH-12, ARCH-16).

use std::future::Future;
use std::pin::Pin;

use super::sender::SendFailure;

/// The session's tokens at one change of them, which the sender gives each change, so that the
/// tokens that a try carried and those that the sender keeps are compared without a token.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Stamp {
    /// How many times the tokens had changed, with this change, which tells it from each other.
    pub(super) change: u64,
    /// How many of those changes left the sender with no tokens.
    pub(super) nones: u64,
}

impl Stamp {
    /// Whether the sender kept no tokens at a time between the tokens of `earlier` and these,
    /// which tells tokens that came after a time with none from tokens that replaced others with
    /// no time between, as a refresh's do, where only the newest stamp is read (STARTUP-013).
    pub const fn kept_none_since(self, earlier: Self) -> bool {
        self.nones != earlier.nones
    }
}

/// A general refusal that the sender asks for an answer to (SHELL-044, SHELL-045).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Asked {
    /// `request.access_token_expired`.
    AccessTokenExpired,
    /// `request.unauthenticated`.
    Unauthenticated,
}

impl Asked {
    /// The refusal's code.
    #[must_use]
    pub const fn code(self) -> &'static str {
        match self {
            Self::AccessTokenExpired => "request.access_token_expired",
            Self::Unauthenticated => "request.unauthenticated",
        }
    }

    /// The refusal of `code`, where it is one that the sender asks for an answer to.
    pub(super) fn of(code: &str) -> Option<Self> {
        [Self::AccessTokenExpired, Self::Unauthenticated]
            .into_iter()
            .find(|asked| asked.code() == code)
    }
}

/// A general refusal that the sender tells an area of, which answers it by itself, after which the
/// request ends as answered (SHELL-055).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Told {
    /// `request.email_unverified`.
    EmailUnverified,
    /// `request.second_factor_setup_required`.
    SecondFactorSetupRequired,
    /// `request.feature_disabled`.
    FeatureDisabled,
}

impl Told {
    /// The refusal's code.
    #[must_use]
    pub const fn code(self) -> &'static str {
        match self {
            Self::EmailUnverified => "request.email_unverified",
            Self::SecondFactorSetupRequired => "request.second_factor_setup_required",
            Self::FeatureDisabled => "request.feature_disabled",
        }
    }

    /// The refusal of `code`, where it is one that the sender tells an area of.
    pub(super) fn of(code: &str) -> Option<Self> {
        [
            Self::EmailUnverified,
            Self::SecondFactorSetupRequired,
            Self::FeatureDisabled,
        ]
        .into_iter()
        .find(|told| told.code() == code)
    }
}

/// How an area answered a refusal, which says how the request goes on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Answer {
    /// The sender keeps other tokens than those that the refused try carried, as after a
    /// refresh, so the request is sent again with them (SHELL-045).
    Renewed,
    /// The session has ended, so the request ends as answered.
    Ended,
    /// The answer failed with the failure, and the session keeps its tokens, so the request ends
    /// with that failure, as where a refresh got no answer (STARTUP-006).
    Failed(SendFailure),
}

/// The answers that the sender asks for, and the refusals that it tells of (ADR-0034).
pub trait Answers: Send + Sync {
    /// Answers `asked`, which refused a try that carried the access token of the tokens of
    /// `carried`, which the sender kept when the refusal came.
    fn answer(
        &self,
        asked: Asked,
        carried: Stamp,
    ) -> Pin<Box<dyn Future<Output = Answer> + Send + '_>>;

    /// Tells the area of `told`, which refused a try of a request (SHELL-055).
    fn tell(&self, told: Told);
}
