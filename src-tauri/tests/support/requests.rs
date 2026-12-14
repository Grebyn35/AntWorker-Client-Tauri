//! What several tests of the requests to the API share: operations of the copy by their names,
//! IDs, requests that the window sends, answers that the stand-in API gives and the window gets,
//! as the copy documents them, the app's identifier, for which the store of secrets keeps the
//! secrets, and the keys that the requests carried.

use std::time::Duration;

use serde_json::{Value, json};
use test_support::{Reply, TRACE_ID, problem_body};

use super::Started;

/// A workspace's ID.
pub const WORKSPACE: &str = "6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";

/// A user's ID.
pub const USER: &str = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

/// A trace ID that no reply of the stand-in gives unless a test gives it.
pub const OTHER_TRACE_ID: &str = "0af7651916cd43dd8448eb211c80319c";

pub const SIGN_IN: &str = "POST /v1/sessions";
pub const PROVIDER: &str = "POST /v1/sessions/provider";
pub const REGISTER: &str = "POST /v1/users";
pub const REFRESH: &str = "POST /v1/sessions/refresh";
pub const SIGN_OUT: &str = "DELETE /v1/users/me/sessions/current";
pub const RESET: &str = "POST /v1/password-resets";
pub const CREATE: &str = "POST /v1/workspaces";
pub const INVITE: &str = "POST /v1/workspaces/{workspace_id}/invitations";
pub const MEMBERS: &str = "GET /v1/workspaces/{workspace_id}/members";
pub const CHANGE_ROLE: &str = "PATCH /v1/workspaces/{workspace_id}/members/{user_id}";
pub const REMOVE: &str = "DELETE /v1/workspaces/{workspace_id}/members/{user_id}";

/// The removal of the person's picture: an operation of the method `DELETE`, which a further try
/// of would do what the first did, and which takes `If-Match`.
pub const REMOVE_AVATAR: &str = "DELETE /v1/users/me/avatar";

/// How long the shell waits for a request's answer, from its first try's start (SHELL-024).
pub const ANSWER_WAIT: Duration = Duration::from_secs(30);

/// When the access token of [`session`] expires: 15 minutes after the time of the stand-in API's
/// `Date` (SHELL-053).
pub const ACCESS_TOKEN_EXPIRES_AT: &str = "2026-12-11T10:15:00Z";

/// A session of [`USER`], as the copy's `SessionResponse` describes one, without its tokens.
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
        "email_verification_required": false,
        "second_factor_setup_required": false,
        "terms_acceptance_due": false,
        "device_id": null,
        "device_name": null,
        "provider": null,
    })
}

/// [`session`] with `fields`, such as its tokens, in the place of its own.
pub fn session_with(fields: &Value) -> Value {
    let mut session = session();
    if let (Some(session), Some(fields)) = (session.as_object_mut(), fields.as_object()) {
        session.extend(fields.clone());
    }
    session
}

/// The app's identifier, for which the store of secrets keeps its secrets.
pub fn app(started: &Started) -> String {
    started.app.config().identifier.clone()
}

/// A member of the workspace, [`USER`], as the copy describes one.
pub fn member() -> Value {
    json!({
        "user_id": USER,
        "name": "Ada",
        "email": "ada@example.com",
        "role": "admin",
        "joined_at": "2026-12-01T10:00:00Z",
    })
}

/// The window's request of [`CHANGE_ROLE`] of [`USER`] in [`WORKSPACE`], to `role`.
pub fn change_role(role: &str) -> Value {
    json!({
        "operation": CHANGE_ROLE,
        "path": { "workspace_id": WORKSPACE, "user_id": USER },
        "body": { "role": role },
        "if_match": "\"7\"",
    })
}

/// The window's request of [`MEMBERS`] in [`WORKSPACE`].
pub fn members() -> Value {
    json!({ "operation": MEMBERS, "path": { "workspace_id": WORKSPACE } })
}

/// A page of the members that holds [`member`], as [`MEMBERS`] answers it.
pub fn page() -> Value {
    json!({ "items": [member()], "next_cursor": null })
}

/// A page that holds no item, as an operation that answers a page answers it.
pub fn empty_page() -> Value {
    json!({ "items": [], "next_cursor": null })
}

/// The window's request of a sign-in with the password `secret`, as `email`.
pub fn sign_in(email: &str) -> Value {
    json!({ "operation": SIGN_IN, "body": { "email": email, "password": "secret" } })
}

/// The window's request of [`REFRESH`], whose body holds no field of the window's.
pub fn refresh() -> Value {
    json!({ "operation": REFRESH, "body": {} })
}

/// Sends `request` of `operation`, which the API refuses with `request.invalid_body`, and gives the
/// body that reached the API.
pub fn sent_refused(started: &Started, operation: &str, request: Value) -> Value {
    started
        .api
        .reply(operation, refused(400, "request.invalid_body"));
    started.send(request).expect_err("the request is refused");
    started
        .api
        .requests()
        .last()
        .expect("the request reached the API")
        .json()
}

