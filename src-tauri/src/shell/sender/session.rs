//! The session's tokens that the sender keeps (SHELL-027 to SHELL-032): in memory, for the
//! requests that carry them, each change of them with its [`Stamp`] (SHELL-044), with the time
//! that their access token has left where an answer gave it (SHELL-053), and in the system's store
//! of secrets, whose writer ([`Store`]) writes them in the order in which they changed, so that no
//! request waits for the store.

use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime};

use serde::ser::SerializeStruct;
use serde::{Serialize, Serializer};
use tokio::sync::{OnceCell, watch};

use super::cleared;
use super::store::{self, Change, Store, Unread};
use crate::contract::{Fields, Secret};
use crate::shell::answers::Stamp;
use crate::shell::device::Device;
use crate::shell::failure::FailureKind;
use crate::shell::lock::Held;
use crate::shell::log::Log;
use crate::shell::telemetry::Telemetry;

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

/// The time that the access token of the tokens of `stamp` had left, `left`, as an answer that the
/// sender read when the device's clock said `at` gave it (SHELL-053).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TimeLeft {
    pub stamp: Stamp,
    pub left: Duration,
    pub at: SystemTime,
}

/// The tokens that the sender keeps, where it keeps any, how many times they changed, and how many
/// of those changes left it with no tokens, which the [`Stamp`] of the tokens that it keeps holds,
/// and the time that their access token has left, where an answer gave it.
#[derive(Default)]
struct Kept {
    tokens: Option<Tokens>,
    changes: u64,
    nones: u64,
    left: Option<TimeLeft>,
}

impl Kept {
    /// Keeps `tokens`, or none, as a change of their own, with no time left.
    fn change(&mut self, tokens: Option<Tokens>) {
        self.nones += u64::from(tokens.is_none());
        self.tokens = tokens;
        self.changes += 1;
        self.left = None;
    }

    /// The stamp of the tokens that are kept, where any are.
    fn stamp(&self) -> Option<Stamp> {
        self.tokens.as_ref().map(|_| Stamp {
            change: self.changes,
            nones: self.nones,
        })
    }
}

/// What an end of the session that an area asks for did (STARTUP-007).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Ending {
    /// The session ended: the sender kept the tokens of the stamp, and keeps none from then on.
    Ended,
    /// The sender kept no tokens.
    NoneKept,
    /// The sender keeps other tokens than those of the stamp, and keeps them.
    OtherKept,
}

/// The session's tokens that the sender keeps.
pub struct Session {
    /// The store of secrets, which keeps the tokens.
    store: Store,
    /// Set once the tokens that the store held at the app's start are read.
    read: OnceCell<()>,
    /// The tokens that the sender keeps, with the time that their access token has left. Whole
    /// after each change, which is a call of [`Kept::change`] and the assignment of the time left
    /// after it, or the assignment of the time left alone ([`Session::keep_time_left`]), none of
    /// which panics: of what the store held, once, as the app starts ([`Session::read`]), and
    /// otherwise made with the lock held, while the writer of the store is given a change of the
    /// tokens.
    kept: Mutex<Kept>,
    /// The shell's telemetry, which is told of each change of the tokens with the lock held, so
    /// that it is told of them in the order in which they changed (SHELL-046).
    telemetry: Arc<Telemetry>,
    /// The time that the access token of the tokens that are kept has left, where an answer gave
    /// it, which is given each change of it with the lock held, so that a reader gets the changes
    /// in the order in which they came.
    left: watch::Sender<Option<TimeLeft>>,
    /// The stamp of the tokens that are kept, where any are, which is given each change of them
    /// with the lock held, as the time left is.
    stamps: watch::Sender<Option<Stamp>>,
}

impl Session {
    /// The session whose tokens `store` keeps, which keeps no tokens until it has read the store
    /// ([`Session::read`]), and tells `telemetry` of each change of them.
    pub fn new(store: Store, telemetry: Arc<Telemetry>) -> Self {
        Self {
            store,
            read: OnceCell::new(),
            kept: Mutex::new(Kept::default()),
            telemetry,
            left: watch::Sender::new(None),
            stamps: watch::Sender::new(None),
        }
    }

    /// Keeps `tokens`, or none, in `kept`, as a change of their own, with the time that their
    /// access token has left, of `left`: the time, and the device's clock when the answer that gave
    /// it came, where one gave it. It tells the telemetry of the stamp of the tokens that are kept,
    /// where any are, and gives the time left to what reads it.
    fn change(
        &self,
        kept: &mut Kept,
        tokens: Option<Tokens>,
        left: Option<(Duration, SystemTime)>,
    ) {
        kept.change(tokens);
        let stamp = kept.stamp();
        kept.left = stamp
            .zip(left)
            .map(|(stamp, (left, at))| TimeLeft { stamp, left, at });
        self.telemetry.session(stamp);
        self.left.send_replace(kept.left);
        self.stamps.send_replace(stamp);
    }

