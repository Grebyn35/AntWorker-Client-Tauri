//! What the shell leaves behind on the stand-in device as it installs an update or opens the app
//! again, either of which may end the process.

use serde_json::{Value, json};

use super::TestDevice;
use crate::support::{Started, command_in, joined, wait_for};

/// What the device held at such a moment.
#[derive(Clone)]
pub struct Left {
    /// How many secrets a clearing had emptied the clipboard of.
    pub cleared: usize,
    /// The text of the log file.
    pub log: String,
}

impl TestDevice {
    /// What the device holds now.
    #[expect(
        clippy::disallowed_methods,
        reason = "the shell opens the app again, and installs, where the async runtime puts blocking work (CODE-07)"
    )]
    pub(super) fn left(&self) -> Left {
        Left {
            cleared: self.cleared().len(),
            log: std::fs::read_to_string(self.log_dir.join(client::LOG_FILE))
                .expect("the log file is read"),
        }
    }

    /// Makes each install from here on fail.
    pub fn fail_installs(&self) {
        self.state().install_fails = true;
    }

    /// Holds each install, and each opening of the app again, from here on, until
    /// [`Self::let_an_ending_go`].
    pub fn hold_endings(&self) {
        self.hold(|state| &mut state.endings);
    }

    /// Waits until `count` installs and openings of the app again in all have been held.
    pub fn wait_until_endings_are_held(&self, count: usize) {
        self.wait_until_held(|state| &mut state.endings, count);
    }

    /// Lets the install, or the opening of the app again, that has been held the longest go on.
    pub fn let_an_ending_go(&self) {
        self.let_one_go(|state| &mut state.endings);
    }

    /// The version and the package of each update that the shell gave to install.
    pub fn installs(&self) -> Vec<(String, Vec<u8>)> {
        self.state().installs.clone()
    }

    /// What the device held as the shell began each install, in the order of the installs.
    pub fn left_at_installs(&self) -> Vec<Left> {
        self.state().left_at_installs.clone()
    }

    /// What the device held as the shell opened the app again, each time that this didn't panic.
    pub fn left_at_restarts(&self) -> Vec<Left> {
        self.state().restarts.clone()
    }

    /// How many times the shell opened the app again, each opening that panicked left out.
    pub fn restarts(&self) -> usize {
        self.state().restarts.len()
    }

    /// Makes the next opening of the app again panic, on the thread that asks for it.
    pub fn panic_next_restart(&self) {
        self.state().restart_panics = true;
    }
}

/// Sends the shell the command `name`, which empties the clipboard before it does the rest, while
/// the log's writer is held at the next line, until the clipboard is empty and another command was
/// answered since. So the lines of the log are not in the file yet as the shell goes on, unless it
/// waits for them. Gives the answer.
pub fn command_while_the_log_waits(started: &Started, name: &'static str) -> Result<Value, Value> {
    let clearings = started.device.clearings();
    let window = started.window();
    started.device.hold_next_print();
    let asked =
        std::thread::spawn(move || command_in(&window, &format!("plugin:shell|{name}"), json!({})));
    wait_for("the shell clears the clipboard", || {
        (started.device.clearings() > clearings).then_some(())
    });
    let version = started.command("version", json!({}));
    started.device.let_print_go();
    assert!(version.is_ok(), "{version:?}");
    joined("the command is answered", asked)
}
