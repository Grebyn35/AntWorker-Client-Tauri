//! The focus of a button that waits, in the app's own webview, read through a driver, on Linux
//! and on Windows (ADR-0068): the page of a window test leaves focus on an element that turned disabled, also once
//! it is disabled no more, and a webview's page doesn't.

use app_support::{Driver, SignIn, held_failure};
use serde_json::{Value, json};
use test_support::Reply;

/// Whether the page shows the line of a wait.
const LINE: &str = "[...document.querySelectorAll('p[role=status]')].some((line) => line.textContent.startsWith('Too many tries.'))";

/// The button that sends the form of Sign in.
const SEND: &str = "form > div:last-child button";

/// Waits until `holds`, an expression, is `true` in the page of `driver`, which then has drawn a
/// frame, and gives the words of the element that has focus, and whether it says that it takes no
/// press.
fn focused_once(driver: &Driver, holds: &str) -> Value {
    driver.wait_until(holds);
    driver.wait_for_a_frame();
    driver.run("return [document.activeElement.textContent, document.activeElement.ariaDisabled];")
}

#[test]
fn components_032_a_click_on_a_button_that_works_leaves_it_the_focus_that_it_holds() {
    let window = SignIn::shown(held_failure());
    window.fill();
    let works = format!("document.querySelector('{SEND}').ariaDisabled === 'true'");

    window.driver.click(SEND);
    let working = json!(["Signing in", "true"]);
    assert_eq!(focused_once(&window.driver, &works), working);
    window.driver.click(SEND);

    assert_eq!(focused_once(&window.driver, &works), working);
    window.api.release();
    let after = focused_once(&window.driver, &format!("!({works})"));
    assert_eq!(after, json!(["Sign in", null]));
}

#[test]
fn components_040_a_button_keeps_its_focus_as_its_wait_begins_and_once_it_ends() {
    // The shortest wait after which the shell sends no further try by itself (SHELL-037).
    let too_many = Reply::problem(429, "request.rate_limited", &json!({}));
    let window = SignIn::shown(too_many.header("Retry-After", "6"));

    window.sign_in();

    let waiting = focused_once(&window.driver, LINE);
    assert_eq!(waiting, json!(["Sign in", "true"]));
    let after = focused_once(&window.driver, &format!("!{LINE}"));
    assert_eq!(after, json!(["Sign in", null]));
}
