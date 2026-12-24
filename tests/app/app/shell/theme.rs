//! The theme of the window itself, whose page is read through a driver, on Linux and on Windows, and
//! whose colors are read on Linux, where the tests' display is their own (ADR-0068).

use app_support::{App, Desktop, Driver, wait_for};
use serde_json::{Value, json};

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

/// A point of the display near the window's corner, from its left and from its top, which no screen
/// before the app draws on.
#[cfg(target_os = "linux")]
const POINT: (u32, u32) = (400, 300);

/// A built app that opens on `desktop`, whose device store keeps the theme `kept`, or isn't there.
fn app_on(desktop: &Desktop, kept: Option<&str>) -> App {
    let app = desktop.opens(App::built());
    match kept {
        Some(theme) => app.keeping_theme(theme),
        None => app,
    }
}

/// Each color that a point of the window's background showed, from the start of an app that
/// [`app_on`] gives until the window has drawn what follows its start's reads (STARTUP-033).
#[cfg(target_os = "linux")]
fn backgrounds(desktop: &Desktop, kept: Option<&str>) -> Vec<[u8; 3]> {
    let app = app_on(desktop, kept);
    let running = app.start();
    let mut seen = Vec::new();
    wait_for("the window is drawn", || {
        let color = running.color_at(POINT.0, POINT.1);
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
            (Some("dark"), dark),
            (Some("light"), light),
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
            (Some("dark"), true),
            (Some("light"), false),
            (None, desktop.is_dark()),
        ] {
            let app = app_on(&desktop, kept);
            let driver = Driver::start(&app);

            assert_eq!(dark(&driver), expected);
            // What `public/theme.js` made of it before the page drew anything, which the window's
            // code leaves as it is.
            let theme = driver.run("return document.documentElement.dataset.theme");
            assert_eq!(theme, json!(if expected { "dark" } else { "light" }));
        }
    }
}

/// Sends the shell the person's choice of `theme` from the page of `driver`, as [`Driver::invoke`]
/// does, and gives what it gives.
fn choose(driver: &Driver, theme: &str) -> Value {
    let choice = format!("{{ choice: {{ theme: '{theme}' }} }}");
    driver.invoke("plugin:shell|choose", &choice)
}

#[test]
fn shell_108_the_window_takes_each_theme_that_the_person_chooses() {
    for desktop in Desktop::each() {
        let app = app_on(&desktop, None);
        let driver = Driver::start(&app);

        for (theme, expected) in [
            ("dark", true),
            ("light", false),
            ("system", desktop.is_dark()),
            ("dark", true),
            ("system", desktop.is_dark()),
        ] {
            assert_eq!(choose(&driver, theme), json!(["ok", null]), "{theme}");

            wait_for(&format!("the window takes the theme {theme}"), || {
                (dark(&driver) == expected).then_some(())
            });
        }
    }
}

/// Makes the page of `driver` see-through, so that the window's own background shows. Under a page
/// whose `color-scheme` is dark from its load, or turned, WebKitGTK draws a color of its own, in the
/// place of the one that the shell gave the webview, until the shell gives it another.
#[cfg(target_os = "linux")]
fn see_through(driver: &Driver) {
    // The page's `color-scheme` stays what it is as the window's theme turns.
    drop(driver.run(
        "const clear = new CSSStyleSheet();
         const scheme = getComputedStyle(document.documentElement).colorScheme;
         clear.replaceSync(`:root { color-scheme: ${scheme} !important }
           *, *::before, *::after { background: transparent !important }`);
         document.adoptedStyleSheets = [clear];",
    ));
}

/// Waits until the window of `driver`, whose page is see-through ([`see_through`]), has `color` as
/// its background.
#[cfg(target_os = "linux")]
fn wait_for_background(driver: &Driver, color: [u8; 3]) {
    wait_for(&format!("the window's background is {color:?}"), || {
        (driver.color_at(POINT.0, POINT.1) == color).then_some(())
    });
}

/// The colors of the page's background in the theme of the setting of `desktop`, and in the other
/// theme, with the name of that other theme.
#[cfg(target_os = "linux")]
fn own_and_other(desktop: &Desktop) -> ([u8; 3], [u8; 3], &'static str) {
    let [light, dark] = canvas::canvases(TOKENS).expect("the tokens hold the two colors");
    if desktop.is_dark() {
        (dark, light, "light")
    } else {
        (light, dark, "dark")
    }
}

#[cfg(target_os = "linux")]
#[test]
fn shell_108_the_windows_background_is_the_pages_in_the_theme_that_the_person_chooses() {
    for desktop in Desktop::each() {
        let (own, other, other_theme) = own_and_other(&desktop);
        let app = app_on(&desktop, None);
        let driver = Driver::start(&app);
        see_through(&driver);

        for (theme, color) in [(other_theme, other), ("system", own)] {
            assert_eq!(choose(&driver, theme), json!(["ok", null]), "{theme}");

            wait_for_background(&driver, color);
        }
    }
}

#[cfg(target_os = "linux")]
#[test]
fn shell_108_the_windows_background_follows_the_systems_setting_while_the_store_keeps_no_theme() {
    for mut desktop in Desktop::each() {
        let (_, after, _) = own_and_other(&desktop);
        let app = app_on(&desktop, None);
        let driver = Driver::start(&app);
        see_through(&driver);

        desktop.change();

        wait_for_background(&driver, after);
    }
}

#[cfg(target_os = "linux")]
#[test]
fn shell_108_the_window_ends_in_the_theme_that_the_store_keeps_once_the_systems_setting_changed() {
    for mut desktop in Desktop::each() {
        // The theme that the store keeps is the setting's, so that a change turns the window away from
        // it. The person chooses it once the page has loaded in the other, so that the shell gives the
        // webview another background than before, which then shows ([`see_through`]).
        let kept = desktop.is_dark();
        let (own, _, other_theme) = own_and_other(&desktop);
        let app = app_on(&desktop, Some(other_theme));
        let driver = Driver::start(&app);
        // The display can show an earlier frame again while the page starts, so the page has drawn what
        // follows its start's reads first (STARTUP-033).
        assert_eq!(app.wait_for_lines("window.drawn", 1).len(), 1);
        see_through(&driver);
        let themes = driver.window_themes();
        let mut given = 1;
        let mut wait_for_given = |more: usize, change: &str| {
            given += more;
            wait_for(&format!("the window has its theme after {change}"), || {
                let seen = themes.seen();
                (seen.len() == given && seen.last() == Some(&kept)).then_some(())
            });
        };
        let choice = choose(&driver, if kept { "dark" } else { "light" });
        assert_eq!(choice, json!(["ok", null]));
        wait_for_given(1, "the choice");
        wait_for_background(&driver, own);

        // GTK gives the theme once each time that it is asked to, whether the window turns or not.
        // The app has it take each setting that the system changes to, and the shell then has it take
        // the kept theme where that setting is another. The app takes the changes in their order, so
        // what it does of the first two is done once the window has turned back after the third.
        for (more, change) in [
            (2, "a change away from it"),
            (1, "a change to it"),
            (2, "a second change away from it"),
        ] {
            desktop.change();
            wait_for_given(more, change);
        }

        driver.wait_for_a_frame();
        assert_eq!(driver.color_at(POINT.0, POINT.1), own);
        wait_for("the page reads the kept theme", || {
            (dark(&driver) == kept).then_some(())
        });
    }
}
