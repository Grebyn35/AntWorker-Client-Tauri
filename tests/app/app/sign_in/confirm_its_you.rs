//! Esc in Confirm it's you after the API refused a proof that Enter in the password sent, in the
//! app's own webview, read through a driver, on Linux and on Windows (ADR-0068): a dialog takes Esc
//! while it holds focus, and the page of a window test leaves focus on a field that turned
//! disabled, which a webview's page doesn't.

use app_support::{Key, PASSWORD, SignIn, signed_in, wait_for};
use serde_json::json;
use test_support::Reply;

/// Waits until `script`, an expression of the page of `window`, is `true`.
fn wait_until(window: &SignIn, script: &str) {
    wait_for(script, || {
        (window.driver.run(&format!("return {script};")) == json!(true)).then_some(())
    });
}

#[test]
fn sign_in_030_esc_closes_the_dialog_after_a_proof_sent_by_enter_failed_and_while_the_dialog_waits()
{
    let window = SignIn::shown(signed_in(&json!({ "second_factor_setup_required": true })));
    window.api.reply(
        "POST /v1/users/me/second-factors/totp/setup",
        Reply::problem(403, "request.reauthentication_required", &json!({})),
    );
    let too_many = Reply::problem(429, "request.rate_limited", &json!({}));
    window.api.replies(
        "POST /v1/users/me/sessions/current/reauthenticate",
        vec![
            Reply::problem(500, "request.internal_error", &json!({})),
            too_many.header("Retry-After", "720"),
        ],
    );
    window.sign_in();

    for says in ["Couldn't confirm it's you", "Too many tries."] {
        wait_until(
            &window,
            "document.activeElement.name === 'password' && document.querySelector('[role=dialog]') !== null",
        );
        window.driver.type_keys(PASSWORD);
        window.driver.press(Key::Enter);
        wait_until(
            &window,
            &format!("document.querySelector('[role=dialog]').textContent.includes(\"{says}\")"),
        );

        window.driver.press(Key::Escape);

        // `Start again` has focus once the dialog has closed, and asks for the proof again.
        wait_until(
            &window,
            "document.activeElement.textContent === 'Start again' && document.querySelector('[role=dialog]') === null",
        );
        window.driver.press(Key::Enter);
    }
}
