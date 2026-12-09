//! Whether a private half of the key of the updates, with a password, fits the public half that
//! the build's settings hold (OPS-05): the password opens the private half, as Tauri's signer
//! opens it, and the private half is the one whose public half the settings hold, which every
//! installed app checks an update's signature against (SEC-10).

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use minisign::{PublicKey, PublicKeyBox, SecretKeyBox};

/// Fails, saying which, unless `private`, the text of the file of the private half as Tauri's
/// signer writes it, opened with `password`, is the private half of `public`, the public half as
/// the build's settings hold it. Each of `private` and `public` is read as base64 of the standard
/// alphabet, with its padding, of the text of a key that the minisign format writes, with the
/// white space around it taken off.
///
/// # Errors
///
/// Fails where `public` can't be read so, where `private` can't, where `password` doesn't open
/// `private`, and where `private` is the private half of another public half than `public`.
pub fn fits(private: &str, password: &str, public: &str) -> Result<(), String> {
    let text = |encoded: &str| {
        STANDARD
            .decode(encoded.trim())
            .ok()
            .and_then(|bytes| String::from_utf8(bytes).ok())
    };
    let public = text(public)
        .and_then(|text| PublicKeyBox::from_string(&text).ok())
        .and_then(|boxed| boxed.into_public_key().ok())
        .ok_or("the public half in the settings is no key that the updater reads")?;
    let boxed = text(private)
        .and_then(|text| SecretKeyBox::from_string(&text).ok())
        .ok_or("the private half is no key that Tauri's signer reads")?;
    let opened = boxed
        .into_secret_key(Some(password.to_owned()))
        .map_err(|error| {
            format!("the password doesn't open the private half, or it is no key: {error}")
        })?;
    let derived = PublicKey::from_secret_key(&opened)
        .map_err(|error| format!("the private half holds no public half: {error}"))?;
    if derived.to_base64() == public.to_base64() {
        Ok(())
    } else {
        Err("the private half is another key's than the public half in the settings".to_owned())
    }
}

#[cfg(test)]
mod tests;
