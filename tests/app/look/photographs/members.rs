//! The screens of `members`: the page, as each role reads it, the two menus of a row, the questions that the
//! second asks, and the toast of a removal.

use app_support::{App, SignIn, framed_offering, member, members_shown, offering, page, workspace};
use serde_json::{Value, json};
use test_support::{Reply, USER};

use super::Screen;

/// The ID of the person numbered `number`.
fn person(number: u8) -> String {
    format!("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c{number:02}")
}

/// The four members of Acme, of whom the person of the session has the role `role`.
fn four(role: &str) -> [Value; 4] {
    let (others, name) = if role == "owner" {
        ("admin", "Adam Admin")
    } else {
        ("owner", "Priya Patel")
    };
    [
        member(&person(3), "Mia Member", "member"),
        member(
            &person(2),
            "Alexandra Constantinopoulos-Featherstonehaugh",
            "admin",
        ),
        member(USER, "Olivia Owner", role),
        member(&person(1), name, others),
    ]
}

/// The page Members of Acme, whose members are [`four`], and where the person may do what the role `role` lets them.
fn managed(app: App, role: &str) -> SignIn {
    let mut acme = workspace("Acme");
    acme["role"] = json!(role);
    acme["permissions"] = match role {
        "owner" => json!([
            "members.read",
            "members.remove",
            "members.update",
            "workspace.transfer"
        ]),
        "admin" => json!(["members.read", "members.remove", "members.update"]),
        _ => json!(["members.read"]),
    };
    let window = framed_offering(app, &offering(&Value::Null), &[acme], |window| {
        window.api.reply(
            "GET /v1/workspaces/{workspace_id}/members",
            page(&four(role)),
        );
    });
    window.driver.click("[aria-label='This workspace'] button");
    window.driver.wait_until(
        "document.querySelectorAll(\"[aria-label='Members'] [role=row]\").length === 5",
    );
    window
}

/// Waits until an element of `selector` of `window` holds `words`.
fn holds(window: &SignIn, selector: &str, words: &str) {
    window.driver.wait_until(&format!(
        "[...document.querySelectorAll(\"{selector}\")].some((each) => each.textContent.includes(\"{words}\"))"
    ));
}

/// The menu that the button named `button` of an owner's page opens.
fn menu(app: App, button: &str) -> SignIn {
    let window = managed(app, "owner");
    window.driver.click(&format!("[aria-label='{button}']"));
    window
        .driver
        .wait_until("document.querySelector('[role=menu]') !== null");
    window
}

/// The question that the `row` of Mia's menu asks, once it shows `words`.
fn question(app: App, row: &str, words: &str) -> SignIn {
    let window = menu(app, "Actions for Mia Member");
    window.driver.click(&format!("[role=menuitem]:{row}"));
    holds(&window, "[role=alertdialog]", words);
    window
}

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("members", members_shown),
    ("members-owner", |app| managed(app, "owner")),
    ("members-admin", |app| managed(app, "admin")),
    ("members-member", |app| managed(app, "member")),
    ("members-role", |app| {
        menu(app, "Member, role of Mia Member")
    }),
    ("members-actions", |app| menu(app, "Actions for Mia Member")),
    ("members-remove", |app| {
        question(app, "last-of-type", "Remove Mia Member")
    }),
    ("members-make-owner", |app| {
        question(app, "first-of-type", "Make Mia Member the owner")
    }),
    ("members-removed", |app| {
        let window = question(app, "last-of-type", "Remove Mia Member");
        window.api.reply(
            "DELETE /v1/workspaces/{workspace_id}/members/{user_id}",
            Reply::empty(204),
        );
        window.driver.press_button("Remove");
        holds(&window, "[role=alertdialog]", "Mia Member removed");
        window
    }),
];
