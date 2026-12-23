//! The theme of the window itself, whose page is read through a driver, on Linux and on Windows, and
//! whose colors are read on Linux, where the tests' display is their own (ADR-0068).

use app_support::{App, Driver, wait_for};
use serde_json::json;

/// What the display shows where no window is, and where the window's first frame isn't drawn yet.
#[cfg(target_os = "linux")]
const NO_WINDOW: [u8; 3] = [0, 0, 0];

/// The page's background in the light theme, the token `canvas`, in sRGB.
#[cfg(target_os = "linux")]
const LIGHT: [u8; 3] = [241, 242, 243];

/// The page's background in the dark theme.
#[cfg(target_os = "linux")]
const DARK: [u8; 3] = [28, 29, 31];

/// Each color that a point of the window's background showed, from the start of an app whose device
/// store holds `kept` until the window has drawn what follows its start's reads (STARTUP-033).
#[cfg(target_os = "linux")]
fn backgrounds(kept: Option<&[u8]>) -> Vec<[u8; 3]> {
    let app = App::built();
    if let Some(kept) = kept {
        app.keep_device_store(kept);
    }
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
fn shell_107_each_frame_of_the_window_has_the_background_of_the_theme_that_the_device_keeps() {
    assert_eq!(backgrounds(Some(br#"{"theme":"dark"}"#)), [NO_WINDOW, DARK]);
    assert_eq!(
        backgrounds(Some(br#"{"theme":"light"}"#)),
        [NO_WINDOW, LIGHT]
    );
    // The tests' system says nothing of light or dark, which is light.
    assert_eq!(backgrounds(None), [NO_WINDOW, LIGHT]);
}

/// Whether the webview gives the page of `driver` the dark theme as the window's.
fn dark(driver: &Driver) -> bool {
    driver.run("return matchMedia('(prefers-color-scheme: dark)').matches") == json!(true)
}

#[test]
fn shell_107_the_page_reads_the_windows_theme_as_the_systems_from_its_start() {
    for (kept, expected) in [
        (&br#"{"theme":"dark"}"#[..], true),
        (br#"{"theme":"light"}"#, false),
    ] {
        let app = App::built();
        app.keep_device_store(kept);
        let driver = Driver::start(&app);

        assert_eq!(dark(&driver), expected);
        // What `public/theme.js` made of it before the page drew anything.
        let theme = driver.run("return document.documentElement.dataset.theme");
        assert_eq!(theme, json!(if expected { "dark" } else { "light" }));
    }
}

#[test]
fn shell_108_the_window_takes_each_theme_that_the_person_chooses() {
    let app = App::built();
    let driver = Driver::start(&app);
    assert!(!dark(&driver));

    for (theme, expected) in [
        ("dark", true),
        ("light", false),
        ("dark", true),
        ("system", false),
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
