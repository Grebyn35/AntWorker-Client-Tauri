//! The app as `just dev` runs it from the working tree, with the window served by a
//! development server.

use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc::{Receiver, TryRecvError, channel};
use std::time::Duration;

use serde_json::Value;

use crate::app::{end_with_what_it_started, no_session_bus, repository, start_apart};
use crate::display::Display;

/// How long the task may take before the app's log names its start: it builds the shell first,
/// which on a machine that has built nothing yet is most of this.
const BOUND: Duration = Duration::from_secs(45 * 60);

/// `just dev`, started, which ends with everything that it started when this is dropped.
pub struct Dev {
    process: Child,
    lines: Receiver<String>,
    seen: Vec<String>,
    _display: Display,
    _data: tempfile::TempDir,
}

impl Dev {
    /// Starts `just dev` in the repository, on a display. On Linux the app keeps its log file
    /// in a directory of the test's own, and reaches no session bus.
    ///
    /// # Panics
    ///
    /// Panics where `just` doesn't start.
    #[must_use]
    pub fn start() -> Self {
        let display = Display::open();
        let data = tempfile::tempdir().expect("the system gives a temporary directory");
        let mut command = Command::new("just");
        command
            .arg("dev")
            .current_dir(repository())
            .envs(display.env.iter().cloned())
            .env("XDG_DATA_HOME", data.path())
            .stdout(Stdio::piped());
        if cfg!(target_os = "linux") {
            command.envs([no_session_bus(data.path())]);
        }
        let mut process = start_apart(&mut command).expect("`just dev` starts");
        let output = process.stdout.take().expect("the task's output is piped");
        let (send, lines) = channel();
        std::thread::spawn(move || {
            for line in BufReader::new(output).lines().map_while(Result::ok) {
                if send.send(line).is_err() {
                    break;
                }
            }
        });
        Self {
            process,
            lines,
            seen: Vec::new(),
            _display: display,
            _data: data,
        }
    }

    /// Waits until the task's standard output holds a line of the app's log whose event is
    /// `event`, and gives the line.
    ///
    /// # Panics
    ///
    /// Panics, with what the task wrote, where the task ends or the bound passes first.
    pub fn wait_for_event(&mut self, event: &str) -> Value {
        // The line, or nothing once the task has ended.
        let found = test_support::try_for(BOUND, || {
            loop {
                match self.lines.try_recv() {
                    Ok(line) => {
                        let read = serde_json::from_str::<Value>(&line).ok();
                        self.seen.push(line);
                        if let Some(read) = read.filter(|read| read["event"] == event) {
                            return Some(Some(read));
                        }
                    }
                    Err(TryRecvError::Empty) => return None,
                    Err(TryRecvError::Disconnected) => return Some(None),
                }
            }
        });
        match found {
            Some(Some(line)) => line,
            Some(None) => panic!(
                "the task ended with no line of {event}; it wrote:\n{}",
                self.seen.join("\n")
            ),
            None => panic!(
                "no line of {event} within the bound; the task wrote:\n{}",
                self.seen.join("\n")
            ),
        }
    }
}

impl Drop for Dev {
    fn drop(&mut self) {
        end_with_what_it_started(&mut self.process);
    }
}

/// The port of `localhost` at which the development server that `just dev` starts answers, as
/// the app's settings name it.
///
/// # Panics
///
/// Panics where the settings give no such address.
#[must_use]
pub fn dev_server_port() -> u16 {
    crate::app::settings()["build"]["devUrl"]
        .as_str()
        .and_then(|address| address.strip_prefix("http://localhost:"))
        .and_then(|port| port.parse().ok())
        .expect("the app's settings name a development server on localhost")
}
