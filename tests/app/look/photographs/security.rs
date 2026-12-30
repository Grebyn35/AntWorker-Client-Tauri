//! The screens of `security`.

use app_support::{
    App, Key, Provider, SignIn, devices_shown, identities, page, second_factors, security_opened,
    session, three_devices,
};
use serde_json::{Value, json};
use test_support::Reply;

use super::Screen;

/// The operation that starts a setup of an authenticator app.
const SETUP: &str = "POST /v1/users/me/second-factors/totp/setup";

/// The operation that confirms one.
const CONFIRM: &str = "POST /v1/users/me/second-factors/totp/setup/confirm";

/// The answer of 200 that holds `body`.
fn read(body: &Value) -> Reply {
    Reply::json(200, body)
}

/// The refusal `code` of `status`.
fn refused(status: u16, code: &str) -> Reply {
    Reply::problem(status, code, &json!({}))
}

/// The page Security of an account with a password where `password`, the providers of `connected`, and an
/// authenticator app with `codes` recovery codes left, where there is one, once its sections show.
fn security(app: App, password: bool, connected: &[&str], codes: Option<u8>) -> SignIn {
    let window = security_opened(
        app,
        &Provider::start(),
        read(&identities(password, connected)),
        read(&second_factors(codes)),
    );
    window
        .driver
        .wait_until("document.querySelectorAll('main h2').length === 2");
    window
}

/// Presses the button that a screen reader hears as `name`, which says less to the eye.
fn press_named(window: &SignIn, name: &str) {
    window.driver.click(&format!("[aria-label='{name}']"));
}

/// Waits until the dialog, or the confirmation, that `window` shows holds `words`.
fn in_the_dialog(window: &SignIn, words: &str) {
    window.driver.wait_until(&format!(
        "[...document.querySelectorAll('[role=dialog], [role=alertdialog]')].some((dialog) => dialog.textContent.includes(\"{words}\"))"
    ));
}

/// The dialog that changes the password of an account with an authenticator app, with a password typed in
/// each field, and a code.
fn changing(app: App) -> SignIn {
    let window = security(app, true, &["github"], Some(8));
    window.driver.press_button("Change password");
    window
        .driver
        .wait_until("document.activeElement.name === 'password'");
    window.driver.type_keys("correct horse");
    window.driver.press(Key::Tab);
    window.driver.press(Key::Tab);
    window.driver.type_keys("password1");
    window.driver.press(Key::Tab);
    window.driver.press(Key::Tab);
    window.driver.type_keys("482915");
    window
}

/// The dialog that sets an authenticator app up, whose code the API answers with `reply`, once a code was
/// typed and sent and the dialog holds `words`.
fn set_up(app: App, reply: Reply, words: &str) -> SignIn {
    let window = scanning(app, None, "Set up", "Set up authenticator app");
    window.api.reply(CONFIRM, reply);
    window.driver.type_keys("482915");
    window.driver.press(Key::Enter);
    in_the_dialog(&window, words);
    window
}

/// The dialog `title` on a setup to scan, which the button `opener` opens for an account with an app of
/// `codes` recovery codes, or with none.
fn scanning(app: App, codes: Option<u8>, opener: &str, title: &str) -> SignIn {
    let window = security(app, true, &["github"], codes);
    let setup = json!({
        "secret": "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
        "uri": "otpauth://totp/Acme:owner@example.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Acme",
        "expires_at": "2026-12-23T10:00:00Z",
    });
    window.api.reply(SETUP, read(&setup));
    window.driver.press_button(opener);
    in_the_dialog(&window, title);
    window
        .driver
        .wait_until("document.activeElement.autocomplete === 'one-time-code'");
    window
}

/// The recovery codes of an answer.
fn codes() -> Value {
    let codes: Vec<String> = (0..10)
        .map(|number| format!("7K2M-9QXD-4T8R-HV3N-6WPC-1ZB{number}"))
        .collect();
    json!({ "recovery_codes": codes })
}

/// The wait for the page of GitHub, which the person was asked to finish, with the person at it, where
/// `ends` says how that then ends.
fn connecting(app: App, ends: impl FnOnce(&SignIn, &Provider)) -> SignIn {
    let provider = Provider::start();
    let window = security_opened(
        app,
        &provider,
        read(&identities(true, &[])),
        read(&second_factors(None)),
    );
    window
        .driver
        .wait_until("document.querySelector(\"[aria-label='Connect GitHub']\") !== null");
    press_named(&window, "Connect GitHub");
    ends(&window, &provider);
    window
}

