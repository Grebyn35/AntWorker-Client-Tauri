//! The `startup` area's part of the shell: the session that the window asks for at its start, the
//! answers to the general refusals of the session's tokens, which refresh the tokens and end the
//! session, and to three others, which tell the window (ADR-0034), the refresh of the tokens before their access token expires, the stream, and
//! the answer to whether the person consents to the sending of their telemetry.
//!
//! This is the area's index file (ARCH-10).

mod answers;
mod consent;
mod fresh;
mod owing;
mod session;
mod stream;

use std::sync::Arc;

use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Manager, Runtime};

use crate::shell::{Answers, Consents};

/// The area's plugin, whose one command gives the window the session (STARTUP-008), and which
/// gives the app the lock that makes a refresh one at a time (STARTUP-005, STARTUP-011), and
/// whether the account owes a step, on which the stream waits (STARTUP-016).
#[must_use]
pub fn plugin<R: Runtime>() -> TauriPlugin<R> {
    tauri::plugin::Builder::new("startup")
        .invoke_handler(tauri::generate_handler![session::session])
        .setup(|app, _| {
            app.manage(answers::Refreshing::default());
            app.manage(owing::Owing::default());
            Ok(())
        })
        .build()
}

/// Starts the area, once the app is ready to open a window: the refresh of the session's tokens
/// before their access token expires (STARTUP-011), and the stream (STARTUP-013).
pub fn start<R: Runtime>(app: &AppHandle<R>) {
    tauri::async_runtime::spawn(fresh::run(app.clone()));
    tauri::async_runtime::spawn(stream::run(app.clone()));
}

/// The area's answers to the general refusals that UI-06 gives it, for the app `app`, which the
/// shell's composition file gives the sender (ADR-0034).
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
