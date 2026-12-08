//! A key that signs updates, made where a test runs (ADR-0009).

use std::io::Cursor;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use minisign::KeyPair;

/// A key pair that a test makes for itself. No release is signed with one.
pub struct SigningKey {
    pair: KeyPair,
}

impl SigningKey {
    /// Makes a new key pair.
    ///
    /// # Panics
    ///
    /// Panics where the system gives no random bytes.
    #[must_use]
    pub fn generate() -> Self {
        let pair = KeyPair::generate_unencrypted_keypair().expect("the system gives random bytes");
        Self { pair }
    }

    /// The public half, as a build's settings hold it.
    ///
    /// # Panics
    ///
    /// Panics where the key can't be written as text.
    #[must_use]
    pub fn public(&self) -> String {
        let text = self
            .pair
            .pk
            .to_box()
            .expect("a public key has a text form")
            .to_string();
        STANDARD.encode(text)
    }

    /// The signature of `package` as the package of `version`, as a release names it.
    ///
    /// # Panics
    ///
    /// Panics where the key can't sign.
    #[must_use]
    pub fn sign(&self, package: &[u8], version: &str) -> String {
        let comment = format!("timestamp:0\tfile:package\tversion:{version}");
        let signature = minisign::sign(
            Some(&self.pair.pk),
            &self.pair.sk,
            Cursor::new(package),
            Some(&comment),
            None,
        )
        .expect("an unencrypted key signs");
        STANDARD.encode(signature.to_string())
    }

    /// The signature of `package` whose trusted comment names no version, which an app that
    /// holds a package to the version that it was signed for refuses (SHELL-012).
    ///
    /// # Panics
    ///
    /// Panics where the key can't sign.
    #[must_use]
    pub fn sign_without_version(&self, package: &[u8]) -> String {
        let signature = minisign::sign(
            Some(&self.pair.pk),
            &self.pair.sk,
            Cursor::new(package),
            Some("timestamp:0\tfile:package"),
            None,
        )
        .expect("an unencrypted key signs");
        STANDARD.encode(signature.to_string())
    }
}
