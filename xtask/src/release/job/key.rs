//! The key of the updates as a run of CI holds it, checked before a release's builds (OPS-03):
//! the public half in the build's settings, read as an installed app reads it, and the private
//! half of the run's environment against it.

use serde_json::Value;

use super::super::{SETTINGS, signature};

/// Why the public half of `settings`, the text of the build's settings, is no key that an
/// installed app reads ([`signature::public_half`]). None where it is one, and where the settings
/// hold none.
///
/// # Errors
///
/// Fails, naming the settings, where they are no JSON.
pub(super) fn unread_key(settings: &str) -> Result<Option<String>, String> {
    let public = public_of(settings)?;
    if public.trim().is_empty() {
        return Ok(None);
    }
    Ok(signature::public_half(&public).err())
}

/// Why `private`, the private half that the environment holds where it holds one, opened with
/// `password`, doesn't fit the public half of `settings`, the text of the build's settings
/// ([`crate::key::fits`]). None where it fits, where either half is not there, and where the
/// public half is no key that an installed app reads, which [`unread_key`] says.
///
/// # Errors
///
/// Fails, naming the settings, where they are no JSON.
pub(super) fn misfit(
    private: Option<&str>,
    password: &str,
    settings: &str,
) -> Result<Option<String>, String> {
    let public = public_of(settings)?;
    match private {
        Some(private) if !public.trim().is_empty() && signature::public_half(&public).is_ok() => {
            Ok(crate::key::fits(private, password, &public).err())
        }
        _ => Ok(None),
    }
}

/// The public half that `settings`, the text of the build's settings, hold, or an empty text
/// where they hold none.
///
/// # Errors
///
/// Fails, naming the settings, where they are no JSON.
fn public_of(settings: &str) -> Result<String, String> {
    let settings: Value =
        serde_json::from_str(settings).map_err(|error| format!("{SETTINGS}: {error}"))?;
    Ok(settings["plugins"]["updater"]["pubkey"]
        .as_str()
        .unwrap_or_default()
        .to_owned())
}

#[cfg(test)]
mod tests;
