//! The theme of the window itself, which the shell gives it before it shows: the one that the
//! person chose on this device, or the system's. The webview gives it to the page as the media
//! query `prefers-color-scheme`, so the page shows it from its first frame, and the window's
//! background has the page's color of it before the page has drawn anything (ADR-0065), but on the
//! desktops where the webview reads another setting of the system's than Tauri (SHELL-107).

use std::sync::Arc;

use tauri::window::Color;
use tauri::{AppHandle, Manager, Runtime, WebviewWindow};

use super::device_store::{DeviceStore, Theme};
use super::failure::FailureKind;
use super::log::Log;

// `LIGHT` and `DARK`, the color of the page's background in each theme, which the build makes of
// the token `canvas`.
include!(concat!(env!("OUT_DIR"), "/canvas.rs"));

/// The theme of Tauri's that a window shows for `theme`, or `None` for the system's.
pub const fn of(theme: Theme) -> Option<tauri::Theme> {
    match theme {
        Theme::System => None,
        Theme::Light => Some(tauri::Theme::Light),
        Theme::Dark => Some(tauri::Theme::Dark),
    }
}

/// The color of the window's background in `theme`, which is the page's.
pub const fn background(theme: tauri::Theme) -> Color {
    match theme {
        tauri::Theme::Dark => DARK,
        _ => LIGHT,
    }
}

/// Gives `window` the theme `theme`, and the background of the theme that it shows then. Where the
/// window doesn't take one of the two, the log gets the line `theme.unshown`, at `warn`.
pub fn show<R: Runtime>(window: &WebviewWindow<R>, theme: Theme) {
    let shown = window.set_theme(of(theme)).and_then(|()| {
        let theme = of(theme).map_or_else(|| window.theme(), Ok)?;
        window.set_background_color(Some(background(theme)))
    });
    unshown(window.app_handle(), shown);
}

/// Has the main thread give `window` the theme that the shell holds by then, so that of several
/// that the person chose one after another, the window ends in the last.
pub fn show_held<R: Runtime>(window: &WebviewWindow<R>) {
    let target = window.clone();
    let asked = window.run_on_main_thread(move || {
        let theme = target.app_handle().state::<Arc<DeviceStore>>().theme();
        show(&target, theme);
    });
    unshown(window.app_handle(), asked);
}

/// Answers Tauri's word that a window of `app` shows `theme` from now on, as after a change of the
/// system's setting. While the store keeps no theme, each window gets the background of `theme`.
/// While it keeps another than `theme`, each window gets the kept one again: on Linux, a window
/// takes the system's setting as it changes, whatever theme the shell gave it.
pub fn follow<R: Runtime>(app: &AppHandle<R>, theme: tauri::Theme) {
    let kept = app.state::<Arc<DeviceStore>>().theme();
    for window in app.webview_windows().values() {
        match of(kept) {
            None => unshown(app, window.set_background_color(Some(background(theme)))),
            Some(chosen) if chosen != theme => show(window, kept),
            Some(_) => {}
        }
    }
}

/// Gives the log of `app` the line of a window that didn't take its theme, where `shown` failed.
fn unshown<R: Runtime>(app: &AppHandle<R>, shown: tauri::Result<()>) {
    if let Err(error) = shown {
        let kind = FailureKind::of(&error);
        app.state::<Arc<Log>>()
            .warn("theme.unshown", &[("kind", kind.name())]);
    }
}
