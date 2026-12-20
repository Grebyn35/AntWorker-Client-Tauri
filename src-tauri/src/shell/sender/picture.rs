//! The pictures that the API serves, such as a person's avatar, which the window asks for by the
//! path that an answer gave it, and gets as their bytes (SHELL-086, SHELL-087, ADR-0057).

use std::sync::Arc;

use serde::Deserialize;
use serde::de::{Deserializer, Error as _};
use serde_json::json;

use super::answer::{self, Answered, Success, Unread};
use super::{Body, SendFailure, Sender, Sent};
use crate::contract::Uuid;
use crate::contract::operations::{OPERATIONS, Operation};
use crate::shell::device::Device;
use crate::shell::log::Log;

/// The operations that serve a picture, each by its name, whose path an answer gives: a person's
/// avatar as `avatar_url`, and a workspace's picture as `picture_url`. Each path ends with its one
/// parameter, a UUID.
const PICTURES: [&str; 2] = [
    "GET /v1/public/avatars/{avatar_id}",
    "GET /v1/public/workspace-pictures/{picture_id}",
];

/// Whether bytes start as a picture of a kind does.
type Starts = fn(&[u8]) -> bool;

/// Each kind of picture that the sender takes, by its media type, with what the bytes of a
/// picture of that kind start with: those that the copy documents for the answers of 200 of
/// [`PICTURES`].
const KINDS: [(&str, Starts); 4] = [
    ("image/gif", |bytes| {
        bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a")
    }),
    ("image/jpeg", |bytes| bytes.starts_with(&[0xFF, 0xD8, 0xFF])),
    ("image/png", |bytes| {
        bytes.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A])
    }),
    ("image/webp", |bytes| {
        bytes.len() >= 12 && bytes.starts_with(b"RIFF") && bytes[8..12] == *b"WEBP"
    }),
];

/// A picture that the window asks for: the path that an answer gave it, which is the path of an
/// operation of [`PICTURES`] with a UUID in the form of RFC 9562's text in its parameter's place,
/// and nothing else. It is read from a text alone.
pub struct PicturePath {
    operation: &'static Operation,
    name: &'static str,
    id: Uuid,
}

impl PicturePath {
    /// The picture that `path` names, where it is the path of an operation of [`PICTURES`] with a
    /// UUID in its parameter's place ([`Uuid::of`]), and nothing more or less, which the copy of
    /// the contract holds.
    fn of(path: &str) -> Option<Self> {
        PICTURES.iter().find_map(|name| {
            let operation = OPERATIONS
                .iter()
                .find(|operation| operation.name == *name)?;
            let (start, parameter) = operation.path.rsplit_once('{')?;
            let parameter = parameter.strip_suffix('}')?;
            let id = Uuid::of(path.strip_prefix(start)?)?;
            Some(Self {
                operation,
                name: parameter,
                id,
            })
        })
    }
}

impl<'de> Deserialize<'de> for PicturePath {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let path = String::deserialize(deserializer)?;
        Self::of(&path).ok_or_else(|| {
            D::Error::custom("the path of no picture that the copy of the contract serves")
        })
    }
}

/// The bytes of a picture, of one of [`KINDS`], from an answer of 200.
pub struct Picture(pub Vec<u8>);

impl Success for Picture {
    fn status(&self) -> u16 {
        200
    }
}

impl Sender {
    /// Asks the API for the picture of `path`, through `device`, through the tries and the answers
    /// of any request (SHELL-036, SHELL-044). Its answer reads as [`picture`] says.
    ///
    /// # Errors
    ///
    /// Fails as [`SendFailure`] says.
    pub async fn picture(
        &self,
        path: &PicturePath,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> Result<Picture, SendFailure> {
        let parts = json!({ "path": { (path.name): path.id } });
        let sent = Sent {
            operation: path.operation,
            body: Body::Empty,
            parts: &parts,
            key: None,
            read: picture,
        };
        // The store of secrets is read before the shell's first request, which a picture may be
        // (SHELL-030, SHELL-043), though a picture's operation carries no token.
        self.read_secrets(device, log).await;
        let attempted = self.attempt(&sent, device, log).await;
        let (ended, _) = self.answered(&sent, attempted, device, log).await;
        ended
    }
}

/// Reads `answered`, the answer to a request of `operation`, of [`PICTURES`]: the picture where
/// the answer is of 200, its `Content-Type` names one media type of [`KINDS`] once, which the copy
/// documents for the operation's answer of 200, and its body starts as a picture of that kind
/// does, an answer of 400 or more as [`answer::read`] reads it, and any other answer as
/// undocumented, as one of 206 or 304, which answer headers that the sender doesn't send, and one
/// whose body is longer than [`super::ANSWER_BOUND`].
fn picture(operation: &'static Operation, answered: Answered) -> Result<Picture, Unread> {
    let undocumented = Unread::Undocumented(answered.status);
    if answered.status != 200 {
        return answer::read(operation, &answered).and(Err(undocumented));
    }
    let (Some(Some(media)), Some(body)) = (answer::media_type(&answered.headers), answered.body)
    else {
        return Err(undocumented);
    };
    let is_documented = operation.media.contains(&(200, media.as_str()));
    let is_kind = KINDS
        .iter()
        .any(|(kind, starts)| *kind == media && starts(&body));
    if is_documented && is_kind {
        Ok(Picture(body.to_vec()))
    } else {
        Err(undocumented)
    }
}
