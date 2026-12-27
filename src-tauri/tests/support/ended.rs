//! The app's end, once its window is destroyed, and what a test reads after it.

use std::path::PathBuf;
use std::sync::{Arc, mpsc};
use std::thread;

use serde_json::Value;
use tauri::test::MockRuntime;
use tauri::{Manager, RunEvent, WebviewWindow};
use test_support::StandInApi;

use super::TestDevice;
use super::apart::Apart;
use super::app::{BOUND, Started, joined};

/// What stays of an app whose loop has ended ([`Started::end`]): the stand-in API, the stand-in for
/// the device, the log file, and the test's share of the apps that run, which it holds until it drops this.
pub struct Ended {
    pub api: StandInApi,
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
        self.end_after(|_| ()).0
    }

    /// Ends the app as [`Self::end`] does, once `held` has run on the thread of the app's loop,
    /// with the app's window, and gives what `held` gave too. That thread is the app's main one
    /// from then on, and does what it is asked to do only once `held` has given.
    ///
    /// # Panics
    ///
    /// Panics where [`Self::end`] does, and where `held` panics or doesn't give within the bound.
    pub fn end_after<T: Send + 'static>(
        self,
        held: impl FnOnce(&WebviewWindow<MockRuntime>) -> T + Send + 'static,
    ) -> (Ended, T) {
        let log_file = self.log_file();
        let Self {
            app,
            api,
            device,
            _own,
            _apart,
            ..
        } = self;
        let (gave, given) = mpsc::channel();
        let mut held = Some(held);
        let ended = thread::spawn(move || {
            app.run(move |handle, event| {
                if matches!(event, RunEvent::Ready) {
                    let window = handle
                        .get_webview_window("main")
                        .expect("the app's window is open");
                    let held = held.take().expect("the loop is ready once");
                    gave.send(held(&window)).expect("the test takes it");
                    window.destroy().expect("the window is closed");
                }
            });
        });
        joined("the app's loop ends", ended);
        let ended = Ended {
            api,
            device,
            log_file,
            _own,
            _apart,
        };
        (ended, given.recv().expect("the loop was ready"))
    }
}

impl Ended {
    /// The lines of `event` that the log file holds, among them each that the shell gave the log before
    /// the app's loop ended.
    pub fn lines(&self, event: &str) -> Vec<Value> {
        let lines = test_support::log_lines(&self.log_file).into_iter();
        lines.filter(|line| line["event"] == event).collect()
    }

    /// Waits until the log file holds a line of `event`, and gives the first.
    pub fn wait_for_line(&self, event: &str) -> Value {
        test_support::wait_for_lines(&self.log_file, event, 1, BOUND).remove(0)
    }
}
