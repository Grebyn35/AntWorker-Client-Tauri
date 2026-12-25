//! The screens of `sign_in`.

use app_support::{App, SignIn, challenge, signed_in};
use serde_json::json;
use test_support::Reply;

use crate::photographs::Screen;

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("sign_in", |app| SignIn::shown_by(app, challenge())),
    ("sign_in-two-step-code", |app| {
        let window = SignIn::shown_by(app, challenge());
        window.type_a_code();
        window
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

/// The step before the app that an account owes whose session holds `fields`.
fn owing(app: App, fields: &serde_json::Value) -> SignIn {
    let window = SignIn::shown_by(app, signed_in(fields));
    window.sign_in();
    window
        .driver
        .wait_until("document.activeElement.autocomplete === 'one-time-code'");
    window
}
