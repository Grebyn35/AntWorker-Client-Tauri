//! Pages elsewhere: what the last capabilities that the sender read say of them, the deployment's
//! terms of service and the providers that a person signs in through, and the opening of one in the
//! system's browser, at no address that the window gives (SEC-07): the terms by the `open_terms`
//! command (SHELL-072), and a provider's page by [`provider`](super::provider).

use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::{State, Url};

use super::device::Device;
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::sender::{Sender, is_loopback};
use crate::contract::schemas::{Capabilities, SignInProvider};

/// The last answer of 200 to `GET /v1/capabilities` that the sender read, or none, where it read none.
/// A thread that panicked while it held the lock left an answer or none, each of which is a whole
/// value.
#[derive(Default)]
pub struct Pages(Mutex<Option<Capabilities>>);

impl Pages {
    /// Keeps `capabilities`, an answer that the sender read, in the place of the one before.
    pub fn noted(&self, capabilities: &Capabilities) {
        *self.0.lock().held() = Some(capabilities.clone());
    }

    /// The `url` of the terms of service, as the answer gave it, where it names terms.
    fn terms(&self) -> Option<String> {
        let kept = self.0.lock().held();
        let terms = kept.as_ref()?.terms_of_service.as_ref()?;
        Some(terms.url.clone())
    }

    /// The provider whose key is `key`, where the answer lists one.
    pub fn provider(&self, key: &str) -> Option<SignInProvider> {
        let kept = self.0.lock().held();
        let listed = &kept.as_ref()?.sign_in_providers;
        listed.iter().find(|each| each.provider == key).cloned()
    }
}

/// How the opening of a page fails for the window, of which the log has a line.
#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
pub enum OpenFailure {
    /// There is no page to open: the capabilities that the sender read last named no address that the shell
    /// may open, or no provider's page waits.
    NoPage,
    /// The system's opener didn't take the address.
    NotOpened,
}

/// Gives the system's opener the address of the terms of service of the last capabilities that
/// the sender read, where it is one that [`openable`] gives, where the async runtime puts blocking
/// work (SHELL-072). Where there is none, the log gets the line `page.refused`, and where the
/// opener doesn't take it, the line `page.failed`, with the kind of the failure, each at `error`
/// and with none of the address.
///
/// # Errors
///
/// Fails, as [`OpenFailure::NoPage`], where there is no address that the shell may open, and as
/// [`OpenFailure::NotOpened`], where the opener doesn't take it.
#[tauri::command]
pub async fn open_terms(
    sender: State<'_, Sender>,
    device: State<'_, Arc<dyn Device>>,
    log: State<'_, Arc<Log>>,
) -> Result<(), OpenFailure> {
    let Some(address) = sender
        .pages()
        .terms()
        .and_then(|terms| openable(&terms, cfg!(debug_assertions)))
    else {
        log.error("page.refused", &[]);
        return Err(OpenFailure::NoPage);
    };
    opened(&address, device.inner(), log.inner()).await
}

/// Gives the system's opener `address`, one that [`openable`] gave, where the async runtime puts blocking
/// work. Where the opener doesn't take it, `log` gets the line `page.failed`, at `error`, with the kind
/// of the failure and none of the address.
///
/// # Errors
///
/// Fails, as [`OpenFailure::NotOpened`], where the opener doesn't take it.
pub async fn opened(address: &Url, device: &Arc<dyn Device>, log: &Log) -> Result<(), OpenFailure> {
    let (address, device) = (address.clone(), Arc::clone(device));
    tauri::async_runtime::spawn_blocking(move || device.open_page(&address))
        .await
        .unwrap_or_else(|error| Err(FailureKind::of(&error)))
        .map_err(|kind| {
            log.error("page.failed", &[("kind", kind.name())]);
            OpenFailure::NotOpened
        })
}

/// The address that `text` names, where SEC-07 lets the shell open it: one of `https`, and where
/// `debug`, as in a build with `debug_assertions` on, one of `http` on a loopback address.
#[must_use]
pub fn openable(text: &str, debug: bool) -> Option<Url> {
    let address = Url::parse(text).ok()?;
    match address.scheme() {
        "https" => Some(address),
        "http" if debug && is_loopback(&address) => Some(address),
        _ => None,
    }
}
