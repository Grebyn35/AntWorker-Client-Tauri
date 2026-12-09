//! The signature of a package that the updater installs, checked as an installed app checks it
//! (SEC-10), before a release is published (OPS-03).

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use minisign_verify::{PublicKey, Signature};

/// Fails unless `signature`, as a release's file names it, is the signature of `package` by the
/// key whose public half is `public`, as the build's settings hold it, and the first field of its
/// trusted comment that starts with `version:`, among fields that tabs part, is `version:` and
/// `version`. A field after that one is not read. Each of `signature` and `public` is read whole,
/// as base64 of the standard alphabet with its padding.
///
/// # Errors
///
/// Fails, with which of them, where the public half or the signature is no such base64 of a text
/// that the minisign format reads, as one with whitespace around it is not, where the signature
/// is of other bytes or of another key, and where no field of the trusted comment starts with
/// `version:`, or the first that does names another version.
pub fn verify(package: &[u8], signature: &str, public: &str, version: &str) -> Result<(), String> {
    let public = public_half(public)?;
    let signature = Signature::decode(&text(signature, "the signature")?)
        .map_err(|error| format!("the signature can't be read: {error}"))?;
    public
        .verify(package, &signature, true)
        .map_err(|error| format!("the signature is not this key's of these bytes: {error}"))?;
    // The trusted comment is read only now: the key's signature covers it.
    let signed = signature
        .trusted_comment()
        .split('\t')
        .find_map(|field| field.strip_prefix("version:"));
    match signed {
        Some(signed) if signed == version => Ok(()),
        Some(signed) => Err(format!(
            "the signature is for the version {signed}, and the release is {version}"
        )),
        None => Err("the signature names no version".to_owned()),
    }
}

/// `public`, the public half of the key as the build's settings hold it, read whole as an
/// installed app reads it: as base64 of the standard alphabet with its padding, of a text that
/// the minisign format reads.
///
/// # Errors
///
/// Fails, saying which, where `public` is no such base64 of a text, as one with whitespace around
/// it is not, and where the minisign format doesn't read the text.
pub(super) fn public_half(public: &str) -> Result<PublicKey, String> {
    PublicKey::decode(&text(public, "the public half of the key")?)
        .map_err(|error| format!("the public half of the key can't be read: {error}"))
}

/// The text of `encoded`, read whole as base64 of the standard alphabet with its padding.
///
/// # Errors
///
/// Fails, naming `what`, where `encoded` is no such base64 of a text.
fn text(encoded: &str, what: &str) -> Result<String, String> {
    STANDARD
        .decode(encoded)
        .ok()
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .ok_or(format!("{what} is no base64 of a text"))
}

#[cfg(test)]
mod tests {
    use test_support::SigningKey;

    use super::verify;

    #[test]
    fn ops_03_the_signature_of_the_settings_key_for_the_releases_version_passes() {
        let key = SigningKey::generate();
        let signature = key.sign(b"a package", "1.4.0-rc.1");

        assert_eq!(
            verify(b"a package", &signature, &key.public(), "1.4.0-rc.1"),
            Ok(())
        );
    }

    #[test]
    fn ops_03_a_key_or_a_signature_with_whitespace_around_it_fails() {
        let key = SigningKey::generate();
        let signature = key.sign(b"a package", "1.4.0");

        for padded in [
            format!("{signature}\n"),
            format!(" {signature}"),
            format!("{signature}\r\n"),
        ] {
            let failed = verify(b"a package", &padded, &key.public(), "1.4.0").unwrap_err();
            assert!(failed.contains("the signature is no base64"), "{failed}");
        }
        for padded in [format!("{}\n", key.public()), format!("\t{}", key.public())] {
            let failed = verify(b"a package", &signature, &padded, "1.4.0").unwrap_err();
            assert!(
                failed.contains("the public half of the key is no base64"),
                "{failed}"
            );
        }
    }

    #[test]
    fn ops_03_a_signature_of_another_key_fails() {
        let (key, other) = (SigningKey::generate(), SigningKey::generate());
        let signature = other.sign(b"a package", "1.4.0");

        assert!(verify(b"a package", &signature, &key.public(), "1.4.0").is_err());
    }

    #[test]
    fn ops_03_a_signature_of_other_bytes_fails() {
        let key = SigningKey::generate();
        let signature = key.sign(b"a package", "1.4.0");

        assert!(verify(b"another package", &signature, &key.public(), "1.4.0").is_err());
    }

    #[test]
    fn ops_03_a_signature_for_another_version_or_for_none_fails() {
        let key = SigningKey::generate();

        let another = key.sign(b"a package", "1.4.0");
        let failed = verify(b"a package", &another, &key.public(), "1.4.1").unwrap_err();
        assert!(failed.contains("for the version 1.4.0"), "{failed}");

        let none = key.sign_without_version(b"a package");
        let failed = verify(b"a package", &none, &key.public(), "1.4.0").unwrap_err();
        assert!(failed.contains("names no version"), "{failed}");
    }

    #[test]
    fn ops_03_a_key_or_a_signature_that_is_no_text_of_the_format_fails() {
        let key = SigningKey::generate();
        let signature = key.sign(b"a package", "1.4.0");

        for public in ["", "not base64", "bm8ga2V5"] {
            assert!(
                verify(b"a package", &signature, public, "1.4.0").is_err(),
                "{public}"
            );
        }
        for signature in ["", "not base64", "bm8gc2lnbmF0dXJl"] {
            assert!(
                verify(b"a package", signature, &key.public(), "1.4.0").is_err(),
                "{signature}"
            );
        }
    }
}
