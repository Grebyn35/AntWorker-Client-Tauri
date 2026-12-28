//! The screens of `profile`.

use app_support::{
    App, Key, SignIn, account, new_address_typed, photo_chosen, profile_shown, too_many,
};
use serde_json::json;
use test_support::Reply;

use super::Screen;

/// The operation that sends a code to a new address.
const SEND_CODE: &str = "POST /v1/users/me/email/change";

/// The dialog that changes the address, once the API answered its first step with `reply` and what
/// `holds` names shows.
fn code_asked(app: App, reply: Reply, holds: &str) -> SignIn {
    let window = profile_shown(app, false);
    window.api.reply(SEND_CODE, reply);
    new_address_typed(&window);
    window.driver.press(Key::Enter);
    window.driver.wait_until(holds);
    window
}

/// The dialog at its second step.
fn code_sent(app: App) -> SignIn {
    let answer = Reply::json(202, &json!({ "email": "olivia@newmail.example" }));
    code_asked(app, answer, "document.activeElement.name === 'code'")
}

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("profile", |app| profile_shown(app, false)),
    ("profile-photo", |app| profile_shown(app, true)),
    ("profile-photo-refused", |app| {
        let window = profile_shown(app, true);
        let refused = Reply::problem(413, "request.payload_too_large", &json!({}));
        let _directory = photo_chosen(&window, b"a picture", refused);
        window
            .driver
            .wait_until("document.querySelector('main [role=alert]') !== null");
        window
    }),
    ("profile-renamed-elsewhere", |app| {
        let window = profile_shown(app, false);
        window.api.reply(
            "PATCH /v1/users/me",
            Reply::problem(412, "request.precondition_failed", &json!({})),
        );
        let latest = json!({
            "id": test_support::USER,
            "name": "Olivia Owner-Smith",
            "email": "owner@example.com",
            "email_verified": true,
        });
        window
            .api
            .reply("GET /v1/users/me", Reply::json(200, &latest));
        window.driver.click("main input[name=name]");
        window.driver.type_keys(" Jones");
        window.driver.press(Key::Enter);
        window
            .driver
            .wait_until("document.querySelector('main [role=alert]') !== null");
        window
    }),
    ("profile-name-saved", |app| {
        let window = profile_shown(app, false);
        window.api.reply("PATCH /v1/users/me", account(false));
        window.driver.press_button("Save");
        window
            .driver
            .wait_until("document.body.textContent.includes('Name changed')");
        window
    }),
    ("profile-new-address", |app| {
        let window = profile_shown(app, false);
        new_address_typed(&window);
        window
    }),
    ("profile-address-in-use", |app| {
        let refused = Reply::problem(409, "auth.email_in_use", &json!({}));
        let shown = "document.querySelector('[role=dialog] [role=alert]') !== null";
        code_asked(app, refused, shown)
    }),
    ("profile-too-many-codes", |app| {
        let shown =
            "document.querySelector('[role=dialog]').textContent.includes('Too many codes')";
        code_asked(app, too_many("540"), shown)
    }),
    ("profile-code", code_sent),
    ("profile-code-failed", |app| {
        let window = code_sent(app);
        window.api.reply(
            "POST /v1/users/me/email/change/confirm",
            Reply::problem(500, "request.internal_error", &json!({})),
        );
        window.driver.type_keys("K7QM 2XHD 9T4R NV3W");
        window.driver.press(Key::Enter);
        window
            .driver
            .wait_until("document.querySelector('[role=dialog] [role=alert]') !== null");
        window
    }),
];
