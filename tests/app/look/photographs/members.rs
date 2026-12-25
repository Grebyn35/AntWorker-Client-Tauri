//! The screens of `members`.

use app_support::members_shown;

use super::Screen;

/// The area's screens.
pub const SCREENS: &[Screen] = &[("members", members_shown)];
