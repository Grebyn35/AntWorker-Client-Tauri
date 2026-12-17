//! The name of the kind of a failure that the system or a dependency gave, which is what the
//! shell's code passes on of one (ARCH-15).

use std::fmt::Debug;

/// The name of the kind of failure that an error of the system's, or of a dependency's, is. It
/// is what the shell's code passes on of such an error (ARCH-15), and what a line of the log
/// holds of it: the rest of the error's text, which may hold a path or a name, stays out
/// (SEC-11).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FailureKind(String);

impl FailureKind {
    /// The kind of `error`: the first word of its debug form, which for an enum is the
    /// variant's name.
    pub fn of(error: &impl Debug) -> Self {
        Self(
            format!("{error:?}")
                .chars()
                .take_while(char::is_ascii_alphanumeric)
                .collect(),
        )
    }

    /// The kind of the system's error code `code`, as Windows' `GetLastError`, or the `errno` of
    /// Linux and macOS, gives one: the name of the [`std::io::ErrorKind`] that the standard library
    /// reads from the code.
    pub fn of_system_code(code: i32) -> Self {
        Self::of(&std::io::Error::from_raw_os_error(code).kind())
    }

    /// The kind of `error`, a failure of getrandom's, whose debug form names its type alone: the
    /// kind of the system's error code where it holds one ([`Self::of_system_code`]), `Unsupported`
    /// where getrandom reaches no randomness of the system, and `Other` for its failures of its own.
    pub fn of_randomness(error: getrandom::Error) -> Self {
        match error.raw_os_error() {
            Some(code) => Self::of_system_code(code),
            None if error == getrandom::Error::UNSUPPORTED => {
                Self::of(&std::io::ErrorKind::Unsupported)
            }
            None => Self::of(&std::io::ErrorKind::Other),
        }
    }

    /// The kind's name.
    #[must_use]
    pub fn name(&self) -> &str {
        &self.0
    }
}
