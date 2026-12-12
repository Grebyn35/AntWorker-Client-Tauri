//! The `startup` area's part of the shell: the session that the window asks for at its start, the
//! answers to the general refusals of the session's tokens, which refresh the tokens and end the
//! session (ADR-0034), and the answer to whether the person consents to the sending of their
//! telemetry.
//!
//! This is the area's index file (ARCH-10).

mod answers;
mod consent;
mod session;

use std::sync::Arc;

use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Runtime};

use crate::shell::{Answers, Consents};

/// The area's plugin, whose one command gives the window the session (STARTUP-008).
#[must_use]
pub fn plugin<R: Runtime>() -> TauriPlugin<R> {
    tauri::plugin::Builder::new("startup")
        .invoke_handler(tauri::generate_handler![session::session])
        .build()
}

/// The area's answers to the general refusals of the session's tokens, for the app `app`, which
/// the shell's composition file gives the sender (ADR-0034).
#[must_use]
pub fn answers<R: Runtime>(app: &AppHandle<R>) -> Arc<dyn Answers> {
    Arc::new(answers::StartupAnswers::new(app.clone()))
}

/// The area's answer to whether the person consents to the sending of their telemetry, for the
/// app `app`, which the shell's composition file gives the shell (SHELL-049).
#[must_use]
pub fn consents<R: Runtime>(app: &AppHandle<R>) -> Arc<dyn Consents> {
    Arc::new(consent::StartupConsents::new(app.clone()))
}
