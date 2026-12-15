//! Pages elsewhere: the deployment's terms of service, which the `open_terms` command gives the
//! system's opener at the address of the last capabilities that the sender read, and at no address
//! that the window gives (SHELL-072, SEC-07).

use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::{State, Url};

use super::device::Device;
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::sender::{Sender, is_loopback};

/// The `url` of the `terms_of_service` of the last answer of 200 to `GET /v1/capabilities` that
/// the sender read, as the answer gave it, or none, where that answer named no terms or the sender
/// read none. A thread that panicked while it held the lock left an address or none, each of which
/// is a whole value.
#[derive(Default)]
pub struct Pages(Mutex<Option<String>>);

impl Pages {
    /// Keeps `terms`, the address of the terms of an answer of the capabilities that the sender
    /// read, or none, in the place of what it kept.
    pub fn noted(&self, terms: Option<&str>) {
        *self.0.lock().held() = terms.map(str::to_owned);
    }

    /// What [`Pages::noted`] kept last.
    fn terms(&self) -> Option<String> {
        self.0.lock().held().clone()
    }
}

/// How the opening of a page fails for the window, of which the log has a line.
#[derive(Debug, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum OpenFailure {
    /// The capabilities that the sender read last named no address that the shell may open.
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
    let device = Arc::clone(device.inner());
    tauri::async_runtime::spawn_blocking(move || device.open_page(&address))
        .await
        .unwrap_or_else(|error| Err(FailureKind::of(&error)))
        .map_err(|kind| {
            log.error("page.failed", &[("kind", kind.name())]);
            OpenFailure::NotOpened
        })
}

/// The address that `text` names, where SEC-07 lets the shell open it: one of `https`, and where
/// `debug`, as in a build of Cargo's profile `debug`, one of `http` on a loopback address.
#[must_use]
pub fn openable(text: &str, debug: bool) -> Option<Url> {
    let address = Url::parse(text).ok()?;
    match address.scheme() {
        "https" => Some(address),
        "http" if debug && is_loopback(&address) => Some(address),
        _ => None,
    }
}
