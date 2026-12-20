//! The device tokens that the sender keeps (SHELL-039 to SHELL-043): in memory, for the sign-ins
//! that carry them, and in the system's store of secrets, beside each its account's ID and the
//! hash of its account's email address where the sender knows the address (ADR-0032).

use std::sync::{Arc, Mutex};

use ring::digest::{SHA256, digest};
use serde::ser::{SerializeMap, SerializeSeq};
use serde::{Serialize, Serializer};
use tokio::sync::OnceCell;
use zeroize::Zeroizing;

use super::cleared;
use super::store::{self, Change, Store, Unread};
use crate::contract::{Fields, Secret, Uuid};
use crate::shell::device::Device;
use crate::shell::failure::FailureKind;
use crate::shell::lock::Held;
use crate::shell::log::Log;

/// The name under which the store of secrets holds the device tokens.
const DEVICE_TOKENS: &str = "device_tokens";

/// The most device tokens that the sender keeps, which a provider's sign-in takes at most.
pub const MOST_DEVICE_TOKENS: usize = 20;

/// The most bytes of the text that the store holds of the device tokens: what
/// `windows-native-keyring-store` writes of a secret at most, the Credential Manager's
/// `CRED_MAX_CREDENTIAL_BLOB_SIZE`.
pub const DEVICE_TOKENS_BOUND: usize = 2560;

/// The longest device token that a sign-in takes, in characters, as the copy's `SignInRequest`
/// bounds its `device_token`.
const LONGEST_TOKEN: usize = 64;

/// A device token, with what the sender keeps beside it.
#[derive(Clone)]
struct Entry {
    /// The ID of the token's account.
    user_id: Uuid,
    /// The hash of the account's email address ([`hash`]), where the sender knows the address.
    email_hash: Option<String>,
    device_token: Secret,
}

impl Entry {
    /// The entry of `fields`, an object of the store's text: its `user_id`, a UUID in the form of
    /// RFC 9562's text ([`Uuid::of`]), its `device_token` of 1 to [`LONGEST_TOKEN`] characters,
    /// and its `email_hash`, where it has one, of the form that [`hash`] gives, and no other
    /// field.
    fn of(Fields(mut fields): Fields<Secret>) -> Option<Self> {
        let user_id = Uuid::of(fields.remove("user_id")?.text())?;
        let device_token = fields.remove("device_token").filter(is_taken)?;
        let email_hash = match fields.remove("email_hash") {
            Some(hash) if is_hash(hash.text()) => Some(hash.text().to_owned()),
            Some(_) => return None,
            None => None,
        };
        fields.is_empty().then_some(Self {
            user_id,
            email_hash,
            device_token,
        })
    }
}

impl Serialize for Entry {
    /// Writes the entry as the store holds it: an object of its account's `user_id`, its
    /// `email_hash` where it has one, and its `device_token`.
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut entry = serializer.serialize_map(None)?;
        entry.serialize_entry("user_id", &self.user_id)?;
        if let Some(hash) = &self.email_hash {
            entry.serialize_entry("email_hash", hash)?;
        }
        entry.serialize_entry("device_token", self.device_token.text())?;
        entry.end()
    }
}

/// The device tokens as the store holds them: a list of their entries, the newest first.
struct Entries<'a>(&'a [Entry]);

impl Serialize for Entries<'_> {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut list = serializer.serialize_seq(Some(self.0.len()))?;
        for entry in self.0 {
            list.serialize_element(entry)?;
        }
        list.end()
    }
}

