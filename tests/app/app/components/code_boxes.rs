//! The code boxes in the app's own webview, under the content policy of an installed app, read
//! through a driver, on Linux and on Windows (ADR-0068).

use app_support::{SignIn, challenge};
use serde_json::json;

#[test]
fn components_041_the_field_over_the_boxes_draws_none_of_the_code_and_none_of_its_selection() {
    let window = SignIn::shown(challenge());

    window.type_a_code();

    let drawn = window.driver.run(
        "const field = document.activeElement;
         const own = getComputedStyle(field);
         const selected = getComputedStyle(field, '::selection');
         return [field.selectionStart < field.selectionEnd, own.color, own.backgroundColor, own.caretColor,
           selected.color, selected.backgroundColor];",
    );
    let clear = "rgba(0, 0, 0, 0)";
    assert_eq!(drawn, json!([true, clear, clear, clear, clear, clear]));
}