/// The body of a sign-in with the password, as `ada@example.com`, that reached the API, which
/// refused it ([`sent_refused`]).
pub fn sign_in_body(started: &Started) -> Value {
    sent_refused(started, SIGN_IN, sign_in("ada@example.com"))
}

/// The window's request of `operation`, which takes no parameter and no body.
pub fn plain(operation: &str) -> Value {
    json!({ "operation": operation })
}

/// The window's request of [`REMOVE`] of the member `user_id` from [`WORKSPACE`].
pub fn remove(user_id: &str) -> Value {
    json!({ "operation": REMOVE, "path": { "workspace_id": WORKSPACE, "user_id": user_id } })
}

/// The window's request of [`PROVIDER`], a sign-in through the provider `google`.
pub fn provider_sign_in() -> Value {
    json!({
        "operation": PROVIDER,
        "body": {
            "provider": "google",
            "code": "code",
            "code_verifier": "a-verifier-of-pkce-that-holds-43-characters-",
            "redirect_uri": "http://127.0.0.1:5000/callback",
        },
    })
}

/// The window's request of [`REGISTER`] of the account of `email`, named `name`.
pub fn register(email: &str, name: &str) -> Value {
    json!({
        "operation": REGISTER,
        "body": { "email": email, "password": "correct horse", "name": name },
    })
}

/// The window's request of [`RESET`], which takes no `Idempotency-Key`.
pub fn reset() -> Value {
    json!({ "operation": RESET, "body": { "email": "ada@example.com" } })
}

/// The window's request of [`CREATE`] of a workspace named `name`.
pub fn create(name: &str) -> Value {
    json!({ "operation": CREATE, "body": { "name": name } })
}

/// The window's request of [`INVITE`], to the workspace `workspace_id`, against the version
/// `etag`.
pub fn invite(workspace_id: &str, etag: &str) -> Value {
    json!({
        "operation": INVITE,
        "path": { "workspace_id": workspace_id },
        "body": { "email": "grace@example.com", "role": "member" },
        "if_match": etag,
    })
}

/// The workspace named `name`, as [`CREATE`] answers it.
pub fn workspace(name: &str) -> Value {
    json!({
        "id": WORKSPACE,
        "name": name,
        "role": "owner",
        "permissions": [],
        "created_at": "2026-12-11T10:00:00Z",
    })
}

/// A refusal of `code`, of `status`, with no `Retry-After`.
pub fn refused(status: u16, code: &str) -> Reply {
    Reply::problem(status, code, &json!({}))
}

/// A refusal of `request.overloaded`, which turns a request away, with no `Retry-After`.
pub fn overloaded() -> Reply {
    refused(503, "request.overloaded")
}

/// A refusal of `code`, of `status`, that the stand-in API sends as it is, without the check of
/// whether the copy documents it for the operation that it answers: only a test of what the client
/// does with an answer that the contract doesn't document gives one, which says so (TEST-04).
pub fn refused_undocumented(status: u16, code: &str) -> Reply {
    Reply::undocumented(
        status,
        "application/problem+json",
        problem_body(status, code).to_string().into_bytes(),
    )
}

/// Two answers that end a read with a failure that is neither of the kind `answered` nor of the
/// kind `no_answer`: a refusal of `request.internal_error`, and an answer of 202 with the body
/// `{}`, which the copy documents for no read, so that only a test of what the client does with an
/// answer that the contract doesn't document gives it (TEST-04).
pub fn read_failures() -> [Reply; 2] {
    let undocumented = Reply::undocumented(202, "application/json", b"{}".to_vec());
    [refused(500, "request.internal_error"), undocumented]
}

/// The answer of the request of `operation`, as the window gets it, whose status is `status` and
/// whose body is `body`.
pub fn answer(operation: &str, status: u16, body: &Value) -> Result<Value, Value> {
    Ok(json!({ "operation": operation, "status": status, "body": body }))
}

/// The refusal of `code`, of `status`, with [`TRACE_ID`], as the window gets it of a request that
/// carried no `traceparent`, with `more` among its fields, where a field of `more` takes the place
/// of the refusal's own of its name.
pub fn refusal(status: u16, code: &str, more: &Value) -> Result<Value, Value> {
    let mut refusal = json!({
        "kind": "refusal",
        "status": status,
        "code": code,
        "trace_id": TRACE_ID,
    });
    if let (Some(refusal), Some(more)) = (refusal.as_object_mut(), more.as_object()) {
        refusal.extend(more.clone());
    }
    Err(refusal)
}

/// The `Idempotency-Key` of each request that the stand-in API took, other than an open of the
/// stream, in their order.
pub fn keys(started: &Started) -> Vec<Option<String>> {
    started
        .api
        .requests()
        .iter()
        .map(|request| request.header("idempotency-key").map(str::to_owned))
        .collect()
}
