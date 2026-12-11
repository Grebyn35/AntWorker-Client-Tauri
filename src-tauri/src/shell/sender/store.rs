//! The sender's reach of the system's store of secrets (SEC-01): a read of a secret, through the
//! device where the async runtime puts blocking work, and a thread of its own, `secrets`, that
//! makes each change that it takes in the order in which it took them, so that no request waits
//! for the store.

use std::io;
use std::sync::Arc;
use std::sync::mpsc::{self, Receiver};
use std::thread;

use zeroize::Zeroizing;

use crate::shell::device::Device;
use crate::shell::failure::FailureKind;
use crate::shell::log::Log;

/// How what the store held can't be read.
#[derive(Debug)]
pub enum Unread {
    /// What the store held is in no form that the shell writes.
    Unreadable,
}

/// A change of what the store holds under a name.
pub enum Change {
    /// The store holds `text` under `name`, in place of what it held there. Where the write
    /// fails, it removes what it held there where `removes_on_failure`, and keeps it otherwise.
    Write {
        name: &'static str,
        text: Zeroizing<String>,
        removes_on_failure: bool,
    },
    /// The store holds nothing under `name`.
    Remove { name: &'static str },
}

/// The store of secrets of the app, by its identifier, with its writer.
#[derive(Clone)]
pub struct Store {
    /// The app's identifier, for which the store keeps the secrets.
    app: String,
    /// What the writer takes.
    changes: mpsc::Sender<Change>,
}

impl Store {
    /// The store of the app `app` on `device`, with its writer started, which writes each line of
    /// [`failed`] to `log`.
    ///
    /// # Errors
    ///
    /// Fails where the system starts no thread for the writer.
    pub fn start(app: String, device: Arc<dyn Device>, log: Arc<Log>) -> io::Result<Self> {
        let (changes, taken) = mpsc::channel();
        thread::Builder::new().name("secrets".into()).spawn({
            let app = app.clone();
            move || write(&app, device.as_ref(), &log, &taken)
        })?;
        Ok(Self { app, changes })
    }

    /// What the store holds under `name`, or `None` where it holds nothing there, read where the
    /// async runtime puts blocking work, since `device` may block while the system asks the
    /// person to unlock the store.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the store fails to read.
    pub async fn read(
        &self,
        device: &Arc<dyn Device>,
        name: &'static str,
    ) -> Result<Option<Zeroizing<String>>, FailureKind> {
        let app = self.app.clone();
        let device = Arc::clone(device);
        tauri::async_runtime::spawn_blocking(move || device.secret(&app, name))
            .await
            .unwrap_or_else(|error| Err(FailureKind::of(&error)))
    }

    /// Gives `change` to the writer. A writer that has ended takes none, and the store then keeps
    /// what it held, as where it failed to write.
    pub fn change(&self, change: Change) {
        // A writer ends only where its thread panicked, which the log holds (SHELL-008).
        let _ended = self.changes.send(change);
    }
}

/// The writer of the store: it makes each change that it takes, in order, until each [`Store`]
/// is dropped, and writes the line of [`failed`] for each that fails.
fn write(app: &str, device: &dyn Device, log: &Log, taken: &Receiver<Change>) {
    for change in taken {
        let (name, removed) = match change {
            Change::Write {
                name,
                text,
                removes_on_failure,
            } => {
                match device.set_secret(app, name, &text) {
                    Ok(()) => continue,
                    Err(kind) => failed(log, name, "write", &kind),
                }
                if !removes_on_failure {
                    continue;
                }
                (name, device.remove_secret(app, name))
            }
            Change::Remove { name } => (name, device.remove_secret(app, name)),
        };
        if let Err(kind) = removed {
            failed(log, name, "remove", &kind);
        }
    }
}

/// Writes the line that says that the store failed to do `what` with the secret `name`
/// (SHELL-032).
pub fn failed(log: &Log, name: &str, what: &str, kind: &FailureKind) {
    log.warn(
        "secrets.failed",
        &[("secret", name), ("what", what), ("kind", kind.name())],
    );
}
