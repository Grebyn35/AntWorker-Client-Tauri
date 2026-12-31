//! The pages of `workspaces`, in the window of an app that a driver drives, over a stand-in for its API.

use serde_json::{Value, json};
use test_support::{Reply, USER};

use crate::app::App;
use crate::sign_in::{SignIn, offering};
use crate::window_frame::{framed_offering, member, page, three_members, workspace};

/// The operation that reads a workspace by its ID.
const BY_ID: &str = "GET /v1/workspaces/{workspace_id}";

/// What `role` may do in a workspace, as the API's permissions name it.
fn permissions(role: &str) -> Value {
    match role {
        "owner" => json!([
            "audit.read",
            "members.read",
            "workspace.delete",
            "workspace.read",
            "workspace.transfer",
            "workspace.update"
        ]),
        "admin" => json!([
            "audit.read",
            "members.read",
            "workspace.leave",
            "workspace.read",
            "workspace.update"
        ]),
        _ => json!(["members.read", "workspace.leave", "workspace.read"]),
    }
}

/// The capabilities of a deployment that lets its users create workspaces.
#[must_use]
pub fn creating() -> Value {
    let mut capabilities = offering(&Value::Null);
    capabilities["features"]["workspace_creation"] = json!(true);
    capabilities
}

/// The answer of a workspace by its ID: Acme, as Olivia Owner reads it, whose role there is `role`.
#[must_use]
pub fn acme_read(role: &str) -> Reply {
    let mut acme = workspace("Acme");
    acme["role"] = json!(role);
    acme["permissions"] = permissions(role);
    acme.as_object_mut()
        .expect("a workspace is an object")
        .remove("joined_at");
    acme["created_at"] = json!("2026-12-01T10:00:00Z");
    Reply::json(200, &acme)
}

/// The page Settings of Acme, of `app`, in which Olivia Owner has the role `role`, whose read by its ID
/// answers `read`, in a deployment that lets its users create workspaces.
///
/// # Panics
///
/// Panics as [`framed_offering`] does.
#[must_use]
pub fn settings_opened(app: App, role: &str, read: Reply) -> SignIn {
    let mut acme = workspace("Acme");
    acme["role"] = json!(role);
    acme["permissions"] = permissions(role);
    let window = framed_offering(
        app,
        &creating(),
        &[acme, workspace("Side Project")],
        |window| {
            three_members(window);
            window.api.reply(BY_ID, read);
        },
    );
    window.driver.press_button("Settings");
    window
        .driver
        .wait_until("document.querySelector('main h1').textContent === 'Settings'");
    window
}

/// The page Settings, as [`settings_opened`] opens it, once its sections show.
///
/// # Panics
///
/// Panics as [`settings_opened`] does.
#[must_use]
pub fn settings_shown(app: App, role: &str) -> SignIn {
    let window = settings_opened(app, role, acme_read(role));
    window
        .driver
        .wait_until("document.querySelectorAll('main h2').length > 1");
    window
}

/// The operation that reads a page of a workspace's log.
pub const LOG: &str = "GET /v1/workspaces/{workspace_id}/audit-entries";

/// The entry of `action`, the `number`th of a log, which `actor` did to `target`, with `details`, and with its
/// client where `client`.
#[must_use]
pub fn entry(
    number: u8,
    action: &str,
    (actor, target): (Option<&str>, Option<&str>),
    details: &Value,
    client: Option<&str>,
) -> Value {
    json!({
        "id": format!("01a2c933-b49d-4a78-96f3-8370a9edb5{number:02x}"),
        "workspace_id": workspace("Acme")["id"],
        "action": action,
        "resource_type": "workspace",
        "resource_id": Value::Null,
        "actor_user_id": actor,
        "target_user_id": target,
        "details": details,
        "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736",
        "created_at": format!("2026-12-{:02}T14:02:11Z", 28 - number),
        "client": client.map(|agent| json!({ "ip": "203.0.113.7", "user_agent": agent })),
    })
}

/// Five entries of a workspace's log, as a reader sees them who may see their clients where `clients`: a role that
/// Olivia Owner changed, an invitation, a renaming by someone who is no member, a refused request, and the leaving
/// of an account that was deleted.
#[must_use]
pub fn five_entries(clients: bool) -> Vec<Value> {
    let browser = clients.then_some(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    );
    let nothing = json!({});
    vec![
        entry(
            1,
            "member.role_changed",
            (Some(USER), Some(USER)),
            &json!({ "from": "member", "to": "admin" }),
            browser,
        ),
        entry(
            2,
            "invitation.created",
            (Some(USER), None),
            &json!({ "role": "member" }),
            browser,
        ),
        entry(
            3,
            "workspace.renamed",
            (Some(USER), None),
            &nothing,
            browser,
        ),
        entry(
            4,
            "access.denied",
            (Some(USER), None),
            &json!({ "permission": "workspace.delete" }),
            browser,
        ),
        entry(5, "member.left", (None, None), &nothing, None),
    ]
}

/// The page Audit log of Acme, of `app`, whose log is read as `log`, for Olivia Owner, who owns it.
///
/// # Panics
///
/// Panics as [`framed_offering`] does.
#[must_use]
pub fn audit_log_opened(app: App, log: Reply) -> SignIn {
    let mut acme = workspace("Acme");
    acme["permissions"] = permissions("owner");
    let mut capabilities = creating();
    capabilities["features"]["invitations"] = json!(true);
    let window = framed_offering(app, &capabilities, &[acme], |window| {
        three_members(window);
        window.api.reply(
            "GET /v1/workspaces/{workspace_id}/members/{user_id}",
            Reply::json(200, &member(USER, "Olivia Owner", "owner")),
        );
        window.api.reply(LOG, log);
    });
    window.driver.press_button("Audit log");
    window
        .driver
        .wait_until("document.querySelector('main h1').textContent === 'Audit log'");
    window
}

/// The page Audit log, as [`audit_log_opened`] opens it, once its table shows a row of each of `entries`.
///
/// # Panics
///
/// Panics as [`audit_log_opened`] does.
#[must_use]
pub fn audit_log_shown(app: App, entries: &[Value]) -> SignIn {
    let window = audit_log_opened(app, page(entries));
    window.driver.wait_until(&format!(
        "document.querySelectorAll(\"[aria-label='Audit log'] [role=row]\").length === {}",
        entries.len() + 1
    ));
    window
}
