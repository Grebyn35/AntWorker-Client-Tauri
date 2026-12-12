//! The system's store of secrets, which [`super::SystemDevice`] reaches (SEC-01): the
//! Credential Manager on Windows, the login keychain on macOS, and the Secret Service on Linux.
//! A secret is kept for an app, by the app's identifier, under a name, as its text in UTF-8.
//! Each call may block its thread, as while the system asks the person to unlock the store.

use zeroize::Zeroizing;

use super::failure::FailureKind;

/// The kind of a failure of the store that names no variant of a dependency's error, or one whose
/// debug form would hold the secret's bytes: [`FailureKind::of`] takes its name.
#[derive(Debug)]
enum StoreFailure {
    /// What the store held is no text in UTF-8, which is in no form that the shell writes, as
    /// SHELL-030 and SHELL-043 name it.
    Unreadable,
    /// The store couldn't read what it held, which held the secret's bytes.
    #[cfg(any(windows, target_os = "macos"))]
    BadDataFormat,
    /// `keyring-core`'s `PlatformFailure`.
    #[cfg(any(windows, target_os = "macos"))]
    PlatformFailure,
    /// `keyring-core`'s `NoStorageAccess`.
    #[cfg(any(windows, target_os = "macos"))]
    NoStorageAccess,
    /// `keyring-core`'s `NoEntry`.
    #[cfg(any(windows, target_os = "macos"))]
    NoEntry,
    /// `keyring-core`'s `BadStoreFormat`.
    #[cfg(any(windows, target_os = "macos"))]
    BadStoreFormat,
    /// `keyring-core`'s `TooLong`.
    #[cfg(any(windows, target_os = "macos"))]
    TooLong,
    /// `keyring-core`'s `Invalid`.
    #[cfg(any(windows, target_os = "macos"))]
    Invalid,
    /// `keyring-core`'s `Ambiguous`.
    #[cfg(any(windows, target_os = "macos"))]
    Ambiguous,
    /// `keyring-core`'s `NoDefaultStore`.
    #[cfg(any(windows, target_os = "macos"))]
    NoDefaultStore,
    /// `keyring-core`'s `NotSupportedByStore`.
    #[cfg(any(windows, target_os = "macos"))]
    NotSupportedByStore,
    /// A variant that `keyring-core` adds after 1.1.0.
    #[cfg(any(windows, target_os = "macos"))]
    Other,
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

    use std::collections::HashMap;
    use std::sync::Arc;

    use keyring_core::{CredentialStore, Entry, Error};
    use zeroize::Zeroizing;

    use super::{StoreFailure, text};
    use crate::shell::failure::FailureKind;

    /// The entry of `name` for the app `app`. On Windows it is a generic credential of the
    /// Credential Manager, of the `persistence` `Local`, `CRED_PERSIST_LOCAL_MACHINE`, in place of
    /// the store's `Enterprise`, since the session is the installation's. On macOS it is a
    /// password of the login keychain.
    fn entry(app: &str, name: &str) -> Result<Entry, FailureKind> {
        #[cfg(windows)]
        let (store, modifiers): (Arc<CredentialStore>, _) = (
            windows_native_keyring_store::Store::new().map_err(|error| kind(&error))?,
            HashMap::from([("persistence", "Local")]),
        );
        #[cfg(target_os = "macos")]
        let (store, modifiers): (Arc<CredentialStore>, HashMap<&str, &str>) = (
            apple_native_keyring_store::keychain::Store::new().map_err(|error| kind(&error))?,
            HashMap::new(),
        );
        Entry::new_in_store_with_modifiers(&store, app, name, &modifiers)
            .map_err(|error| kind(&error))
    }

    /// The kind of `error`, by the name of its variant alone: `BadEncoding` and `BadDataFormat`
    /// hold the secret's bytes, which no text of the shell's holds. `BadEncoding`, what the store
    /// held as no text in UTF-8, is of the kind `Unreadable`, as [`text`] gives it.
    fn kind(error: &Error) -> FailureKind {
        FailureKind::of(&match error {
            Error::BadEncoding(_) => StoreFailure::Unreadable,
            Error::BadDataFormat(..) => StoreFailure::BadDataFormat,
            Error::PlatformFailure(_) => StoreFailure::PlatformFailure,
            Error::NoStorageAccess(_) => StoreFailure::NoStorageAccess,
            Error::NoEntry => StoreFailure::NoEntry,
            Error::BadStoreFormat(_) => StoreFailure::BadStoreFormat,
            Error::TooLong(..) => StoreFailure::TooLong,
            Error::Invalid(..) => StoreFailure::Invalid,
            Error::Ambiguous(_) => StoreFailure::Ambiguous,
            Error::NoDefaultStore => StoreFailure::NoDefaultStore,
            Error::NotSupportedByStore(_) => StoreFailure::NotSupportedByStore,
            _ => StoreFailure::Other,
        })
    }

    pub fn read(app: &str, name: &str) -> Result<Option<Zeroizing<String>>, FailureKind> {
        match entry(app, name)?.get_secret() {
            Ok(bytes) => text(bytes).map(Some),
            Err(Error::NoEntry) => Ok(None),
            Err(error) => Err(kind(&error)),
        }
    }

    pub fn write(app: &str, name: &str, secret: &str) -> Result<(), FailureKind> {
        entry(app, name)?
            .set_secret(secret.as_bytes())
            .map_err(|error| kind(&error))
    }

    pub fn remove(app: &str, name: &str) -> Result<(), FailureKind> {
        match entry(app, name)?.delete_credential() {
            Ok(()) | Err(Error::NoEntry) => Ok(()),
            Err(error) => Err(kind(&error)),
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
