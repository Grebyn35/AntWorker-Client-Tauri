//! The theme that the page gives the webview, on Linux, read through a driver (ADR-0021).

use app_support::{App, Driver};
use serde_json::json;

#[test]
fn navigation_002_the_webview_draws_what_it_draws_itself_for_the_theme_that_the_page_shows() {
    for theme in ["light", "dark"] {
        let app = App::built();
        app.keep_device_store(json!({ "theme": theme }).to_string().as_bytes());
        let driver = Driver::start(&app);

        let scheme = driver.run(
            "const page = document.documentElement;
             return [page.dataset.theme, getComputedStyle(page).colorScheme];",
        );

        assert_eq!(scheme, json!([theme, theme]));
    }
}
