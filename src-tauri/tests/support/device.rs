//! The stand-in for the device (TEST-03): a directory of its own for the log, a clock that the
//! test moves, and an installer that installs nothing and records what it was given.

use std::future::Future;
use std::io;
use std::path::PathBuf;
use std::pin::Pin;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use client::Device;
use tauri::Env;
use tauri_plugin_updater::Update;
use tokio::sync::oneshot;

/// What a test sets of the device before the app starts.
pub struct TestDevice {
    log_dir: PathBuf,
    installed: bool,
    state: Mutex<State>,
}

#[derive(Default)]
struct State {
    printed: Vec<String>,
    /// Each wait that the shell is in: its length, and what ends it.
    waits: Vec<(Duration, oneshot::Sender<()>)>,
    /// The version and the package of each update that the shell gave to install.
    installs: Vec<(String, Vec<u8>)>,
    install_fails: bool,
    restarts: usize,
}

impl TestDevice {
    /// A device whose log is in `log_dir`, and on which an installer put the app or didn't.
    pub fn new(log_dir: PathBuf, installed: bool) -> Arc<Self> {
        Arc::new(Self {
            log_dir,
            installed,
            state: Mutex::default(),
        })
    }

    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// The lines that the shell wrote to the standard output.
    pub fn printed(&self) -> Vec<String> {
        self.state().printed.clone()
    }

    /// Waits until the shell waits for a length of time, and gives that length.
    pub fn wait_until_shell_waits(&self) -> Duration {
        super::wait_for("the shell waits for a length of time", || {
            self.state().waits.first().map(|(time, _)| *time)
        })
    }

    /// Moves the clock past the wait that the shell is in.
    pub fn pass_the_wait(&self) {
        let (_, ends) = self.state().waits.remove(0);
        ends.send(()).expect("the shell still waits");
    }

    /// Makes each install from here on fail.
    pub fn fail_installs(&self) {
        self.state().install_fails = true;
    }

    /// The version and the package of each update that the shell gave to install.
    pub fn installs(&self) -> Vec<(String, Vec<u8>)> {
        self.state().installs.clone()
    }

    /// How many times the shell asked for the app to be opened again.
    pub fn restarts(&self) -> usize {
        self.state().restarts
    }
}

impl Device for TestDevice {
    fn log_dir(&self) -> Option<PathBuf> {
        Some(self.log_dir.clone())
    }

    fn print(&self, line: &str) -> io::Result<()> {
        self.state().printed.push(line.to_owned());
        Ok(())
    }

    fn wait(&self, time: Duration) -> Pin<Box<dyn Future<Output = ()> + Send>> {
        let (ends, ended) = oneshot::channel();
        self.state().waits.push((time, ends));
        Box::pin(async move {
            // A test that ends drops what ends the wait, and the wait then never ends.
            if ended.await.is_err() {
                std::future::pending::<()>().await;
            }
        })
    }

    fn installed(&self) -> bool {
        self.installed
    }

    fn install(&self, update: &Update, package: &[u8]) -> Result<(), String> {
        let mut state = self.state();
        state
            .installs
            .push((update.version.clone(), package.to_vec()));
        if state.install_fails {
            Err("TestFailure".into())
        } else {
            Ok(())
        }
    }

    fn restart(&self, _env: &Env) {
        self.state().restarts += 1;
    }
}
