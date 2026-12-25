//! The screens of `members`.

use app_support::SignIn;
use serde_json::{Value, json};

use crate::photographs::Screen;
use crate::workspaces::{framed, page, workspace};

/// The area's screens.
pub const SCREENS: &[Screen] = &[("members", |app| {
    let window = framed(app, &[workspace("Acme")], three);
    window
        .driver
        .wait_until("document.querySelectorAll('[role=row]').length === 4");
    window
})];

/// Has the API of `window` give a workspace's members as three, one of them of a long name.
pub fn three(window: &SignIn) {
    let members = [
        member(1, "Olivia Owner", "owner"),
        member(2, "Alexandra Constantinopoulos-Featherstonehaugh", "admin"),
        member(3, "Mia Member", "member"),
    ];
    window
        .api
        .reply("GET /v1/workspaces/{workspace_id}/members", page(&members));
}

/// The member `name`, of `role`, whose ID ends with `number`, as the copy's `Member` describes one.
fn member(number: u8, name: &str, role: &str) -> Value {
    let address = name.to_lowercase().replace(' ', ".");
    json!({
        "user_id": format!("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c{number:02x}"),
        "name": name,
        "email": format!("{address}@example.com"),
        "role": role,
        "joined_at": "2026-12-01T10:00:00Z",
    })
}
