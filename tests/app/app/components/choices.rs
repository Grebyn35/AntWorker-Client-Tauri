//! The color of a checkbox that is checked and of a radio that is chosen, in the app's own webview, read
//! through a driver, on Linux and on Windows (ADR-0068): the page of a window test has no pointer over anything.

use app_support::{App, SignIn, audit_log_shown, five_entries};

/// Opens the `number`th filter over the audit log of `window`, and presses the control that `control` finds in
/// its popover, over which the pointer then stays.
fn chosen_in(window: &SignIn, number: u8, control: &str) {
    window.driver.click(&format!(
        "main [aria-haspopup=dialog]:nth-of-type({number})"
    ));
    window.driver.click(&format!("[role=dialog] {control}"));
}

/// Whether the mark of the first `part`, a checkbox or a radio, that is chosen has the pointer over it, and the
/// color of the token `accent`.
fn is_accent_under_the_pointer(part: &str) -> String {
    format!(
        "(() => {{
            const chosen = document.querySelector('.{part}:has(input:checked)');
            const probe = document.body.appendChild(document.createElement('i'));
            probe.style.color = 'var(--accent)';
            const accent = getComputedStyle(probe).color;
            probe.remove();
            return chosen?.matches(':hover') === true
                && getComputedStyle(chosen.querySelector('.{part}__control')).backgroundColor === accent;
        }})()"
    )
}

#[test]
fn components_055_a_checkbox_that_is_checked_keeps_its_color_under_the_pointer() {
    let window = audit_log_shown(App::built(), &five_entries(true));

    chosen_in(&window, 1, "input[type=checkbox]");

    window
        .driver
        .wait_until(&is_accent_under_the_pointer("checkbox"));
}

#[test]
fn components_055_a_radio_that_is_chosen_keeps_its_color_under_the_pointer() {
    let window = audit_log_shown(App::built(), &five_entries(true));

    chosen_in(&window, 3, "input[value=today]");

    window
        .driver
        .wait_until(&is_accent_under_the_pointer("radio"));
}
