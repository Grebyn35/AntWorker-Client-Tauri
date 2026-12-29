//! The window once a provider has sent the person's browser back, read of the tests' own display.

use app_support::{App, Provider, product_name, wait_for};

#[test]
fn shell_144_the_window_comes_to_the_front_of_the_browser_also_where_it_was_minimized() {
    let provider = Provider::start();
    let window = provider.offered(App::built());
    let display = window.driver.display();

    for minimized in [false, true] {
        window.driver.press_button("Continue with GitHub");
        let person = provider.person();
        if minimized {
            display.minimize_the_front();
        }
        let browser = display.covered();
        person.sent_back("error=access_denied");

        wait_for("the window is in front", || {
            (display.title_in_front() == product_name()).then_some(())
        });
        window.driver.wait_until(
            "document.body.textContent.includes('Sign-in through GitHub was cancelled.')",
        );
        drop(browser);
    }
}
