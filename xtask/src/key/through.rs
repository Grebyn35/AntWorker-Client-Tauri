//! What setting the secrets of the key of the updates goes through (OPS-05): GitHub's command
//! line, the terminal that the person types into, and the checks of the key. A test stands in for
//! each.

use std::fs;
use std::io::Write;
use std::path::Path;
use std::process::{Command, Stdio};

/// What a secret is set to.
#[derive(Debug, Clone, Copy)]
pub enum Secret<'a> {
    /// What a file holds.
    File(&'a Path),
    /// A text.
    Text(&'a str),
}

/// GitHub's command line, as far as the tasks use it. A test stands in for it.
pub trait Hub {
    /// Whether the command line is on this machine, and signed in.
    fn signed_in(&self) -> bool;

    /// Sets the repository's secret `name` to `value`, which the command line reads from its
    /// standard input.
    ///
    /// # Errors
    ///
    /// Fails, with how the command line ended, where it sets no secret.
    fn set_secret(&self, name: &str, value: Secret<'_>) -> Result<(), String>;
}

/// What the person types, as far as the tasks ask. A test stands in for it.
pub trait Typing {
    /// Asks with `asked` for a line, the key's password or its private half, hides what the
    /// person types or pastes, and gives the line without its end.
    ///
    /// # Errors
    ///
    /// Fails where no line can be read, as where no terminal is there to type into.
    fn hidden(&self, asked: &str) -> Result<String, String>;
}

/// What setting the secrets goes through. A test stands in for each.
pub struct Through<'a> {
    /// GitHub's command line.
    pub hub: &'a dyn Hub,
    /// What the person types.
    pub typing: &'a dyn Typing,
    /// Whether a text is a private half that Tauri's signer reads ([`super::fit::reads`]).
    pub reads: &'a dyn Fn(&str) -> Result<(), String>,
    /// Whether a private half's text, with a password, fits a public half
    /// ([`super::fit::fits`]).
    pub fits: &'a dyn Fn(&str, &str, &str) -> Result<(), String>,
}

/// The terminal that the task runs in.
pub(super) struct Terminal;

impl Typing for Terminal {
    fn hidden(&self, asked: &str) -> Result<String, String> {
        rpassword::prompt_password(asked)
            .map_err(|error| format!("nothing can be read from the terminal: {error}"))
    }
}

/// The command line `gh`, run in the repository, whose remote names the repository on GitHub.
pub(super) struct Gh<'a> {
    pub(super) root: &'a Path,
}

impl Hub for Gh<'_> {
    fn signed_in(&self) -> bool {
        Command::new("gh")
            .args(["auth", "status"])
            .current_dir(self.root)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .is_ok_and(|status| status.success())
    }

    fn set_secret(&self, name: &str, value: Secret<'_>) -> Result<(), String> {
        let mut command = Command::new("gh");
        command.args(["secret", "set", name]).current_dir(self.root);
        let status = match value {
            Secret::File(file) => {
                let read =
                    fs::File::open(file).map_err(|error| format!("{}: {error}", file.display()))?;
                command
                    .stdin(Stdio::from(read))
                    .status()
                    .map_err(|error| format!("gh: {error}"))?
            }
            Secret::Text(text) => {
                let mut running = command
                    .stdin(Stdio::piped())
                    .spawn()
                    .map_err(|error| format!("gh: {error}"))?;
                // The input ends where it is dropped, at the end of this statement, before the wait.
                running
                    .stdin
                    .take()
                    .ok_or("gh: no standard input")?
                    .write_all(text.as_bytes())
                    .map_err(|error| format!("gh: {error}"))?;
                running.wait().map_err(|error| format!("gh: {error}"))?
            }
        };
        if status.success() {
            Ok(())
        } else {
            Err(format!("gh secret set ended with {status}"))
        }
    }
}
