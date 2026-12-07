//! A failure that a check reports.

use std::fmt;

/// One failure of a check: the file that it is in, the line where one is known, and what is
/// wrong. It reads `path:line: message`, or `path: message` without a line.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Failure {
    /// The file, relative to the repository's root, with `/` between its parts on every system.
    pub path: String,
    /// The line, counted from 1.
    pub line: Option<usize>,
    pub message: String,
}

impl Failure {
    /// A failure at `line` of the file at `path`.
    pub fn at(path: &str, line: usize, message: impl Into<String>) -> Self {
        Self {
            path: path.to_owned(),
            line: Some(line),
            message: message.into(),
        }
    }

    /// A failure of the file at `path` as a whole.
    pub fn file(path: &str, message: impl Into<String>) -> Self {
        Self {
            path: path.to_owned(),
            line: None,
            message: message.into(),
        }
    }
}

impl fmt::Display for Failure {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self.line {
            Some(line) => write!(f, "{}:{line}: {}", self.path, self.message),
            None => write!(f, "{}: {}", self.path, self.message),
        }
    }
}
