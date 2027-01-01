//! The screens of `invitations`: the tab of the page Members, the dialog that invites someone, the bell's
//! popover, and No workspace.

use app_support::{
    App, Key, SignIn, creating, framed_offering, offering, page, three_members, workspace,
};
use serde_json::{Value, json};
use test_support::{Reply, USER};

use super::Screen;

/// The operations whose answers the screens show.
const INVITATIONS: &str = "GET /v1/workspaces/{workspace_id}/invitations";
const INVITE: &str = "POST /v1/workspaces/{workspace_id}/invitations";
const MEMBER: &str = "GET /v1/workspaces/{workspace_id}/members/{user_id}";
const RECEIVED: &str = "GET /v1/users/me/invitations";
const ACCEPT: &str = "POST /v1/users/me/invitations/{invitation_id}/accept";

/// The time `days` days from now, an hour less, by the clock of `window`, as the contract writes one.
fn in_days(window: &SignIn, days: i64) -> Value {
    window.driver.run(&format!(
        "return new Date(Date.now() + {days} * 86400000 - 3600000).toISOString()"
    ))
}

/// The invitation of Acme numbered `number`, to `email`, at `role`, which ends in `days` days.
fn invitation(window: &SignIn, number: u8, email: &str, role: &str, days: i64) -> Value {
    json!({
        "id": format!("3f2e1d0c-5b4a-4938-8271-6f5e4d3c2b{number:02}"),
        "workspace_id": workspace("Acme")["id"],
        "email": email,
        "role": role,
        "created_at": format!("2026-12-{:02}T10:00:00Z", 28 - number),
        "expires_at": in_days(window, days),
        "inviter_id": USER,
    })
}

/// The invitation of the person's own numbered `number`, to the workspace `name`.
fn received(
    window: &SignIn,
    (number, name): (u8, &str),
    inviter: Option<&str>,
    role: &str,
    days: i64,
) -> Value {
    json!({
        "id": format!("4f2e1d0c-5b4a-4938-8271-6f5e4d3c2b{number:02}"),
        "workspace_id": workspace(name)["id"],
        "workspace_name": name,
        "role": role,
        "expires_at": in_days(window, days),
        "inviter_name": inviter,
    })
}

/// What the API of a screen answers, whose times the clock of the screen's window gives.
type Answer = fn(&SignIn) -> Reply;

/// The three invitations of Acme that the boards draw, the last of which has ended.
fn three(window: &SignIn) -> Reply {
    page(&[
        invitation(window, 1, "zoe@example.com", "member", 6),
        invitation(window, 2, "invitee@example.com", "admin", 2),
        invitation(window, 3, "sam@example.com", "member", -1),
    ])
}

/// The capabilities `of` a deployment, with the feature of invitations.
fn with_invitations(mut of: Value) -> Value {
    of["features"]["invitations"] = json!(true);
    of
}

/// The page Members of Acme, of which Olivia Owner has the role `role`, whose invitations answer `answer`, in a deployment of `capabilities`.
fn members(app: App, role: &str, capabilities: &Value, answer: Answer) -> SignIn {
    let mut acme = workspace("Acme");
    acme["role"] = json!(role);
    let may: &[&str] = match role {
        "member" => &["invitations.read", "members.read"],
        _ => &[
            "invitations.cancel",
            "invitations.create",
            "invitations.read",
            "invitations.update",
            "members.read",
        ],
    };
    acme["permissions"] = json!(may);
    let window = framed_offering(app, capabilities, &[acme], |window| {
        three_members(window);
        window.api.reply(INVITATIONS, answer(window));
        window.api.reply(
            MEMBER,
            Reply::json(
                200,
                &json!({
                    "user_id": USER,
                    "name": "Olivia Owner",
                    "email": "owner@example.com",
                    "role": "owner",
                    "joined_at": "2026-12-01T10:00:00Z",
                }),
            ),
        );
        window.api.reply(RECEIVED, page(&[]));
    });
    window.driver.click("[aria-label='This workspace'] button");
    window
        .driver
        .wait_until("document.querySelectorAll('[role=tab]').length > 4");
    window
}

/// The tab Invitations of Acme, as [`members`] gives the page, once it shows `shows`.
fn tab(app: App, role: &str, answer: Answer, shows: &str) -> SignIn {
    let capabilities = with_invitations(offering(&Value::Null));
    let window = members(app, role, &capabilities, answer);
    window
        .driver
        .click("main [role=tablist] [role=tab]:nth-child(2)");
    holds(&window, "main", shows);
    window
}

/// Waits until an element of `selector` of `window` holds `words`.
fn holds(window: &SignIn, selector: &str, words: &str) {
    window.driver.wait_until(&format!(
        "[...document.querySelectorAll(\"{selector}\")].some((each) => each.textContent.includes(\"{words}\"))"
    ));
}

/// The tab with the boards' three invitations, as an owner reads it.
fn owners(app: App) -> SignIn {
    let window = tab(app, "owner", three, "Expired");
    holds(&window, "main", "Olivia Owner");
    window
}

/// The dialog that invites someone to Acme, over the page of a person of the role `role`, in a deployment of `capabilities`.
fn inviting(app: App, role: &str, capabilities: &Value) -> SignIn {
    let window = members(app, role, capabilities, three);
    window.driver.press_button("Invite people");
    window
        .driver
        .wait_until("document.activeElement.name === 'email'");
    window
}

