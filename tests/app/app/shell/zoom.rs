//! The zoom of the window, read through a driver, on Linux (ADR-0021).

use app_support::{App, Driver, wait_for};
use serde_json::{Value, json};

/// The size of the page that the window draws, in the page's own pixels.
const INNER_SIZE: &str = "return [window.innerWidth, window.innerHeight]";

/// Whether the window's composition file has drawn the window, which it does once the shell has
/// answered what the person chose (NAVIGATION-001).
const DRAWN: &str = "return document.querySelector('#app > div').childElementCount > 0";

/// Waits until the window's composition file has drawn the window of `driver`.
fn drawn(driver: &Driver) {
    wait_for("the window is drawn", || {
        (driver.run(DRAWN) == json!(true)).then_some(())
    });
}

/// The size of the page that the window draws, in the page's own pixels, once the window's
/// composition file has drawn the window, and `null` before.
const INNER_SIZE_ONCE_DRAWN: &str = "return document.querySelector('#app > div').childElementCount > 0 \
     ? [window.innerWidth, window.innerHeight] : null";

/// Waits until the window's composition file has drawn the window of `driver`, and gives the size
/// of the page that the same read of the page saw.
fn size_once_drawn(driver: &Driver) -> Value {
    wait_for("the window is drawn", || {
        let size = driver.run(INNER_SIZE_ONCE_DRAWN);
        (!size.is_null()).then_some(size)
    })
}

/// Waits until the page of `driver` is `size`, which the webview takes after the shell sets the
/// zoom.
fn sized(driver: &Driver, size: &Value) {
    wait_for(&format!("the page takes the size {size}"), || {
        (driver.run(INNER_SIZE) == *size).then_some(())
    });
}

#[test]
fn shell_079_the_window_opens_at_the_zoom_that_the_device_keeps() {
    let app = App::built();
    app.keep_device_store(br#"{"zoom":200}"#);
    let driver = Driver::start(&app);

    let size = size_once_drawn(&driver);

    assert_eq!(size, json!([640, 400]));
}

#[test]
fn shell_079_the_window_opens_at_100_where_the_device_keeps_no_zoom() {
    let app = App::built();
    app.keep_device_store(br#"{"theme":"dark"}"#);
    let driver = Driver::start(&app);

    let size = size_once_drawn(&driver);

    assert_eq!(size, json!([1280, 800]));
}

#[test]
fn shell_078_each_step_sets_the_zoom_of_the_page() {
    let app = App::built();
    let driver = Driver::start(&app);
    drawn(&driver);

    for (step, zoom, size) in [
        ("in", 110, None),
        ("in", 125, Some(json!([1024, 640]))),
        ("reset", 100, Some(json!([1280, 800]))),
        ("out", 90, None),
        ("out", 80, Some(json!([1600, 1000]))),
    ] {
        assert_eq!(
            driver.invoke("plugin:shell|zoom", &format!("{{ step: '{step}' }}")),
            json!(["ok", zoom]),
            "{step}"
        );
        if let Some(size) = size {
            sized(&driver, &size);
        }
    }
}

#[test]
fn shell_077_ctrl_with_the_keys_of_the_zoom_zooms_the_page() {
    let app = App::built();
    let driver = Driver::start(&app);
    drawn(&driver);

    for (key, size) in [
        ("=", None),
        ("=", Some(json!([1024, 640]))),
        ("0", Some(json!([1280, 800]))),
        ("-", None),
        ("-", Some(json!([1600, 1000]))),
        ("+", None),
        ("+", Some(json!([1280, 800]))),
    ] {
        driver.press_with_ctrl(key);
        if let Some(size) = size {
            sized(&driver, &size);
        }
    }
}
