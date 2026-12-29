//! The screens of `sign_in`.

use app_support::{App, Key, SignIn, challenge, offering, signed_in};
use serde_json::json;
use test_support::Reply;

use super::Screen;

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("sign_in", |app| SignIn::shown_by(app, challenge())),
    ("sign_in-two-step-code", |app| {
        let window = SignIn::shown_by(app, challenge());
        window.type_a_code();
        window
    }),
    ("sign_in-create-account", creating),
    ("sign_in-create-account-refused", |app| {
        let window = creating(app);
        let error =
            |field: &str| json!({ "field": field, "code": "invalid", "message": "Refused." });
        let errors = json!({ "errors": [error("/email"), error("/password")] });
        let refused = Reply::problem(400, "request.invalid_fields", &errors);
        window.api.reply("POST /v1/users", refused);
        window.driver.type_keys("Olivia Owner");
        window.driver.press(Key::Tab);
        window.driver.type_keys("owner@example.com");
        window.driver.press(Key::Tab);
        window.driver.type_keys("password1");
        window.driver.press(Key::Enter);
        window
            .driver
            .wait_until("document.querySelectorAll('[role=alert]').length === 2");
        window
    }),
    ("sign_in-forgot-password", forgotten),
    ("sign_in-reset-password", |app| {
        resetting(app, "auth.invalid_reset_code", 401)
    }),
    ("sign_in-reset-password-two-step", |app| {
        resetting(app, "auth.second_factor_missing", 401)
    }),
    ("sign_in-reset-password-terms", |app| {
        resetting(app, "auth.terms_version_not_current", 409)
    }),
    ("sign_in-verify-your-email", |app| {
        owing(
            app,
            &json!({
                "email_verification_required": true,
                "email_to_verify": "owner@example.com",
            }),
        )
    }),
    ("sign_in-set-up-authenticator", |app| {
        let window = SignIn::shown_by(
            app,
            signed_in(&json!({ "second_factor_setup_required": true })),
        );
        let setup = json!({
            "secret": "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
            "uri": "otpauth://totp/Acme:owner@example.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Acme",
            "expires_at": "2026-12-23T10:00:00Z",
        });
        window.api.reply(
            "POST /v1/users/me/second-factors/totp/setup",
            Reply::json(200, &setup),
        );
        window.sign_in();
        window
            .driver
            .wait_until("document.querySelector('canvas, svg[role=img], [role=img]') !== null");
        window
    }),
];

/// Sign in, of a deployment that names terms of service.
fn with_terms(app: App) -> SignIn {
    let terms = json!({ "version": "2026-11-01", "url": "https://example.com/terms" });
    SignIn::shown_offering(app, &offering(&terms), challenge())
}

/// Waits until `window` shows the screen before the app whose heading is `heading`.
fn headed(window: &SignIn, heading: &str) {
    window.driver.wait_until(&format!(
        "document.querySelector('h1').textContent === '{heading}'"
    ));
}

/// Create account.
fn creating(app: App) -> SignIn {
    let window = with_terms(app);
    window.driver.press_link("Create account");
    headed(&window, "Create account");
    window
}

/// Forgot password, with an address in its field.
fn forgotten(app: App) -> SignIn {
    let window = with_terms(app);
    window.driver.press_link("Forgot password?");
    headed(&window, "Forgot password");
    window.driver.type_keys("owner@example.com");
    window
}

/// Reset password, whose reset the API refused with `code`, of `status`.
fn resetting(app: App, code: &str, status: u16) -> SignIn {
    let window = forgotten(app);
    window
        .api
        .reply("POST /v1/password-resets", Reply::empty(202));
    let refused = Reply::problem(status, code, &json!({}));
    window
        .api
        .reply("POST /v1/password-resets/confirm", refused);
    window.driver.press(Key::Enter);
    headed(&window, "Reset password");
    window.driver.type_keys("K7M2 9QXD 4T8R HV3N");
    window.driver.press(Key::Tab);
    window.driver.type_keys("correct horse");
    window.driver.press(Key::Enter);
    window.driver.wait_until(
        "document.querySelector('[role=alert], [role=status]:not(.sr-only), [name=second_factor_code]') !== null",
    );
    window
}

/// The step before the app that an account owes whose session holds `fields`.
fn owing(app: App, fields: &serde_json::Value) -> SignIn {
    let window = SignIn::shown_by(app, signed_in(fields));
    window.sign_in();
    window
        .driver
        .wait_until("document.activeElement.autocomplete === 'one-time-code'");
    window
}
