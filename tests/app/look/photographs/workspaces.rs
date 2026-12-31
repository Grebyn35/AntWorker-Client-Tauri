//! The screens of `workspaces`.

use app_support::{
    App, Key, LOG, SignIn, acme_read, audit_log_opened, audit_log_shown, creating, five_entries,
    framed, framed_offering, page, settings_opened, settings_shown, three_members, workspace,
};
use serde_json::json;
use test_support::Reply;

use super::Screen;

/// The switcher of the person's workspaces Acme and Side Project, open, with its last row, which creates one.
fn switcher(app: App) -> SignIn {
    let window = framed_offering(
        app,
        &creating(),
        &[workspace("Acme"), workspace("Side Project")],
        three_members,
    );
    window.driver.click(".sidebar__workspace");
    window
        .driver
        .wait_until("document.querySelectorAll('[role=option]').length === 2");
    window
}

/// Waits until the dialog, or the confirmation, that `window` shows holds `words`.
fn in_the_dialog(window: &SignIn, words: &str) {
    window.driver.wait_until(&format!(
        "[...document.querySelectorAll('[role=dialog], [role=alertdialog]')].some((dialog) => dialog.textContent.includes(\"{words}\"))"
    ));
}

/// The dialog that creates a workspace, over No workspace.
fn creating_one(app: App) -> SignIn {
    let window = framed_offering(app, &creating(), &[], |_| ());
    window.driver.press_button("Create workspace");
    window
        .driver
        .wait_until("document.activeElement.name === 'name'");
    window
}

/// The dialog that hands Acme over, once it shows the members.
fn transferring(app: App) -> SignIn {
    let window = settings_shown(app, "owner");
    window.driver.press_button("Transfer ownership");
    window
        .driver
        .wait_until("document.querySelectorAll('[role=option]').length === 2");
    window
}

/// Opens the `number`th filter over the audit log of `window`.
fn filter_opened(window: &SignIn, number: u8) {
    window.driver.click(&format!(
        "main [aria-haspopup=dialog]:nth-of-type({number})"
    ));
}

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("workspaces-switcher", switcher),
    ("workspaces-none", |app| framed(app, &[], |_| ())),
    ("workspaces-none-creating", |app| {
        framed_offering(app, &creating(), &[], |_| ())
    }),
    ("workspaces-create", creating_one),
    ("workspaces-create-refused", |app| {
        let window = creating_one(app);
        window.api.reply(
            "POST /v1/workspaces",
            Reply::problem(
                400,
                "request.invalid_fields",
                &json!({ "errors": [{ "field": "/name", "code": "required", "message": "Enter a name." }] }),
            ),
        );
        // Of spaces alone, as the board has it.
        window.driver.type_keys("   ");
        window.driver.press(Key::Enter);
        in_the_dialog(&window, "Enter a name.");
        window
    }),
    ("workspaces-settings-owner", |app| {
        settings_shown(app, "owner")
    }),
    ("workspaces-settings-admin", |app| {
        settings_shown(app, "admin")
    }),
    ("workspaces-settings-member", |app| {
        settings_shown(app, "member")
    }),
    ("workspaces-settings-loading", |app| {
        let window = settings_opened(app, "owner", acme_read("owner").held());
        window
            .driver
            .wait_until("document.querySelector('main [aria-busy=true]') !== null");
        window
    }),
    ("workspaces-settings-unread", |app| {
        let failed = Reply::problem(500, "request.internal_error", &json!({}));
        let window = settings_opened(app, "owner", failed);
        window
            .driver
            .wait_until("document.querySelector('main [role=alert]') !== null");
        window
    }),
    ("workspaces-leave", |app| {
        let window = settings_shown(app, "admin");
        window.driver.press_button("Leave workspace");
        in_the_dialog(&window, "Leave Acme?");
        window
    }),
    ("workspaces-delete", |app| {
        let window = settings_shown(app, "owner");
        window.driver.press_button("Delete workspace");
        in_the_dialog(&window, "Delete Acme?");
        window
    }),
    ("workspaces-transfer", |app| {
        let window = transferring(app);
        window.driver.click("[role=option]");
        window
            .driver
            .wait_until("document.querySelector('[role=option][aria-selected=true]') !== null");
        window
    }),
    ("workspaces-transfer-nobody", |app| {
        let window = transferring(app);
        window
            .api
            .reply("GET /v1/workspaces/{workspace_id}/members", page(&[]));
        window.driver.type_keys("zoe");
        in_the_dialog(&window, "No members match");
        window
    }),
    ("workspaces-audit-log", |app| {
        audit_log_shown(app, &five_entries(true))
    }),
    ("workspaces-audit-log-without-clients", |app| {
        audit_log_shown(app, &five_entries(false))
    }),
    ("workspaces-audit-log-opened", |app| {
        let window = audit_log_shown(app, &five_entries(true));
        window
            .driver
            .click("[aria-label='Show everything this entry holds']");
        window
            .driver
            .wait_until("document.querySelector('main dl') !== null");
        window
    }),
    ("workspaces-audit-log-loading", |app| {
        let window = audit_log_opened(app, page(&five_entries(true)).held());
        window
            .driver
            .wait_until("document.querySelector(\"[aria-label='Audit log, loading']\") !== null");
        window
    }),
    ("workspaces-audit-log-actions", |app| {
        let window = audit_log_shown(app, &five_entries(true));
        filter_opened(&window, 1);
        in_the_dialog(&window, "Changed a member's role");
        window.driver.click("[role=dialog] input[type=checkbox]");
        in_the_dialog(&window, "1 chosen");
        window
    }),
    ("workspaces-audit-log-who", |app| {
        let window = audit_log_shown(app, &five_entries(true));
        filter_opened(&window, 2);
        in_the_dialog(&window, "Mia Member");
        window
    }),
    ("workspaces-audit-log-when", |app| {
        let window = audit_log_shown(app, &five_entries(true));
        filter_opened(&window, 3);
        in_the_dialog(&window, "Between two days");
        window.driver.click("[role=dialog] input[value=between]");
        in_the_dialog(&window, "From");
        window
    }),
    ("workspaces-audit-log-nothing", |app| {
        let window = audit_log_shown(app, &five_entries(true));
        window.api.reply(LOG, page(&[]));
        filter_opened(&window, 3);
        in_the_dialog(&window, "Between two days");
        window.driver.click("[role=dialog] input[value=today]");
        window.driver.press(Key::Escape);
        window.driver.wait_until(
            "document.querySelector('main').textContent.includes('Nothing matches these filters')",
        );
        window
    }),
];
