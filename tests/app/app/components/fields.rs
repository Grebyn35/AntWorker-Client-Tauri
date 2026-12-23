//! The focus of a field that waits, in the app's own webview, read through a driver, on Linux
//! and on Windows (ADR-0068): the page of a window test leaves focus on an element that turned disabled, and a
//! webview's page doesn't.

use app_support::{Key, PASSWORD, SignIn, challenge, held_failure};
use serde_json::{Value, json};

/// Sends the form of `window` by Enter in the field that has focus, whose request the stand-in
/// holds, types `1` while it is under way, and again once it has failed, and gives what the element
/// that has focus holds after each, or `null` where it is no field.
fn held_after_each_letter(window: &SignIn) -> [Value; 2] {
    let typed_once_working = |working: bool| {
        let button = "[...document.querySelectorAll('form button')].at(-1)";
        window
            .driver
            .wait_until(&format!("({button}.ariaDisabled === 'true') === {working}"));
        window.driver.wait_for_a_frame();
        window.driver.type_keys("1");
        window.driver.run("return document.activeElement.value;")
    };
    window.driver.press(Key::Enter);
    let meanwhile = typed_once_working(true);
    window.api.release();
    [meanwhile, typed_once_working(false)]
}

#[test]
fn components_042_a_field_keeps_its_focus_and_what_it_holds_while_it_waits_and_takes_a_letter_after()
 {
    let window = SignIn::shown(held_failure());
    window.fill();

    let held = held_after_each_letter(&window);

    assert_eq!(held, [json!(PASSWORD), json!(format!("{PASSWORD}1"))]);
}

#[test]
fn components_042_the_code_boxes_keep_their_focus_and_the_code_while_they_wait_and_take_a_letter_after()
 {
    let window = SignIn::shown(challenge());
    window
        .api
        .reply("POST /v1/sessions/second-factor", held_failure());
    window.type_a_code();

    let held = held_after_each_letter(&window);

    // The last box has the keys, whose digit the letter takes the place of.
    assert_eq!(held, [json!("123456"), json!("123451")]);
}
