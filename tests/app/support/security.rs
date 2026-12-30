//! The pages Security and Devices of a signed-in person, in the window of an app that a driver drives,
//! over a stand-in for its API, in a deployment that lists the three providers of the boards.

use serde_json::{Value, json};
use test_support::Reply;

use crate::app::App;
use crate::provider::Provider;
use crate::sign_in::{SignIn, offering};
use crate::window_frame::{account_opened, framed_offering, page, three_members, workspace};

/// The ways into an account, as the copy's `Identities` describes them: its password, where `password`
/// says, and the providers of `connected`, by their keys.
#[must_use]
pub fn identities(password: bool, connected: &[&str]) -> Value {
    let way = |number: usize| format!("3f2b8c1d-6a5e-4d7c-9b0a-1e2f3a4b5c{number:02}");
    let providers: Vec<Value> = connected
        .iter()
        .enumerate()
        .map(|(number, key)| {
            json!({ "id": way(number + 1), "provider": key, "created_at": "2026-04-02T10:00:00Z" })
        })
        .collect();
    json!({
        "password": password.then(|| json!({ "id": way(0), "created_at": "2026-03-12T10:00:00Z" })),
        "providers": providers,
    })
}

/// The second factors of an account, as the copy's `SecondFactorsResponse` describes them: an
/// authenticator app with `codes` recovery codes left, or none where it is `None`.
#[must_use]
pub fn second_factors(codes: Option<u8>) -> Value {
    let app =
        json!({ "created_at": "2026-03-12T10:00:00Z", "last_used_at": "2026-12-03T10:00:00Z" });
    json!({ "totp": codes.map(|_| app), "recovery_codes_left": codes.unwrap_or(0) })
}

/// The page Security of `app`, whose reads the API answers with `ways` and `factors`, where the person's
/// browser is `provider`'s, once its title shows. The deployment lists the providers of the boards.
///
/// # Panics
///
/// Panics as [`framed_offering`] does, and where the page doesn't show within the bound.
#[must_use]
pub fn security_opened(app: App, provider: &Provider, ways: Reply, factors: Reply) -> SignIn {
    let window = signed_in_to(provider.opened_by(app), provider, |window| {
        window.api.reply("GET /v1/users/me/identities", ways);
        window.api.reply("GET /v1/users/me/second-factors", factors);
    });
    entry_opened(&window, "Security");
    window
}

/// The page Devices of `app`, whose list the API answers with `sessions`, once its table shows them.
///
/// # Panics
///
/// Panics as [`security_opened`] does.
#[must_use]
pub fn devices_shown(app: App, sessions: &[Value]) -> SignIn {
    let window = signed_in_to(app, &Provider::start(), |window| {
        window
            .api
            .reply("GET /v1/users/me/sessions", page(sessions));
    });
    entry_opened(&window, "Devices");
    window.driver.wait_until(&format!(
        "document.querySelectorAll(\"[aria-label='Devices'] [role=row]\").length === {}",
        sessions.len() + 1
    ));
    window
}

/// The window's frame of a person in Acme, over an API that lists the three providers of the boards, each
/// of which is `provider`, and that `answers` gives the replies of the page that then shows.
fn signed_in_to(app: App, provider: &Provider, answers: impl FnOnce(&SignIn)) -> SignIn {
    let mut capabilities = offering(&Value::Null);
    let named = |key: &str, name: &str| {
        let mut listed = provider.listed();
        listed["provider"] = json!(key);
        listed["name"] = json!(name);
        listed
    };
    capabilities["sign_in_providers"] = json!([
        named("github", "GitHub"),
        named("google", "Google"),
        named("company", "Company SSO"),
    ]);
    framed_offering(app, &capabilities, &[workspace("Acme")], |window| {
        three_members(window);
        answers(window);
    })
}

/// Opens the page `name` of the Account sidebar of `window`.
fn entry_opened(window: &SignIn, name: &str) {
    account_opened(window);
    window.driver.press_button(name);
    window.driver.wait_until(&format!(
        "document.querySelector('main h1').textContent === '{name}'"
    ));
}

/// The three sessions of the board: this device's, one of a long name that began through GitHub, and one
/// of a device that gave no name.
#[must_use]
pub fn three_devices() -> Vec<Value> {
    vec![
        session(1, Some("Olivia's MacBook Pro"), true, None),
        session(
            2,
            Some("The iMac in the second meeting room of the office in Stockholm"),
            false,
            Some("github"),
        ),
        session(3, None, false, None),
    ]
}

/// The session `number` of an account, as the copy's `SessionItem` describes one, of a device that gave
/// `name`, this one where `current`, which began through `provider`, or with a password.
#[must_use]
pub fn session(number: u8, name: Option<&str>, current: bool, provider: Option<&str>) -> Value {
    let day = 29 - number;
    json!({
        "id": format!("1a2b3c4d-00{number:02}-4e5f-8a6b-7c8d9e0f1a2b"),
        "created_at": format!("2026-11-{day}T10:00:00Z"),
        "access_token_expires_at": "2026-12-11T10:00:00Z",
        "refresh_token_expires_at": "2027-01-11T10:00:00Z",
        "expires_at": "2027-06-11T10:00:00Z",
        "authenticated_at": format!("2026-11-{day}T10:00:00Z"),
        "current": current,
        "device_id": null,
        "device_name": name,
        "provider": provider,
    })
}
