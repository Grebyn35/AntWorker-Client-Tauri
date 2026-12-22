//! The system's store of secrets, which [`super::SystemDevice`] reaches (SEC-01): the
//! Credential Manager on Windows, the login keychain on macOS, and the Secret Service on Linux.
//! A secret is kept for an app, by the app's identifier, under a name, as its text in UTF-8.
//! Each call may block its thread, as while the system asks the person to unlock the store.

use zeroize::Zeroizing;

use super::failure::FailureKind;

/// The one failure of the store that the shell finds by itself: [`FailureKind::of`] takes its name.
#[derive(Debug)]
enum StoreFailure {
    /// What the store held is no text in UTF-8, which is in no form that the shell writes, as
    /// SHELL-030 and SHELL-043 name it.
    Unreadable,
}

/// `bytes`, what the store held, as text.
///
/// # Errors
///
/// Fails, with the kind `Unreadable`, where the bytes are no text in UTF-8, and clears them.
fn text(bytes: Vec<u8>) -> Result<Zeroizing<String>, FailureKind> {
    String::from_utf8(bytes)
        .map(Zeroizing::new)
        .map_err(|error| {
            drop(Zeroizing::new(error.into_bytes()));
            FailureKind::of(&StoreFailure::Unreadable)
        })
}

#[cfg(any(windows, target_os = "macos"))]
mod native {
    //! The store on Windows and macOS, through `keyring-core` and each system's store of it.
    //!
    //! Two variants of its [`Error`] hold a secret's bytes, which their debug form names after the
    //! variant: `BadEncoding` and `BadDataFormat`. By the crates' sources neither comes of a call
    //! below, each of which takes a secret as bytes, and [`FailureKind::of`] keeps the name alone.

    use std::collections::HashMap;
    use std::sync::Arc;

    use keyring_core::{CredentialStore, Entry, Error};
    use zeroize::Zeroizing;

    use super::text;
    use crate::shell::failure::FailureKind;

    /// The entry of `name` for the app `app`. On Windows it is a generic credential of the
    /// Credential Manager, of the `persistence` `Local`, `CRED_PERSIST_LOCAL_MACHINE`, in place of
    /// the store's `Enterprise`, since the session is the installation's. On macOS it is a
    /// password of the login keychain.
    fn entry(app: &str, name: &str) -> Result<Entry, FailureKind> {
        #[cfg(windows)]
        let (store, modifiers): (Arc<CredentialStore>, _) = (
            windows_native_keyring_store::Store::new().map_err(|error| FailureKind::of(&error))?,
            HashMap::from([("persistence", "Local")]),
        );
        #[cfg(target_os = "macos")]
        let (store, modifiers): (Arc<CredentialStore>, HashMap<&str, &str>) = (
            apple_native_keyring_store::keychain::Store::new()
                .map_err(|error| FailureKind::of(&error))?,
            HashMap::new(),
        );
        Entry::new_in_store_with_modifiers(&store, app, name, &modifiers)
            .map_err(|error| FailureKind::of(&error))
    }

    pub fn read(app: &str, name: &str) -> Result<Option<Zeroizing<String>>, FailureKind> {
        match entry(app, name)?.get_secret() {
            Ok(bytes) => text(bytes).map(Some),
            Err(Error::NoEntry) => Ok(None),
            Err(error) => Err(FailureKind::of(&error)),
        }
    }

    pub fn write(app: &str, name: &str, secret: &str) -> Result<(), FailureKind> {
        entry(app, name)?
            .set_secret(secret.as_bytes())
            .map_err(|error| FailureKind::of(&error))
    }

    pub fn remove(app: &str, name: &str) -> Result<(), FailureKind> {
        match entry(app, name)?.delete_credential() {
            Ok(()) | Err(Error::NoEntry) => Ok(()),
            Err(error) => Err(FailureKind::of(&error)),
        }
    }
}

#[cfg(target_os = "linux")]
mod native {
    //! The store on Linux: the default collection of the Secret Service, through
    //! `dbus-secret-service`, over the session that the specification names `plain`, which
    //! sends the secret on the person's session bus as it is. The `shell` spec's Design says
    //! why.

    use std::collections::HashMap;

    use dbus_secret_service::{EncryptionType, SecretService};
    use zeroize::Zeroizing;

    use super::text;
    use crate::shell::failure::FailureKind;

    /// The media type of what an item holds.
    const TEXT: &str = "text/plain";

    /// The attributes that name the item of `name` for the app `app`.
    fn attributes<'a>(app: &'a str, name: &'a str) -> HashMap<&'a str, &'a str> {
        HashMap::from([("service", app), ("username", name)])
    }

    /// The kind of `error` of the Secret Service, whose debug form holds no secret.
    fn kind(error: &dbus_secret_service::Error) -> FailureKind {
        FailureKind::of(error)
    }

    pub fn read(app: &str, name: &str) -> Result<Option<Zeroizing<String>>, FailureKind> {
        let service = SecretService::connect(EncryptionType::Plain).map_err(|e| kind(&e))?;
        let collection = service.get_default_collection().map_err(|e| kind(&e))?;
        let items = collection
            .search_items(attributes(app, name))
            .map_err(|e| kind(&e))?;
        let Some(item) = items.first() else {
            return Ok(None);
        };
        item.ensure_unlocked().map_err(|e| kind(&e))?;
        text(item.get_secret().map_err(|e| kind(&e))?).map(Some)
    }

    pub fn write(app: &str, name: &str, secret: &str) -> Result<(), FailureKind> {
        let service = SecretService::connect(EncryptionType::Plain).map_err(|e| kind(&e))?;
        let collection = service.get_default_collection().map_err(|e| kind(&e))?;
        collection.ensure_unlocked().map_err(|e| kind(&e))?;
        collection
            .create_item(
                &format!("{app} {name}"),
                attributes(app, name),
                secret.as_bytes(),
                true,
                TEXT,
            )
            .map(drop)
            .map_err(|e| kind(&e))
    }

    pub fn remove(app: &str, name: &str) -> Result<(), FailureKind> {
        let service = SecretService::connect(EncryptionType::Plain).map_err(|e| kind(&e))?;
        let collection = service.get_default_collection().map_err(|e| kind(&e))?;
        for item in collection
            .search_items(attributes(app, name))
            .map_err(|e| kind(&e))?
        {
            item.delete().map_err(|e| kind(&e))?;
        }
        Ok(())
    }
}

pub use native::{read, remove, write};
