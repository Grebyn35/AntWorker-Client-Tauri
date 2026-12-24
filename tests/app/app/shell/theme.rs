//! The theme of the window itself, whose page is read through a driver, on Linux and on Windows, and
//! whose colors are read on Linux, where the tests' display is their own (ADR-0068).

use app_support::{App, Desktop, Driver, wait_for};
use serde_json::json;

/// The colors of the page's background, the token `canvas` in each theme, in sRGB, as the build of
/// the shell makes them of the tokens.
#[cfg(target_os = "linux")]
#[path = "../../../../src-tauri/build/canvas.rs"]
mod canvas;

/// The tokens of the page's look.
#[cfg(target_os = "linux")]
const TOKENS: &str = include_str!("../../../../src/components/tokens.css");

/// What the display shows where no window is, and where the window's first frame isn't drawn yet.
#[cfg(target_os = "linux")]
const NO_WINDOW: [u8; 3] = [0, 0, 0];

/// A device store that keeps the light theme, and one that keeps the dark one.
const KEEPS_LIGHT: &[u8] = br#"{"theme":"light"}"#;
const KEEPS_DARK: &[u8] = br#"{"theme":"dark"}"#;

/// A built app that opens on `desktop`, whose device store holds `kept`, or isn't there.
fn app_on(desktop: &Desktop, kept: Option<&[u8]>) -> App {
    let app = desktop.opens(App::built());
    if let Some(kept) = kept {
        app.keep_device_store(kept);
    }
    app
}

/// Each color that a point of the window's background showed, from the start of an app that
/// [`app_on`] gives until the window has drawn what follows its start's reads (STARTUP-033).
#[cfg(target_os = "linux")]
fn backgrounds(desktop: &Desktop, kept: Option<&[u8]>) -> Vec<[u8; 3]> {
    let app = app_on(desktop, kept);
    let running = app.start();
    let mut seen = Vec::new();
    wait_for("the window is drawn", || {
        // A point near the window's corner, which no screen before the app draws on.
        let color = running.color_at(400, 300);
        if seen.last() != Some(&color) {
            seen.push(color);
        }
        app.log_lines()
            .iter()
            .any(|line| line["event"] == "window.drawn")
            .then_some(())
    });
    seen
}

#[cfg(target_os = "linux")]
#[test]
fn shell_107_each_frame_of_the_window_has_the_background_of_the_kept_theme_or_of_the_systems() {
    let [light, dark] = canvas::canvases(TOKENS).expect("the tokens hold the two colors");
    for desktop in Desktop::each() {
        let of_the_system = if desktop.is_dark() { dark } else { light };
        for (kept, color) in [
            (Some(KEEPS_DARK), dark),
            (Some(KEEPS_LIGHT), light),
            (None, of_the_system),
        ] {
            assert_eq!(backgrounds(&desktop, kept), [NO_WINDOW, color]);
        }
    }
}

/// Whether the webview gives the page of `driver` the dark theme as the window's.
fn dark(driver: &Driver) -> bool {
    driver.run("return matchMedia('(prefers-color-scheme: dark)').matches") == json!(true)
}

#[test]
fn shell_107_the_page_reads_the_windows_theme_as_the_systems_from_its_start() {
    for desktop in Desktop::each() {
        for (kept, expected) in [
            (Some(KEEPS_DARK), true),
            (Some(KEEPS_LIGHT), false),
            (None, desktop.is_dark()),
        ] {
            let driver = Driver::start(&app_on(&desktop, kept));

            assert_eq!(dark(&driver), expected);
            // What `public/theme.js` made of it before the page drew anything, which the window's
            // code leaves as it is.
            let theme = driver.run("return document.documentElement.dataset.theme");
            assert_eq!(theme, json!(if expected { "dark" } else { "light" }));
        }
    }
}

#[test]
fn shell_108_the_window_takes_each_theme_that_the_person_chooses() {
    for desktop in Desktop::each() {
        let driver = Driver::start(&app_on(&desktop, None));

        for (theme, expected) in [
            ("dark", true),
            ("light", false),
            ("system", desktop.is_dark()),
            ("dark", true),
            ("system", desktop.is_dark()),
        ] {
            let answer = driver.invoke(
                "plugin:shell|choose",
                &format!("{{ choice: {{ theme: '{theme}' }} }}"),
            );

            assert_eq!(answer, json!(["ok", null]), "{theme}");
            wait_for(&format!("the window takes the theme {theme}"), || {
                (dark(&driver) == expected).then_some(())
            });
        }
    }
}
