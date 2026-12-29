//! A sign-in through a provider from the press of its button to the session, in the app's own webview,
//! through the opener that the system names, a browser and the listener of the app (SHELL-142 to
//! SHELL-144).

use app_support::{App, Provider, challenge};
use serde_json::{Value, json};

#[test]
fn sign_in_080_a_person_signs_in_through_a_provider_in_their_browser_and_the_window_carries_on() {
    let provider = Provider::start();
    let window = provider.offered(App::built());
    window.api.reply("POST /v1/sessions/provider", challenge());

    window.driver.press_button("Continue with GitHub");
    let person = provider.person();
    window.driver.wait_until(
        "document.querySelector('[role=status]:not(.sr-only)').textContent === 'Waiting for GitHub in your browser.'",
    );
    person.sent_back("code=C1");

    let page = provider.page_with("Go back to the app");
    assert!(page.contains("You can close this page."), "{page}");
    window
        .driver
        .wait_until("document.querySelector('h1').textContent === 'Two-step verification'");
    let requests = window.api.requests();
    let sent = requests
        .iter()
        .find(|sent| sent.path == "/v1/sessions/provider");
    let body = &sent.expect("the window signs in").body;
    let body: Value = serde_json::from_slice(body).expect("the body is JSON");
    assert_eq!(
        (&body["provider"], &body["code"]),
        (&json!("github"), &json!("C1"))
    );
}