/// The hash by which the sender finds the device token of `email`, an email address: SHA-256's
/// of the address with the ASCII whitespace at its ends taken off and its letters lowercased, as
/// the copy's `EmailAddress` says the API takes it, in hexadecimal digits of small letters.
pub fn hash(email: &str) -> String {
    let address = email.trim_ascii().to_lowercase();
    digest(&SHA256, address.as_bytes())
        .as_ref()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

/// Whether `text` is of the form that [`hash`] gives: 64 hexadecimal digits of small letters.
fn is_hash(text: &str) -> bool {
    text.len() == 64
        && text
            .bytes()
            .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
}

/// Whether a sign-in takes `token`: 1 to [`LONGEST_TOKEN`] characters.
fn is_taken(token: &Secret) -> bool {
    (1..=LONGEST_TOKEN).contains(&token.text().chars().count())
}

/// The device tokens that the sender keeps.
pub struct DeviceTokens {
    /// The store of secrets, which keeps the device tokens.
    store: Store,
    /// Set once the device tokens that the store held at the app's start are read.
    read: OnceCell<()>,
    /// The device tokens, the newest first. Whole after each change, which is one assignment: of
    /// what the store held, once, as the app starts ([`DeviceTokens::read`]), and otherwise made
    /// with the lock held while the writer of the store is given the change.
    entries: Mutex<Vec<Entry>>,
    /// The challenge of the last sign-in with a password whose answer held one, with the hash of
    /// its email address. Whole after each change, which is one assignment.
    challenged: Mutex<Option<(String, String)>>,
}

impl DeviceTokens {
    /// The device tokens that `store` keeps, of which the sender keeps none until it has read the
    /// store ([`DeviceTokens::read`]).
    pub fn new(store: Store) -> Self {
        Self {
            store,
            read: OnceCell::new(),
            entries: Mutex::new(Vec::new()),
            challenged: Mutex::new(None),
        }
    }

    /// Reads the device tokens that the store held at the app's start, once, before the first
    /// request that the sender sends (SHELL-043). Where the store fails, or holds what is in no form that
    /// [`DeviceTokens::write`] writes, the log says so (SHELL-032), and the sender keeps none.
    pub async fn read(&self, device: &Arc<dyn Device>, log: &Arc<Log>) {
        self.read
            .get_or_init(|| async {
                let read = self
                    .store
                    .read(device, DEVICE_TOKENS)
                    .await
                    .and_then(|kept| {
                        kept.map(|text| {
                            entries(&text).ok_or_else(|| FailureKind::of(&Unread::Unreadable))
                        })
                        .transpose()
                    });
                match read {
                    Ok(entries) => *self.entries.lock().held() = entries.unwrap_or_default(),
                    Err(kind) => store::failed(log, DEVICE_TOKENS, "read", &kind),
                }
            })
            .await;
    }

    /// The newest device token beside which the sender keeps the hash of `email` (SHELL-041).
    pub fn of_email(&self, email: &str) -> Option<Secret> {
        let hash = hash(email);
        self.entries
            .lock()
            .held()
            .iter()
            .find(|entry| entry.email_hash.as_deref() == Some(hash.as_str()))
            .map(|entry| entry.device_token.clone())
    }

    /// Each device token that the sender keeps, the newest first, or `None` where it keeps none
    /// (SHELL-041).
    pub fn each(&self) -> Option<Vec<Secret>> {
        let entries = self.entries.lock().held();
        (!entries.is_empty()).then(|| {
            entries
                .iter()
                .map(|entry| entry.device_token.clone())
                .collect()
        })
    }

    /// Keeps `device_token` as the device token of the account `user_id`, in place of the one
    /// that the sender kept for it, and as the newest, where a sign-in takes it (SHELL-039),
    /// beside `email_hash`, or the hash that the sender kept beside the account's token where
    /// `email_hash` is `None` (SHELL-040), and writes the device tokens into the store. It holds
    /// the lock of the device tokens from its read of them until the writer has taken the change,
    /// so that of two at once neither loses the other's token, and the writer takes the changes
    /// in the order in which they were made.
    pub fn keep(&self, user_id: Uuid, email_hash: Option<String>, device_token: Secret, log: &Log) {
        if !is_taken(&device_token) {
            return;
        }
        let mut kept = self.entries.lock().held();
        let mut entries = kept.clone();
        let before = entries
            .iter()
            .position(|entry| entry.user_id == user_id)
            .map(|at| entries.remove(at));
        let email_hash = email_hash.or_else(|| before.and_then(|entry| entry.email_hash));
        entries.insert(
            0,
            Entry {
                user_id,
                email_hash,
                device_token,
            },
        );
        entries.truncate(MOST_DEVICE_TOKENS);
        let text = loop {
            match cleared::json_text(&Entries(&entries)) {
                Ok(text) if text.len() > DEVICE_TOKENS_BOUND && entries.len() > 1 => {
                    entries.pop();
                }
                text => break text,
            }
        };
        *kept = entries;
        match text {
            Ok(text) => self.write(text),
            Err(kind) => store::failed(log, DEVICE_TOKENS, "write", &kind),
        }
    }

    /// Gives `text`, the device tokens as the store holds them, to the writer of the store,
    /// which keeps what the store held where it fails to write them (SHELL-032).
    fn write(&self, text: Zeroizing<String>) {
        self.store.change(Change::Write {
            name: DEVICE_TOKENS,
            text,
            removes_on_failure: false,
        });
    }

    /// Keeps `challenge`, which the answer of a sign-in with the email address `email` gave, in
    /// place of the one that the sender kept, with the address's hash (SHELL-040).
    pub fn challenged(&self, challenge: String, email: &str) {
        *self.challenged.lock().held() = Some((challenge, hash(email)));
    }

    /// The hash of the email address of the sign-in whose answer gave `challenge`, where it is
    /// the last challenge that [`DeviceTokens::challenged`] kept (SHELL-040).
    pub fn of_challenge(&self, challenge: Option<&str>) -> Option<String> {
        let challenged = self.challenged.lock().held();
        challenged
            .as_ref()
            .filter(|(kept, _)| Some(kept.as_str()) == challenge)
            .map(|(_, hash)| hash.clone())
    }
}

/// The device tokens of `text`, as the store holds them: a text of at most
/// [`DEVICE_TOKENS_BOUND`] bytes, of a list of at most [`MOST_DEVICE_TOKENS`] entries of the form
/// that [`Entry::of`] reads, of no account twice. `None` for any other text.
fn entries(text: &str) -> Option<Vec<Entry>> {
    if text.len() > DEVICE_TOKENS_BOUND {
        return None;
    }
    let read: Vec<Fields<Secret>> = serde_json::from_str(text).ok()?;
    if read.len() > MOST_DEVICE_TOKENS {
        return None;
    }
    let entries: Vec<Entry> = read.into_iter().map(Entry::of).collect::<Option<_>>()?;
    let twice = entries.iter().enumerate().any(|(at, entry)| {
        entries[..at]
            .iter()
            .any(|before| before.user_id == entry.user_id)
    });
    (!twice).then_some(entries)
}
