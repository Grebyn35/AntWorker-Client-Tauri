//! The app's one window.

use tauri::{AppHandle, Runtime, WebviewUrl, WebviewWindowBuilder};

/// The label by which the window's grants name it.
const LABEL: &str = "main";

/// The size at which the window opens, which is the size that the screens are drawn at.
const OPENS_AT: (f64, f64) = (1280.0, 800.0);

/// The size that the window never gets smaller than.
const NEVER_SMALLER_THAN: (f64, f64) = (1100.0, 600.0);

/// Opens the window, with the product's name as its title, and with WebView2's setting of a
/// browser's keys off: the `shell` spec's Design says what that turned off in a run.
///
/// # Errors
///
/// Fails where the system opens no window.
pub fn open<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    WebviewWindowBuilder::new(app, LABEL, WebviewUrl::default())
        .title(&app.package_info().name)
        .inner_size(OPENS_AT.0, OPENS_AT.1)
        .min_inner_size(NEVER_SMALLER_THAN.0, NEVER_SMALLER_THAN.1)
        // WebView2's keys of a browser, such as F5, which reloaded the page, are no keys of UI-10.
        .browser_accelerator_keys(false)
        .build()?;
    Ok(())
}
