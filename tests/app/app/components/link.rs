//! The focus of a link that waits, in the app's own webview, read through a driver, on Linux
//! and on Windows (ADR-0068): the page of a window test leaves focus on an element that takes none any more, and a
//! webview's page doesn't.

use app_support::{Key, SignIn, held_failure, signed_in};
use serde_json::{Value, json};

/// The operation that Verify your email's link `Sign out` sends.
const SIGN_OUT: &str = "DELETE /v1/users/me/sessions/current";

/// What finds the link `Sign out`, the last of the two of Verify your email.
const LINK: &str = "[role=link]:last-child";

/// The words of the element that has focus, and whether it says that it takes no press, once the
/// link `Sign out` of the page of `window` says that it takes no press, or doesn't, as `waits` says.
fn focused_once(window: &SignIn, waits: bool) -> Value {
    window.driver.focused_once(&format!(
        "(document.querySelector('{LINK}').ariaDisabled === 'true') === {waits}"
    ))
}

/// Verify your email, once it shows, whose link `Sign out` sends a request that the stand-in holds
/// and then refuses.
fn verify_your_email() -> SignIn {
    let owes =
        json!({ "email_to_verify": "owner@example.com", "email_verification_required": true });
    let window = SignIn::shown(signed_in(&owes));
    window.api.reply(SIGN_OUT, held_failure());
    window.sign_in();
    window.wait_for_code("");
    window
}

#[test]
fn components_043_a_click_on_a_link_that_waits_leaves_it_the_focus_that_it_holds() {
    let window = verify_your_email();

    window.driver.click(LINK);
    assert_eq!(focused_once(&window, true), json!(["Sign out", "true"]));
    window.driver.click(LINK);

    assert_eq!(focused_once(&window, true), json!(["Sign out", "true"]));
    window.api.release();
    assert_eq!(focused_once(&window, false), json!(["Sign out", null]));
}

#[test]
fn components_043_a_link_keeps_its_focus_while_it_waits_and_once_its_wait_ends() {
    let window = verify_your_email();

    // `Verify`, `Send a new code`, `Change email address`, and then `Sign out`.
    for key in [Key::Tab, Key::Tab, Key::Tab, Key::Tab, Key::Enter] {
        window.driver.press(key);
    }

    assert_eq!(focused_once(&window, true), json!(["Sign out", "true"]));
    window.api.release();
    assert_eq!(focused_once(&window, false), json!(["Sign out", null]));
}
