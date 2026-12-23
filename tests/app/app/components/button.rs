//! The focus of a button that waits, in the app's own webview, read through a driver, on Linux
//! and on Windows (ADR-0068): the page of a window test leaves focus on an element that turned disabled, also once
//! it is disabled no more, and a webview's page doesn't.

use app_support::{Driver, SignIn, wait_for};
use serde_json::{Value, json};
use test_support::Reply;

/// Waits until the page of `driver` shows the line of a wait, or shows none, as `shown` says, and
/// gives the words of the element that has focus then, and whether it says that it takes no press.
fn focused_once(driver: &Driver, shown: bool) -> [Value; 2] {
    let read = "const focused = document.activeElement;
        const lines = [...document.querySelectorAll('p[role=status]')].map((line) => line.textContent);
        return [lines.some((line) => line.startsWith('Too many tries.')), focused.textContent, focused.ariaDisabled];";
    wait_for(&format!("the line of the wait shows: {shown}"), || {
        let mut read = driver.run(read);
        (read[0] == json!(shown)).then(|| [read[1].take(), read[2].take()])
    })
}

#[test]
fn components_040_a_button_keeps_its_focus_as_its_wait_begins_and_once_it_ends() {
    // The shortest wait after which the shell sends no further try by itself (SHELL-037).
    let too_many = Reply::problem(429, "request.rate_limited", &json!({}));
    let window = SignIn::shown(too_many.header("Retry-After", "6"));

    window.sign_in();

    let waiting = focused_once(&window.driver, true);
    assert_eq!(waiting, [json!("Sign in"), json!("true")]);
    let after = focused_once(&window.driver, false);
    assert_eq!(after, [json!("Sign in"), Value::Null]);
}
