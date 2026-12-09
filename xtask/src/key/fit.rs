//! Whether a text has the form of a private half of the key of the updates, and whether a private
//! half, with a password, fits the public half that the build's settings hold (OPS-05): the
//! password opens the private half, as Tauri's signer opens it, and the private half is the one
//! whose public half the settings hold, which every installed app checks an update's signature
//! against (SEC-10).

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use minisign::{PublicKey, PublicKeyBox, SecretKey, SecretKeyBox};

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
    let public = text(public)
        .and_then(|text| PublicKeyBox::from_string(&text).ok())
        .and_then(|boxed| boxed.into_public_key().ok())
        .ok_or("the public half in the settings is no key that the updater reads")?;
    let boxed = private_box(private)?;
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

/// Fails, saying so, unless `private` has the form of a private half that a password opens, as
/// far as the form is read without the password: with the white space around it taken off,
/// base64 of the standard alphabet, with its padding, of a text whose second line is base64 of
/// that alphabet of a private half's fields, which minisign's `SecretKey::from_bytes` reads from
/// its first 158 bytes, and whose key derivation, the fields' bytes 3 and 4, is scrypt's, `Sc`, as
/// minisign asks of each key that it opens with a password. A text of that form can still be one that no
/// password opens, as one whose other bytes were changed: [`fits`] says so, with the password.
///
/// # Errors
///
/// Fails where `private` is no such text.
pub fn reads(private: &str) -> Result<(), String> {
    private_box(private).map(|_| ())
}

/// The box of the private half whose text is `private`, once its form is read as [`reads`] says.
/// The minisign format reads the box itself only where it opens it, with the password.
///
/// # Errors
///
/// Fails where `private` doesn't have that form.
fn private_box(private: &str) -> Result<SecretKeyBox, String> {
    let fields = |text: &str| {
        let encoded = text.lines().nth(1)?;
        let bytes = STANDARD.decode(encoded).ok()?;
        SecretKey::from_bytes(&bytes).ok()?;
        (bytes.get(2..4) == Some(SCRYPT.as_slice())).then_some(())
    };
    text(private)
        .filter(|text| fields(text).is_some())
        .and_then(|text| SecretKeyBox::from_string(&text).ok())
        .ok_or_else(|| {
            "the private half doesn't have the form of a key that a password opens".to_owned()
        })
}

/// The key derivation of a private half that a password opens, as the fields of a private half
/// name it.
const SCRYPT: [u8; 2] = *b"Sc";

/// The text that `encoded` is base64 of, in the standard alphabet with its padding, with the
/// white space around it taken off.
fn text(encoded: &str) -> Option<String> {
    STANDARD
        .decode(encoded.trim())
        .ok()
        .and_then(|bytes| String::from_utf8(bytes).ok())
}

#[cfg(test)]
mod tests;
