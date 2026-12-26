//! The public link of a file, by which whoever holds it downloads the file without signing in: the
//! API's address, which the sender alone holds, with the path that an answer gave as the file's
//! `content_url` (SHELL-135).

use serde::Deserialize;
use serde::de::{Deserializer, Error as _};
use serde_json::json;
use tauri::Url;

use super::Sender;
use super::address::url;
use super::served::Served;
use crate::shell::failure::FailureKind;

/// The operations that serve a public file, each by its name, whose path an answer gives as
/// `content_url`: a workspace's file, and a person's.
const FILES: [&str; 2] = [
    "GET /v1/public/workspace-files/{file_id}",
    "GET /v1/public/user-files/{file_id}",
];

/// A public file, by the path that an answer gave it, which is the path of an operation of [`FILES`]
/// ([`Served::at`]), and so no signed address, which a private file's `content_url` is. It is read from
/// a text alone.
pub struct PublicFile(Served);

impl<'de> Deserialize<'de> for PublicFile {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let path = String::deserialize(deserializer)?;
        Served::at(&path, &FILES).map(Self).ok_or_else(|| {
            D::Error::custom("the path of no public file that the copy of the contract serves")
        })
    }
}

impl Sender {
    /// The public link of `file`.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the API's address can hold no path.
    pub fn link_of(&self, PublicFile(file): &PublicFile) -> Result<Url, FailureKind> {
        let parts = json!({ "path": { (file.name): file.id } });
        url(&self.address, file.operation, &parts)
    }
}
