//! The screens of `sign_in`.

use app_support::{App, Key, Provider, SignIn, challenge, offering, signed_in};
use serde_json::{Value, json};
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
    ("sign_in-providers", |app| {
        let window = with_three_providers(app);
        window
            .driver
            .wait_until("document.querySelectorAll('button').length === 5");
        window
    }),
    ("sign_in-create-account-providers", |app| {
        let window = with_three_providers(app);
        window.driver.press_link("Create account");
        headed(&window, "Create account");
        window
    }),
    ("sign_in-through-a-provider", |app| {
        let provider = Provider::start();
        let window = with_providers(provider.opened_by(app), json!([provider.listed()]));
        window.driver.press_button("Continue with GitHub");
        // The person stays at the provider's page.
        std::mem::forget(provider.person());
        window
            .driver
            .wait_until("document.body.textContent.includes('Waiting for GitHub')");
        window
    }),
    ("sign_in-through-a-provider-in-use", |app| {
        ended_by(app, |window, provider| {
            let refused = Reply::problem(409, "auth.email_in_use", &json!({}));
            window.api.reply("POST /v1/sessions/provider", refused);
            provider.person().sent_back("code=C1");
        })
    }),
    ("sign_in-through-a-provider-unanswered", |app| {
        ended_by(app, |window, provider| {
            let refused = Reply::problem(503, "auth.provider_unavailable", &json!({}));
            window.api.reply("POST /v1/sessions/provider", refused);
            provider.person().sent_back("code=C1");
        })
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
    ("sign_in-confirm-its-you-provider", |app| {
        confirming(app, &Provider::start(), true, false)
    }),
    ("sign_in-confirm-its-you-provider-alone", |app| {
        confirming(app, &Provider::start(), false, false)
    }),
    ("sign_in-confirm-its-you-waiting", |app| {
        let provider = Provider::start();
        let window = confirming(app, &provider, true, false);
        window.driver.press_button("Continue with GitHub");
        // The person stays at the provider's page.
        std::mem::forget(provider.person());
        in_the_dialog(&window, "Waiting for GitHub");
        window
    }),
    ("sign_in-confirm-its-you-code-after-provider", |app| {
        let provider = Provider::start();
        let window = confirming(app, &provider, true, true);
        window.driver.press_button("Continue with GitHub");
        provider.person().sent_back("code=C1");
        in_the_dialog(&window, "GitHub confirmed it");
        window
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

/// Sign in, of a deployment that names terms of service, and lists `providers`.
fn with_providers(app: App, providers: Value) -> SignIn {
    let terms = json!({ "version": "2026-11-01", "url": "https://example.com/terms" });
    let mut capabilities = offering(&terms);
    capabilities["sign_in_providers"] = providers;
    SignIn::shown_offering(app, &capabilities, challenge())
}

/// Sign in, of a deployment that names terms of service, and lists no provider.
fn with_terms(app: App) -> SignIn {
    with_providers(app, json!([]))
}

/// Sign in, of a deployment that lists the three providers of the boards.
fn with_three_providers(app: App) -> SignIn {
    let listed = Provider::start().listed();
    let named = |key: &str, name: &str| {
        let mut provider = listed.clone();
        provider["provider"] = json!(key);
        provider["name"] = json!(name);
        provider
    };
    let providers = [
        named("github", "GitHub"),
        named("google", "Google"),
        named("company", "Company SSO"),
    ];
    with_providers(app, json!(providers))
}

/// Sign in once an attempt through a provider has ended with the line that `ends` has it end with, which
/// takes the window and the provider.
fn ended_by(app: App, ends: fn(&SignIn, &Provider)) -> SignIn {
    let provider = Provider::start();
    let window = with_providers(provider.opened_by(app), json!([provider.listed()]));
    window.driver.press_button("Continue with GitHub");
    ends(&window, &provider);
    window
        .driver
        .wait_until("document.querySelector('[role=alert]') !== null");
    window
}

/// Confirm it's you, over Set up your authenticator app, which asks for the proof as it shows, for an
/// account that is connected to `provider`, and has a password where `password` says, and an authenticator
/// app where `app_kept` does.
fn confirming(app: App, provider: &Provider, password: bool, app_kept: bool) -> SignIn {
    let mut capabilities = offering(&Value::Null);
    capabilities["sign_in_providers"] = json!([provider.listed()]);
    let answer = signed_in(&json!({ "second_factor_setup_required": true }));
    let window = SignIn::shown_offering(provider.opened_by(app), &capabilities, answer);
    let id = "3f2b8c1d-6a5e-4d7c-9b0a-1e2f3a4b5c6d";
    let since = "2026-03-12T10:00:00Z";
    let identities = json!({
        "password": password.then(|| json!({ "id": id, "created_at": since })),
        "providers": [{ "id": id, "provider": "github", "created_at": since }],
    });
    let factors = json!({
        "totp": app_kept.then(|| json!({ "created_at": since, "last_used_at": since })),
        "recovery_codes_left": if app_kept { 8 } else { 0 },
    });
    for (operation, answer) in [
        ("GET /v1/users/me/identities", Reply::json(200, &identities)),
        (
            "GET /v1/users/me/second-factors",
            Reply::json(200, &factors),
        ),
        (
            "POST /v1/users/me/second-factors/totp/setup",
            Reply::problem(403, "request.reauthentication_required", &json!({})),
        ),
    ] {
        window.api.reply(operation, answer);
    }
    window.sign_in();
    in_the_dialog(&window, "Continue with GitHub");
    window
}

/// Waits until the dialog that `window` shows holds `words`.
fn in_the_dialog(window: &SignIn, words: &str) {
    window.driver.wait_until(&format!(
        "document.querySelector('[role=dialog]')?.textContent.includes('{words}')"
    ));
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
