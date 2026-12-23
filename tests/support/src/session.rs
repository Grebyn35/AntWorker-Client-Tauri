//! A session of an account, as the copy of the contract documents one, which the tests give as the
//! stand-in API's answer.

use serde_json::{Value, json};

/// A user's ID.
pub const USER: &str = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

/// When the access token of [`session`] expires: 15 minutes after the time of the stand-in API's
/// `Date` (SHELL-053).
const ACCESS_TOKEN_EXPIRES_AT: &str = "2026-12-11T10:15:00Z";

/// A session of [`USER`], as the copy's `SessionResponse` describes one, without its tokens.
#[must_use]
pub fn session() -> Value {
    let time = "2026-12-11T10:00:00Z";
    json!({
        "id": "5e4d3c2b-1a09-4f8e-9d7c-6b5a49382716",
        "user_id": USER,
        "created_at": time,
        "access_token_expires_at": ACCESS_TOKEN_EXPIRES_AT,
        "refresh_token_expires_at": time,
        "expires_at": time,
        "authenticated_at": time,
        "email_to_verify": null,
        "email_verification_required": false,
        "second_factor_setup_required": false,
        "terms_acceptance_due": false,
        "device_id": null,
        "device_name": null,
        "provider": null,
    })
}

/// [`session`] with `fields`, such as its tokens, in the place of its own.
#[must_use]
pub fn session_with(fields: &Value) -> Value {
    let mut session = session();
    if let (Some(session), Some(fields)) = (session.as_object_mut(), fields.as_object()) {
        session.extend(fields.clone());
    }
    session
}
