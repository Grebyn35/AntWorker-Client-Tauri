//! The mark of a segmented control's chosen option, in the app's own webview, read through a driver,
//! on Linux and on Windows (ADR-0068): the page of a window test lays nothing out.

use app_support::{App, Driver, Key, members_shown};
use serde_json::json;

/// Waits until the role filter of the page of `driver` has `option` chosen, whose mark stands on it,
/// and on no other option, and fails where that doesn't come, as while the words of an option stand
/// beside it.
fn marked(driver: &Driver, option: &str) {
    driver.wait_until(&format!(
        "(() => {{
            const control = document.querySelector('[role=tablist]');
            const chosen = control.querySelector('[aria-selected=true]');
            const box = (element) => element.getBoundingClientRect();
            const mark = box(control.querySelector('[aria-hidden=true]'));
            const near = (one, other) => Math.abs(one - other) < 1;
            return chosen.textContent === '{option}' &&
                near(mark.left, box(chosen).left) &&
                near(mark.right, box(chosen).right) &&
                [...control.querySelectorAll('[role=tab]')].every((tab) => {{
                    const words = document.createRange();
                    words.selectNodeContents(tab);
                    return box(words).left >= box(tab).left && box(words).right <= box(tab).right;
                }});
        }})()"
    ));
}

#[test]
fn components_045_the_mark_stands_on_the_chosen_option_of_a_control_that_the_page_makes_narrower() {
    let window = members_shown(App::built());
    // The click leaves `All` chosen, and gives it focus.
    window.driver.click("[role=tab]");
    marked(&window.driver, "All");

    // At 200%, the page of the smallest window is narrower than the role filter's words ask for.
    window.driver.resize(1100, 600);
    for zoom in [110, 125, 150, 175, 200] {
        let zoomed = window.driver.invoke("plugin:shell|zoom", "{ step: 'in' }");
        assert_eq!(zoomed, json!(["ok", zoom]));
    }

    marked(&window.driver, "All");
    window.driver.press(Key::ArrowLeft);
    marked(&window.driver, "Member");
}
