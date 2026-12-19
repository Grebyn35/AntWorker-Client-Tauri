//! How much a line of the log says to worry, which a line of the window gives as a text
//! (SHELL-009).

use serde::Deserialize;

/// How much a line says to worry. A line of the window gives it as the text `info`, `warn` or
/// `error`, and nothing else, such as an object that names one of them (SHELL-009).
#[derive(Clone, Copy, Deserialize)]
#[serde(try_from = "String")]
pub enum Level {
    Info,
    Warn,
    Error,
}

impl TryFrom<String> for Level {
    type Error = &'static str;

    fn try_from(text: String) -> Result<Self, &'static str> {
        match text.as_str() {
            "info" => Ok(Self::Info),
            "warn" => Ok(Self::Warn),
            "error" => Ok(Self::Error),
            _ => Err("a level is `info`, `warn` or `error`"),
        }
    }
}

impl Level {
    /// The level's name, as a line writes it.
    pub const fn name(self) -> &'static str {
        match self {
            Self::Info => "info",
            Self::Warn => "warn",
            Self::Error => "error",
        }
    }
}
