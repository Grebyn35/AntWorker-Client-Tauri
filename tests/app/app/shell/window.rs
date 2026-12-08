//! The window, read through a driver, on Linux (ADR-0021).

use app_support::{App, Driver, product_name};
use serde_json::json;

/// The size of the page that the window draws.
const INNER_SIZE: &str = "return [window.innerWidth, window.innerHeight]";

#[test]
fn shell_001_one_window_opens_with_the_products_name_at_1280_by_800() {
    let app = App::built();
    let driver = Driver::start(&app);

    assert_eq!(driver.windows(), 1);
    assert_eq!(driver.window_titles(), [product_name()]);
    assert_eq!(driver.run(INNER_SIZE), json!([1280, 800]));
}

#[test]
fn shell_001_the_window_gets_as_small_as_1100_by_600_and_no_smaller() {
    let app = App::built();
    let driver = Driver::start(&app);

    driver.resize(800, 500);

    let size = app_support::wait_for("the window takes its smallest size", || {
        let size = driver.run(INNER_SIZE);
        (size != json!([1280, 800])).then_some(size)
    });
    assert_eq!(size, json!([1100, 600]));
}
