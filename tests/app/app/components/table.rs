//! The rows of a table that gets narrower, in the app's own webview, read through a driver, on Linux
//! and on Windows (ADR-0068): the page of a window test lays nothing out.

use app_support::{App, Driver, Key, members_shown};
use serde_json::json;

/// The words of each row of the table whose words stand above the row or under it. A cell that has none,
/// such as the last of a row with no menu, is passed over.
const ROWS_TOO_LOW: &str = "return [...document.querySelectorAll('[role=row]')].filter((row) => {
    const { top, bottom } = row.getBoundingClientRect();
    return [...row.children].filter((cell) => cell.textContent !== '').some((cell) => {
        const words = document.createRange();
        words.selectNodeContents(cell);
        const drawn = words.getBoundingClientRect();
        return drawn.top < top || drawn.bottom > bottom;
    });
}).map((row) => row.textContent)";

/// Waits until the sidebar of the window of `driver` is `width` pixels wide.
fn sidebar_takes(driver: &Driver, width: u32) {
    driver.wait_until(&format!(
        "document.querySelector('.sidebar').getBoundingClientRect().width === {width}"
    ));
}

#[test]
fn components_044_the_rows_of_a_table_that_the_sidebar_makes_narrower_hold_their_words() {
    let window = members_shown(App::built());
    // The sidebar's collapse button, which keeps the focus that the click gives it.
    window.driver.click(".sidebar__collapse");
    sidebar_takes(&window.driver, 52);
    // The page is so narrow at 150% that a name of the table takes more lines beside the sidebar than
    // beside its rail.
    for zoom in [110, 125, 150] {
        let zoomed = window.driver.invoke("plugin:shell|zoom", "{ step: 'in' }");
        assert_eq!(zoomed, json!(["ok", zoom]));
    }
    assert_eq!(window.driver.run(ROWS_TOO_LOW), json!([]));

    window.driver.press(Key::Enter);

    sidebar_takes(&window.driver, 224);
    assert_eq!(window.driver.run(ROWS_TOO_LOW), json!([]));
}
