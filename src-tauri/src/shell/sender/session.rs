//! The session's tokens that the sender keeps (SHELL-027 to SHELL-032): in memory, for the
//! requests that carry them, and in the system's store of secrets, which a thread of its own
//! writes, in the order in which the tokens changed, so that no request waits for the store.

use std::io;
use std::sync::mpsc::{self, Receiver};
use std::sync::{Arc, Mutex};
use std::thread;

use serde::ser::SerializeStruct;
use serde::{Serialize, Serializer};
use tokio::sync::OnceCell;
use zeroize::Zeroizing;

use crate::contract::{Fields, Secret};
use crate::shell::device::Device;
use crate::shell::failure::FailureKind;
use crate::shell::lock::Held;
use crate::shell::log::Log;

/// The name under which the store of secrets holds the session's tokens.
const SESSION: &str = "session";

/// The session's tokens.
#[derive(Clone)]
struct Tokens {
    access_token: Secret,
    refresh_token: Secret,
}

impl Tokens {
    /// The tokens of `text`, as the store of secrets holds them: an object of the two tokens'
    /// texts, and of no other field. `None` for any other text, such as one that names a field
    /// twice, gives a token another type, lacks one, or is no object.
    fn of(text: &str) -> Option<Self> {
        let Fields(mut fields) = serde_json::from_str::<Fields<Secret>>(text).ok()?;
        let access_token = fields.remove("access_token")?;
        let refresh_token = fields.remove("refresh_token")?;
        fields.is_empty().then_some(Self {
            access_token,
            refresh_token,
        })
    }
}

impl Serialize for Tokens {
    /// Writes the tokens as the store of secrets holds them: an object of the two texts.
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut tokens = serializer.serialize_struct("Tokens", 2)?;
        tokens.serialize_field("access_token", self.access_token.text())?;
        tokens.serialize_field("refresh_token", self.refresh_token.text())?;
        tokens.end()
    }
}

/// A change of the tokens that the store of secrets holds.
enum Change {
    /// The store holds these tokens, in place of those that it held.
    Keep(Tokens),
    /// The store holds no tokens.
    Remove,
}

/// How the tokens that the store held can't be read.
#[derive(Debug)]
enum Unread {
    /// What the store held is no object of the two tokens' texts.
    Unreadable,
}

/// The session's tokens that the sender keeps.
pub struct Session {
    /// The app's identifier, for which the store of secrets keeps the tokens.
    app: String,
    /// Set once the tokens that the store held at the app's start are read.
    read: OnceCell<()>,
    /// The tokens that the sender keeps. Whole after each change, which is one assignment.
    tokens: Mutex<Option<Tokens>>,
    /// What the writer of the store takes.
    changes: mpsc::Sender<Change>,
}

impl Session {
    /// The session of the app `app` on `device`, which keeps no tokens until it has read the
    /// store ([`Session::read`]), with its writer started.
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
        Ok(Self {
            app,
            read: OnceCell::new(),
            tokens: Mutex::new(None),
            changes,
        })
    }

    /// Reads the tokens that the store held at the app's start, once, before the first request
    /// takes the tokens (SHELL-030). Where the store fails, or holds what is no object of the
    /// two tokens' texts, the log says so (SHELL-032), and the sender keeps no tokens.
    pub async fn read(&self, device: &Arc<dyn Device>, log: &Arc<Log>) {
        self.read
            .get_or_init(|| async {
                let app = self.app.clone();
                let device = Arc::clone(device);
                let read = tauri::async_runtime::spawn_blocking(move || {
                    device.secret(&app, SESSION).and_then(|kept| {
                        kept.map(|text| {
                            Tokens::of(&text).ok_or_else(|| FailureKind::of(&Unread::Unreadable))
                        })
                        .transpose()
                    })
                })
                .await
                .unwrap_or_else(|error| Err(FailureKind::of(&error)));
                match read {
                    Ok(tokens) => *self.tokens.lock().held() = tokens,
                    Err(kind) => failed(log, "read", &kind),
                }
            })
            .await;
    }

    /// The access token, where the sender keeps one.
    pub fn access_token(&self) -> Option<Secret> {
        self.tokens
            .lock()
            .held()
            .as_ref()
            .map(|tokens| tokens.access_token.clone())
    }

    /// The refresh token, where the sender keeps one.
    pub fn refresh_token(&self) -> Option<Secret> {
        self.tokens
            .lock()
            .held()
            .as_ref()
            .map(|tokens| tokens.refresh_token.clone())
    }

    /// Keeps `access_token` and `refresh_token` as the session's tokens, in place of those that
    /// the sender kept, and gives them to the writer of the store (SHELL-027).
    pub fn keep(&self, access_token: Secret, refresh_token: Secret) {
        let tokens = Tokens {
            access_token,
            refresh_token,
        };
        *self.tokens.lock().held() = Some(tokens.clone());
        self.change(Change::Keep(tokens));
    }

    /// Keeps no tokens from here on, and has the writer remove them from the store (SHELL-031).
    pub fn end(&self) {
        *self.tokens.lock().held() = None;
        self.change(Change::Remove);
    }

    /// Gives `change` to the writer of the store. A writer that has ended takes none, and
    /// the store then keeps what it held, as where it failed to write.
    fn change(&self, change: Change) {
        // A writer ends only where its thread panicked, which the log holds (SHELL-008).
        let _ended = self.changes.send(change);
    }
}

/// The writer of the store: it makes each change that it takes, in order, until the session is
/// dropped. Where a write fails, it removes what the store held, so that no start after it takes
/// up tokens that the API has replaced (SHELL-032).
fn write(app: &str, device: &dyn Device, log: &Log, taken: &Receiver<Change>) {
    for change in taken {
        let removed = match change {
            Change::Keep(tokens) => {
                let written = serde_json::to_string(&tokens)
                    .map(Zeroizing::new)
                    .map_err(|error| FailureKind::of(&error.classify()))
                    .and_then(|text| device.set_secret(app, SESSION, &text));
                match written {
                    Ok(()) => continue,
                    Err(kind) => failed(log, "write", &kind),
                }
                device.remove_secret(app, SESSION)
            }
            Change::Remove => device.remove_secret(app, SESSION),
        };
        if let Err(kind) = removed {
            failed(log, "remove", &kind);
        }
    }
}

/// Writes the line that says that the store failed to do `what` (SHELL-032).
fn failed(log: &Log, what: &str, kind: &FailureKind) {
    log.warn("secrets.failed", &[("what", what), ("kind", kind.name())]);
}