    /// What tells of the stamp of the tokens that are kept, where any are, at each change of them,
    /// from its value now on: the newest stamp alone ([`Stamp::kept_none_since`]).
    pub fn stamps(&self) -> watch::Receiver<Option<Stamp>> {
        self.stamps.subscribe()
    }

    /// What tells of the time that the access token of the tokens that are kept has left, from
    /// its value now on (SHELL-053).
    pub fn time_left(&self) -> watch::Receiver<Option<TimeLeft>> {
        self.left.subscribe()
    }

    /// Keeps `left`, the time that the access token of the tokens of `stamp` has left, counted from
    /// the device's clock at `at`, where the sender still keeps those tokens (SHELL-053).
    pub fn keep_time_left(&self, stamp: Stamp, left: Duration, at: SystemTime) {
        let mut kept = self.kept.lock().held();
        if kept.stamp() == Some(stamp) {
            kept.left = Some(TimeLeft { stamp, left, at });
            self.left.send_replace(kept.left);
        }
    }

    /// Reads the tokens that the store held at the app's start, once, before the first request
    /// that the sender sends (SHELL-030). Where the store fails, or holds what is no object of the
    /// two tokens' texts, the log says so (SHELL-032), and the sender keeps no tokens.
    pub async fn read(&self, device: &Arc<dyn Device>, log: &Arc<Log>) {
        self.read
            .get_or_init(|| async {
                let read = self.store.read(device, SESSION).await.and_then(|kept| {
                    kept.map(|text| {
                        Tokens::of(&text).ok_or_else(|| FailureKind::of(&Unread::Unreadable))
                    })
                    .transpose()
                });
                let mut kept = self.kept.lock().held();
                match read {
                    Ok(tokens) => self.change(&mut kept, tokens, None),
                    Err(kind) => {
                        self.telemetry.session(None);
                        drop(kept);
                        store::failed(log, SESSION, "read", &kind);
                    }
                }
            })
            .await;
    }

    /// The access token, with the stamp of the tokens that hold it, where the sender keeps one.
    pub fn access_token(&self) -> Option<(Secret, Stamp)> {
        let kept = self.kept.lock().held();
        let stamp = kept.stamp()?;
        kept.tokens
            .as_ref()
            .map(|tokens| (tokens.access_token.clone(), stamp))
    }

    /// The refresh token, where the sender keeps one.
    pub fn refresh_token(&self) -> Option<Secret> {
        self.kept
            .lock()
            .held()
            .tokens
            .as_ref()
            .map(|tokens| tokens.refresh_token.clone())
    }

    /// The stamp of the tokens that the sender keeps, where it keeps any.
    pub fn stamp(&self) -> Option<Stamp> {
        self.kept.lock().held().stamp()
    }

    /// Keeps `access_token` and `refresh_token` as the session's tokens, in place of those that
    /// the sender kept, with the time that the access token has left, of `left`, where the answer
    /// gave it (SHELL-053), and gives them to the writer of the store (SHELL-027), which removes
    /// what the store held where it fails to write them, so that no start after it takes up tokens
    /// that the API has replaced (SHELL-032). Where they can't be written as text, the log says
    /// so, and the writer removes what the store held. It holds the lock of the tokens while it
    /// gives the writer the change, as [`Session::end`] does, so that the writer takes the changes
    /// in the order in which the tokens in memory changed.
    pub fn keep(
        &self,
        access_token: Secret,
        refresh_token: Secret,
        left: Option<(Duration, SystemTime)>,
        log: &Log,
    ) {
        let tokens = Tokens {
            access_token,
            refresh_token,
        };
        let text = cleared::json_text(&tokens);
        let mut kept = self.kept.lock().held();
        self.change(&mut kept, Some(tokens), left);
        match text {
            Ok(text) => self.store.change(Change::Write {
                name: SESSION,
                text,
                removes_on_failure: true,
            }),
            Err(kind) => {
                store::failed(log, SESSION, "write", &kind);
                self.store.change(Change::Remove { name: SESSION });
            }
        }
    }

    /// Keeps no tokens from here on, and has the writer remove them from the store (SHELL-031),
    /// with the lock of the tokens held as [`Session::keep`] holds it.
    pub fn end(&self) {
        let mut kept = self.kept.lock().held();
        self.change(&mut kept, None, None);
        self.store.change(Change::Remove { name: SESSION });
    }

    /// Ends the session as [`Session::end`] does, where the sender keeps the tokens of `stamp`,
    /// and says what it did (STARTUP-007).
    pub fn end_of(&self, stamp: Stamp) -> Ending {
        let mut kept = self.kept.lock().held();
        match kept.stamp() {
            None => Ending::NoneKept,
            Some(kept_stamp) if kept_stamp != stamp => Ending::OtherKept,
            Some(_) => {
                self.change(&mut kept, None, None);
                self.store.change(Change::Remove { name: SESSION });
                Ending::Ended
            }
        }
    }
}
