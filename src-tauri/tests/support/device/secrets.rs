//! What a test does with the store of secrets of the stand-in for the device: what it holds,
//! what the test puts into it, and its calls that the test makes fail.

use client::FailureKind;

use super::{TestDevice, TestFailure};

/// A call of the store of secrets.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SecretCall {
    /// A read of a secret.
    Read,
    /// A write of a secret.
    Write,
    /// A removal of a secret.
    Remove,
}

impl TestDevice {
    /// What the store of secrets holds for the app `app` under `name`.
    pub fn secret(&self, app: &str, name: &str) -> Option<String> {
        self.state()
            .secrets
            .get(&(app.to_owned(), name.to_owned()))
            .cloned()
    }

    /// Puts `secret` into the store of secrets for the app `app` under `name`, as an earlier
    /// start of the app would have.
    pub fn keep_secret(&self, app: &str, name: &str, secret: &str) {
        self.state()
            .secrets
            .insert((app.to_owned(), name.to_owned()), secret.to_owned());
    }

    /// Makes each call of the store of secrets of the kind `call` fail from here on.
    pub fn fail_secrets(&self, call: SecretCall) {
        self.state().secrets_fail.push(call);
    }

    /// Whether the calls of the store of secrets of the kind `call` fail, as [`Self::fail_secrets`]
    /// made them.
    pub(super) fn secrets_fail(&self, call: SecretCall) -> Result<(), FailureKind> {
        if self.state().secrets_fail.contains(&call) {
            Err(FailureKind::of(&TestFailure))
        } else {
            Ok(())
        }
    }
}
