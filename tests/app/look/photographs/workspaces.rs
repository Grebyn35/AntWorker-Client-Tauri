//! The screens of `workspaces`.

use app_support::{framed, three_members, workspace};

use super::Screen;

/// The area's screens.
pub const SCREENS: &[Screen] = &[
    ("workspaces-switcher", |app| {
        let window = framed(
            app,
            &[workspace("Acme"), workspace("Side Project")],
            three_members,
        );
        window.driver.click(".sidebar__workspace");
        window
            .driver
            .wait_until("document.querySelectorAll('[role=option]').length === 2");
        window
    }),
    ("workspaces-none", |app| framed(app, &[], |_| ())),
];