/// The bell's popover, open, where the person's invitations answer `answer`, once it shows `shows`.
fn bell(app: App, answer: Answer, shows: &str) -> SignIn {
    let capabilities = with_invitations(offering(&Value::Null));
    let window = framed_offering(app, &capabilities, &[workspace("Acme")], |window| {
        three_members(window);
        window.api.reply(RECEIVED, answer(window));
    });
    window.driver.click(".sidebar__action");
    holds(&window, "[role=dialog]", shows);
    window
}

/// Two invitations of the person's own, as the boards draw them.
fn two_received(window: &SignIn) -> [Value; 2] {
    [
        received(
            window,
            (1, "Acme Holdings"),
            Some("Adam Admin"),
            "member",
            6,
        ),
        received(window, (2, "Northwind"), Some("Mia Member"), "admin", 2),
    ]
}

/// No workspace, of a person whose invitations answer `answer`, in a deployment of `capabilities`, once it shows `shows`.
fn none(app: App, capabilities: Value, answer: Answer, shows: &str) -> SignIn {
    let window = framed_offering(app, &with_invitations(capabilities), &[], |window| {
        window.api.reply(RECEIVED, answer(window));
    });
    holds(&window, "main", shows);
    window
}

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("invitations-tab", owners),
    ("invitations-tab-admin", |app| {
        tab(app, "admin", three, "Expired")
    }),
    ("invitations-tab-member", |app| {
        tab(app, "member", three, "Expired")
    }),
    ("invitations-tab-none", |app| {
        tab(app, "owner", |_| page(&[]), "No invitations waiting")
    }),
    ("invitations-tab-unread", |app| {
        let failed: Answer = |_| Reply::problem(500, "request.internal_error", &json!({}));
        tab(app, "owner", failed, "Couldn't load")
    }),
    ("invitations-members", |app| {
        let capabilities = with_invitations(offering(&Value::Null));
        members(app, "owner", &capabilities, three)
    }),
    ("invitations-role", |app| {
        let window = owners(app);
        window
            .driver
            .click("[aria-label='Member, role offered to zoe@example.com']");
        holds(&window, "[role=menu]", "Admin");
        window
    }),
    ("invitations-actions", |app| {
        let window = owners(app);
        window
            .driver
            .click("[aria-label='Actions for the invitation to zoe@example.com']");
        holds(&window, "[role=menu]", "Send again");
        window
    }),
    ("invitations-cancel", |app| {
        let window = owners(app);
        window
            .driver
            .click("[aria-label='Actions for the invitation to zoe@example.com']");
        holds(&window, "[role=menu]", "Cancel invitation");
        window.driver.click("[role=menuitem]:last-of-type");
        holds(&window, "[role=alertdialog]", "Cancel the invitation");
        window
    }),
    ("invitations-invite", |app| {
        inviting(app, "owner", &with_invitations(offering(&Value::Null)))
    }),
    ("invitations-invite-admin", |app| {
        inviting(app, "admin", &with_invitations(offering(&Value::Null)))
    }),
    ("invitations-invite-refused", |app| {
        let window = inviting(app, "owner", &with_invitations(offering(&Value::Null)));
        window.api.reply(
            INVITE,
            Reply::problem(409, "invitations.already_member", &json!({})),
        );
        window.driver.type_keys("mia@example.com");
        window.driver.press(Key::Enter);
        holds(&window, "[role=dialog]", "already a member");
        window
    }),
    ("invitations-invite-too-many", |app| {
        let window = inviting(app, "owner", &with_invitations(offering(&Value::Null)));
        let refusal = Reply::problem(429, "request.rate_limited", &json!({}));
        window
            .api
            .reply(INVITE, refusal.header("Retry-After", "1200"));
        window.driver.type_keys("zoe@example.com");
        window.driver.press(Key::Enter);
        holds(&window, "[role=dialog]", "many invitations");
        window
    }),
    ("invitations-bell", |app| {
        bell(app, |window| page(&two_received(window)), "Northwind")
    }),
    ("invitations-bell-many", |app| {
        let answer: Answer = |window| {
            let [first, second] = two_received(window);
            let more = [
                first,
                second,
                received(
                    window,
                    (3, "Side Project"),
                    Some("Priya Patel"),
                    "member",
                    3,
                ),
                received(window, (4, "Harbour Books"), None, "member", 5),
                received(
                    window,
                    (5, "Juniper Studio"),
                    Some("Noor Haddad"),
                    "member",
                    4,
                ),
                received(window, (6, "Kestrel Labs"), Some("Ivo Marin"), "admin", 7),
            ];
            let next = "cursor_of_the_second_page_of_the_list1";
            Reply::json(200, &json!({ "items": more, "next_cursor": next }))
        };
        bell(app, answer, "Harbour Books")
    }),
    ("invitations-bell-none", |app| {
        bell(app, |_| page(&[]), "Nothing is waiting")
    }),
    ("invitations-bell-void", |app| {
        let window = bell(app, |window| page(&two_received(window)), "Northwind");
        window.api.reply(
            ACCEPT,
            Reply::problem(422, "invitations.expired", &json!({})),
        );
        window.driver.press_button("Accept");
        holds(&window, "[role=dialog]", "no longer valid");
        window
    }),
    ("invitations-none", |app| {
        none(
            app,
            creating(),
            |window| page(&two_received(window)[..1]),
            "Acme Holdings",
        )
    }),
    ("invitations-none-alone", |app| {
        none(
            app,
            offering(&Value::Null),
            |window| page(&two_received(window)),
            "Northwind",
        )
    }),
];
