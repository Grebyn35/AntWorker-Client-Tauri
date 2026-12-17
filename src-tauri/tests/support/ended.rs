//! The app's end, once its window is destroyed, and what a test reads after it.

use std::path::PathBuf;
use std::sync::Arc;
use std::thread;

use serde_json::Value;
use tauri::{Manager, RunEvent};

use super::TestDevice;
use super::apart::Apart;
use super::app::{BOUND, Started, joined};

/// What stays of an app whose loop has ended ([`Started::end`]): the stand-in for the device, the
/// log file, and the test's share of the apps that run, which it holds until it drops this.
pub struct Ended {
    pub device: Arc<TestDevice>,
    log_file: PathBuf,
    _own: tempfile::TempDir,
    _apart: Apart,
}

impl Started {
    /// Destroys the app's window, which ends the app's loop, and waits for the loop's end, which
    /// runs on a thread of its own, within the bound.
    ///
    /// # Panics
    ///
    /// Panics where the loop doesn't end within the bound, and where the loop's thread panicked,
    /// as where the app holds no window `main`, or its window doesn't close.
    pub fn end(self) -> Ended {
        let log_file = self.log_file();
        let Self {
            app,
            device,
            _own,
            _apart,
            ..
        } = self;
        let ended = thread::spawn(move || {
            app.run(|handle, event| {
                if matches!(event, RunEvent::Ready) {
                    handle
                        .get_webview_window("main")
                        .expect("the app's window is open")
                        .destroy()
                        .expect("the window is closed");
                }
            });
        });
        joined("the app's loop ends", ended);
        Ended {
            device,
            log_file,
            _own,
            _apart,
        }
    }
}

impl Ended {
    /// Waits until the log file holds a line of `event`, and gives the first.
    pub fn wait_for_line(&self, event: &str) -> Value {
        test_support::wait_for_lines(&self.log_file, event, 1, BOUND).remove(0)
    }
}
