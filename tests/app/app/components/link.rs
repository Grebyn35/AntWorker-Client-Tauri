//! The focus of a link that waits, in the app's own webview, read through a driver, on Linux
//! and on Windows (ADR-0068): the page of a window test leaves focus on an element that takes none any more, and a
//! webview's page doesn't.

use app_support::{Key, SignIn, held_failure, signed_in};
use serde_json::{Value, json};

/// The operation that Verify your email's link `Sign out` sends.
const SIGN_OUT: &str = "DELETE /v1/users/me/sessions/current";

/// Waits until the link of the page of `window` says that it takes no press, or doesn't, as
/// `waits` says, and gives the words of the element that has focus once the page has drawn it so.
fn focused_once(window: &SignIn, waits: bool) -> Value {
    window.driver.wait_until(&format!(
        "(document.querySelector('[role=link]').ariaDisabled === 'true') === {waits}"
    ));
    window.driver.wait_for_a_frame();
    window
        .driver
        .run("return document.activeElement.textContent;")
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

    window.driver.click("[role=link]");
    assert_eq!(focused_once(&window, true), json!("Sign out"));
    window.driver.click("[role=link]");

    assert_eq!(focused_once(&window, true), json!("Sign out"));
    window.api.release();
    assert_eq!(focused_once(&window, false), json!("Sign out"));
}

#[test]
fn components_043_a_link_keeps_its_focus_while_it_waits_and_once_its_wait_ends() {
    let window = verify_your_email();

    // `Verify`, `Send a new code`, and then `Sign out`.
    for key in [Key::Tab, Key::Tab, Key::Tab, Key::Enter] {
        window.driver.press(key);
    }

    assert_eq!(focused_once(&window, true), json!("Sign out"));
    window.api.release();
    assert_eq!(focused_once(&window, false), json!("Sign out"));
}
