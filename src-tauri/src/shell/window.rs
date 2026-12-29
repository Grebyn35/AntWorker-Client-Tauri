//! The app's one window.

use tauri::{AppHandle, Runtime, WebviewUrl, WebviewWindowBuilder};

use super::device_store::Theme;
use super::theme;

/// The label by which the window's grants name it.
const LABEL: &str = "main";

/// The size at which the window opens, which is the size that the screens are drawn at.
const OPENS_AT: (f64, f64) = (1280.0, 800.0);

/// The size that the window never gets smaller than.
const NEVER_SMALLER_THAN: (f64, f64) = (1100.0, 600.0);

/// Opens the window in the theme `theme`, with the product's name as its title, and with two settings
/// of WebView2's off, that of a browser's keys and that of keeping what a person types (SHELL-149): the
/// `shell` spec's Design says what each turned off in a run.
/// The window shows once it has its theme and its background (SHELL-107).
///
/// # Errors
///
/// Fails where the system opens no window.
pub fn open<R: Runtime>(app: &AppHandle<R>, theme: Theme) -> tauri::Result<()> {
    let mut builder = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::default())
        .title(&app.package_info().name)
        .inner_size(OPENS_AT.0, OPENS_AT.1)
        .min_inner_size(NEVER_SMALLER_THAN.0, NEVER_SMALLER_THAN.1)
        // WebView2's keys of a browser, such as F5, which reloaded the page, are no keys of UI-10.
        .browser_accelerator_keys(false)
        // WebView2 kept a person's name and address and an email's code in a file, and offered the name and
        // the address to whoever used the device next.
        .general_autofill_enabled(false)
        .theme(theme::of(theme))
        .visible(false);
    // The webview is made with the background where the theme is known before the window is there.
    if let Some(chosen) = theme::of(theme) {
        builder = builder.background_color(theme::background(chosen));
    }
    let window = builder.build()?;
    theme::show(&window, theme);
    window.show()
}
