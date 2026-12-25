//! The screens of `workspaces`, and the window's frame of a signed-in person, which the screens of
//! the other areas stand in.

use app_support::{App, SignIn, signed_in};
use serde_json::{Value, json};
use test_support::{Reply, USER};

use crate::members;
use crate::photographs::Screen;

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("workspaces-switcher", |app| {
        let window = framed(
            app,
            &[workspace("Acme"), workspace("Side Project")],
            members::three,
        );
        window.driver.click(".sidebar__workspace");
        window
            .driver
            .wait_until("document.querySelectorAll('[role=option]').length === 2");
        window
    }),
    ("workspaces-none", |app| framed(app, &[], |_| ())),
];

/// The workspace `name`, in which the person may read the members, as the copy's `WorkspaceItem`
/// describes one.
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
pub fn page(items: &[Value]) -> Reply {
    Reply::json(200, &json!({ "items": items, "next_cursor": null }))
}

/// The window's frame of `app`, once Olivia Owner signed in, who is in `workspaces`, of which the
/// first opens, over an API that `answers` gives the replies of the page that then shows.
pub fn framed(app: App, workspaces: &[Value], answers: fn(&SignIn)) -> SignIn {
    let window = SignIn::shown_by(app, signed_in(&json!({})));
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
