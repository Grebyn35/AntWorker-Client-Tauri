//! The focus of a button that waits, in the app's own webview, read through a driver, on Linux
//! (ADR-0021): the page of a window test leaves focus on an element that turns disabled, where
//! WebKitGTK's has it on the page's body once the element is disabled no more.

use app_support::{App, Driver, Key, api_port, wait_for};
use serde_json::{Value, json};
use test_support::{Reply, StandInApi};

/// What a script reads of the page: the words of the element that has focus, whether that element
/// says that it takes no press, and the words of the line of a wait, or `null` where none shows.
const READ: &str = "const focused = document.activeElement;
  const lines = [...document.querySelectorAll('p[role=status]')].map((line) => line.textContent);
  return [focused.textContent, focused.ariaDisabled, lines.find((line) => line.startsWith('Too many tries.')) ?? null];";

/// Waits until the page of `driver` shows the line of a wait, or shows none, as `shown` says, and
/// gives what [`READ`] reads then of the element that has focus.
fn focused_once(driver: &Driver, shown: bool) -> [Value; 2] {
    wait_for(&format!("the line of the wait shows: {shown}"), || {
        let mut read = driver.run(READ);
        (read[2].is_null() != shown).then(|| [read[0].take(), read[1].take()])
    })
}

#[test]
fn components_040_a_button_keeps_its_focus_as_its_wait_begins_and_once_it_ends() {
    let api = StandInApi::start_on(api_port());
    api.reply(
        "GET /v1/capabilities",
        Reply::json(
            200,
            &json!({ "features": { "email": true }, "sign_in_providers": [], "terms_of_service": null }),
        ),
    );
    // The shortest wait after which the shell sends no further try by itself (SHELL-037).
    api.reply(
        "POST /v1/sessions",
        Reply::problem(429, "request.rate_limited", &json!({})).header("Retry-After", "6"),
    );
    let app = App::built();
    let driver = Driver::start(&app);
    // Sign in gives focus to its first field.
    wait_for("Sign in shows", || {
        (driver.run("return document.activeElement.name") == json!("email")).then_some(())
    });

    // The password's field, `Show password`, and then `Sign in`.
    driver.type_keys("owner@example.com");
    driver.press(Key::Tab);
    driver.type_keys("correct horse");
    driver.press(Key::Tab);
    driver.press(Key::Tab);
    assert_eq!(driver.run(READ)[0], json!("Sign in"));
    driver.press(Key::Enter);

    assert_eq!(
        focused_once(&driver, true),
        [json!("Sign in"), json!("true")]
    );
    assert_eq!(
        focused_once(&driver, false),
        [json!("Sign in"), Value::Null]
    );
}
