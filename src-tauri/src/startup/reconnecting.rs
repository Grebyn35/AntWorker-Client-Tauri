//! Whether the area reconnects the stream, which it tells the window of each change of, and which
//! its command answers the window (STARTUP-031).

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Emitter, Manager, Runtime, State};

use crate::shell;

/// The message that tells the window whether the area reconnects the stream (STARTUP-031).
const RECONNECTING: &str = "reconnecting";

/// Whether the area reconnects the stream, which the stream's loop sets. The area's plugin gives
/// the app it.
#[derive(Default)]
pub struct Reconnecting(AtomicBool);

/// Holds whether the area of the app `app` reconnects the stream, as `reconnecting` says, and
/// tells the window by the message [`RECONNECTING`] where that changed. Where the message can't be
/// sent, the log gets the line `stream.reconnecting_not_told`, at `error`.
pub fn set<R: Runtime>(app: &AppHandle<R>, reconnecting: bool) {
    let held = app.state::<Reconnecting>();
    if held.0.swap(reconnecting, Ordering::SeqCst) == reconnecting {
        return;
    }
    if let Err(error) = app.emit(RECONNECTING, reconnecting) {
        let kind = shell::FailureKind::of(&error);
        shell::log_error(
            app,
            "stream.reconnecting_not_told",
            &[("kind", kind.name())],
        );
    }
}

/// Whether the area reconnects the stream (STARTUP-031).
#[tauri::command]
pub fn reconnecting(held: State<'_, Reconnecting>) -> bool {
    held.0.load(Ordering::SeqCst)
}
