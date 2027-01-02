//! The window's frame of a signed-in person, in the window of an app that a driver drives, over a
//! stand-in for its API.

use serde_json::{Value, json};
use test_support::{Reply, USER};

use crate::app::App;
use crate::driver::Key;
use crate::sign_in::{SignIn, offering, signed_in};

/// The window's frame of `app`, once Olivia Owner signed in, who is in `workspaces`, of which the
/// first opens, over an API that `answers` gives the replies of the page that then shows.
///
/// # Panics
///
/// Panics where the window doesn't show it within the bound, and as [`SignIn::shown`] does.
#[must_use]
pub fn framed(app: App, workspaces: &[Value], answers: fn(&SignIn)) -> SignIn {
    framed_offering(app, &offering(&Value::Null), workspaces, answers)
}

/// The window's frame, as [`framed`] gives it, over an API whose capabilities are `capabilities`.
///
/// # Panics
///
/// Panics as [`framed`] does.
#[must_use]
pub fn framed_offering(
    app: App,
    capabilities: &Value,
    workspaces: &[Value],
    answers: impl FnOnce(&SignIn),
) -> SignIn {
    let window = SignIn::shown_offering(app, capabilities, signed_in(&json!({})));
    let profile = json!({
        "id": USER,
        "name": "Olivia Owner",
        "email": "owner@example.com",
        "email_verified": true,
    });
    window
        .api
        .reply("GET /v1/users/me", Reply::json(200, &profile));
    window.api.reply("GET /v1/workspaces", page(workspaces));
    answers(&window);
    window.sign_in();
    window
        .driver
        .wait_until("document.querySelector('.sidebar__workspace') !== null");
    window
}

/// Opens the Account sidebar of `window`, which shows the sidebar of a workspace, by the keyboard: the
/// account menu, which its control opens, gives focus to `Account`, on which Enter is pressed. The menu,
/// which is a dialog too, has gone from the page then.
///
/// # Panics
///
/// Panics where the menu or the Account sidebar doesn't show within the bound, and where the menu stays.
pub fn account_opened(window: &SignIn) {
    window.driver.click(".sidebar__account");
    window
        .driver
        .wait_until("document.activeElement.textContent === 'Account'");
    window.driver.press(Key::Enter);
    window.driver.wait_until(
        "document.querySelector(\"[aria-label='Account sidebar']\") !== null && document.querySelector('[role=dialog]') === null",
    );
}

/// The workspace `name`, in which the person may read the members, as the copy's `WorkspaceItem`
/// describes one.
#[must_use]
pub fn workspace(name: &str) -> Value {
    let first = name.as_bytes().first().copied().unwrap_or_default();
    json!({
        "id": format!("7c6b5a49-3827-4f16-8e5d-4c3b2a1908{first:02x}"),
        "name": name,
        "role": "owner",
        "permissions": ["members.read", "workspace.read"],
        "joined_at": "2026-12-01T10:00:00Z",
    })
}

/// A list's one page, of `items`.
#[must_use]
pub fn page(items: &[Value]) -> Reply {
    Reply::json(200, &json!({ "items": items, "next_cursor": null }))
}

/// The page Members of `app`, once its table shows three members: Olivia Owner, who signed in, one
/// of a long name, and a third.
///
/// # Panics
///
/// Panics as [`framed`] does.
#[must_use]
pub fn members_shown(app: App) -> SignIn {
    let window = framed(app, &[workspace("Acme")], three_members);
    // By its entry: a product's own page may be the one that opens (NAVIGATION-004).
    window.driver.click("[aria-label='This workspace'] button");
    // The table of the still bars, `Members, loading`, has as many rows.
    window.driver.wait_until(
        "document.querySelectorAll(\"[aria-label='Members'] [role=row]\").length === 4",
    );
    window
}

/// Has the API of `window` give a workspace's members as the three of [`members_shown`].
pub fn three_members(window: &SignIn) {
    let members = [
        member(USER, "Olivia Owner", "owner"),
        member(
            "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c02",
            "Alexandra Constantinopoulos-Featherstonehaugh",
            "admin",
        ),
        member(
            "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c03",
            "Mia Member",
            "member",
        ),
    ];
    window
        .api
        .reply("GET /v1/workspaces/{workspace_id}/members", page(&members));
}

/// The member `name`, of `role`, whose ID is `id`, as the copy's `Member` describes one.
#[must_use]
pub fn member(id: &str, name: &str, role: &str) -> Value {
    let address = name.to_lowercase().replace(' ', ".");
    json!({
        "user_id": id,
        "name": name,
        "email": format!("{address}@example.com"),
        "role": role,
        "joined_at": "2026-12-01T10:00:00Z",
    })
}