/// Waits until the page of `window` holds `words`.
fn on_the_page(window: &SignIn, words: &str) {
    window.driver.wait_until(&format!(
        "document.querySelector('main').textContent.includes(\"{words}\")"
    ));
}

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("security-page", |app| {
        security(app, true, &["github"], None)
    }),
    ("security-two-step", |app| {
        security(app, true, &["github", "gitlab"], Some(8))
    }),
    ("security-by-provider", |app| {
        security(app, false, &["github"], None)
    }),
    ("security-loading", |app| {
        let waits = read(&identities(true, &[])).held();
        let window = security_opened(app, &Provider::start(), waits, read(&second_factors(None)));
        window
            .driver
            .wait_until("document.querySelector('main [aria-busy=true]') !== null");
        window
    }),
    ("security-unread", |app| {
        let failed = || refused(500, "request.internal_error");
        let window = security_opened(app, &Provider::start(), failed(), failed());
        on_the_page(&window, "Couldn't load this page");
        window
    }),
    ("security-one-unread", |app| {
        let window = security_opened(
            app,
            &Provider::start(),
            refused(500, "request.internal_error"),
            read(&second_factors(Some(1))),
        );
        on_the_page(&window, "Couldn't load your sign-in methods.");
        window
    }),
    ("security-connecting", |app| {
        connecting(app, |window, provider| {
            // The person stays at the provider's page.
            std::mem::forget(provider.person());
            on_the_page(window, "Waiting for GitHub");
        })
    }),
    ("security-in-use", |app| {
        connecting(app, |window, provider| {
            window.api.reply(
                "POST /v1/users/me/identities/provider",
                refused(409, "auth.identity_in_use"),
            );
            provider.person().sent_back("code=C1");
            on_the_page(window, "is connected to another account here");
        })
    }),
    ("security-remove-password", |app| {
        let window = security(app, true, &["github", "google"], None);
        press_named(&window, "Remove password");
        in_the_dialog(&window, "Remove your password?");
        window
    }),
    ("security-disconnect", |app| {
        let window = security(app, true, &["github"], None);
        press_named(&window, "Disconnect GitHub");
        in_the_dialog(&window, "Disconnect GitHub?");
        window
    }),
    ("security-change-password", changing),
    ("security-change-password-refused", |app| {
        let window = changing(app);
        window.api.reply(
            "POST /v1/users/me/password/change",
            Reply::problem(
                400,
                "request.invalid_fields",
                &json!({ "errors": [{ "field": "/password", "code": "weak", "message": "Weak." }] }),
            ),
        );
        window.driver.press(Key::Enter);
        in_the_dialog(&window, "too easy to guess");
        window
    }),
    ("security-add-password", |app| {
        let window = security(app, false, &["github"], None);
        window.driver.press_button("Add password");
        in_the_dialog(&window, "Add a password");
        window
    }),
    ("security-set-up", |app| {
        scanning(app, None, "Set up", "Set up authenticator app")
    }),
    ("security-replace", |app| {
        scanning(app, Some(8), "Replace", "Replace authenticator app")
    }),
    ("security-wrong-code", |app| {
        set_up(
            app,
            refused(422, "auth.wrong_code"),
            "That code is not right.",
        )
    }),
    ("security-setup-ran-out", |app| {
        set_up(
            app,
            refused(422, "auth.setup_expired"),
            "This setup has run out",
        )
    }),
    ("security-codes", |app| {
        set_up(app, read(&codes()), "Save your recovery codes")
    }),
    ("security-new-codes", |app| {
        let window = security(app, true, &[], Some(1));
        window.driver.press_button("New recovery codes");
        in_the_dialog(&window, "Get new recovery codes?");
        window
    }),
    ("security-app-required", |app| {
        let window = security(app, true, &[], Some(8));
        window.api.reply(
            "DELETE /v1/users/me/second-factors/totp",
            refused(422, "auth.second_factor_mandatory"),
        );
        press_named(&window, "Remove authenticator app");
        in_the_dialog(&window, "Remove your authenticator app?");
        window.driver.press_button("Remove app");
        on_the_page(&window, "This deployment requires an authenticator app");
        window
    }),
    ("security-devices", |app| {
        devices_shown(app, &three_devices())
    }),
    ("security-devices-one", |app| {
        devices_shown(app, &[session(1, Some("Olivia's MacBook Pro"), true, None)])
    }),
    ("security-devices-none", |app| {
        let window = devices_shown(app, &three_devices());
        window.api.reply("GET /v1/users/me/sessions", page(&[]));
        window.driver.click("main input[type=search]");
        window.driver.type_keys("phone");
        on_the_page(&window, "No devices match");
        window
    }),
    ("security-devices-sign-out", |app| {
        let window = devices_shown(app, &three_devices());
        press_named(&window, "Sign out Unnamed device");
        in_the_dialog(&window, "That device will have to sign in again.");
        window
    }),
];
