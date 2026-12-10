//! The tests of what the check of the settings refuses of the development build's policy.

use serde_json::{Value, json};

use super::{BUILD_SETTINGS, failures_with, no_directive};
use crate::failure::Failure;

/// The address of the development server that the tests give the settings, `build.devUrl`.
const SERVER: &str = "http://localhost:1420";

/// The failures of settings whose development server is at `server`, and whose development
/// build's policy is the installed build's, changed by `change`.
fn development_with(server: &str, change: impl FnOnce(&mut Value)) -> Vec<Failure> {
    failures_with(|settings| {
        settings["build"] = json!({ "devUrl": server });
        let mut policy = settings["app"]["security"]["csp"].clone();
        change(&mut policy);
        settings["app"]["security"]["devCsp"] = policy;
    })
}

/// The failures of settings whose development server is at `server`, and whose development
/// build's policy is the installed build's, but for `directive`, which holds `value`.
fn development(server: &str, directive: &str, value: Value) -> Vec<Failure> {
    development_with(server, |policy| policy[directive] = value)
}

#[test]
fn sec_03_the_development_builds_policy_adds_the_servers_address_and_inline_styles_alone() {
    assert_eq!(
        development(
            SERVER,
            "connect-src",
            json!("ipc: http://ipc.localhost ws://localhost:1420")
        ),
        Vec::new()
    );
    assert_eq!(
        development(SERVER, "img-src", json!("'self' http://localhost:1420")),
        Vec::new()
    );
    assert_eq!(
        development(SERVER, "style-src", json!("'self' 'unsafe-inline'")),
        Vec::new()
    );
    for (directive, sources) in [
        ("script-src", "'self' 'unsafe-inline'"),
        ("script-src", "'self' 'unsafe-eval'"),
        ("style-src", "'self' 'unsafe-eval'"),
        ("connect-src", "ws://localhost:1421"),
        ("connect-src", "ws://example.com:1420"),
        ("img-src", "https://example.com"),
        ("default-src", "*"),
    ] {
        assert_eq!(
            development(SERVER, directive, json!(sources)).len(),
            1,
            "{directive} {sources}"
        );
    }
}

#[test]
fn sec_03_a_development_server_that_is_no_loopback_address_adds_nothing() {
    for address in [
        "http://example.com:1420",
        "https://localhost:1420",
        "http://localhost",
    ] {
        let failures = development(
            address,
            "connect-src",
            json!("ipc: http://ipc.localhost ws://localhost:1420"),
        );
        assert_eq!(failures.len(), 1, "{address}");
    }
}

#[test]
fn sec_03_a_directive_of_the_development_builds_policy_that_is_no_text_fails() {
    let failures = development(SERVER, "default-src", json!(["'none'"]));

    assert_eq!(
        failures,
        [Failure::file(
            BUILD_SETTINGS,
            "the development build's content policy's `default-src` is no text (SEC-03)"
        )]
    );
}

#[test]
fn sec_03_a_development_builds_policy_that_lacks_a_directive_of_the_installed_builds_fails() {
    let failures = development_with(SERVER, |policy| *policy = json!({ "script-src": "'self'" }));

    let lacks = |directive: &str| {
        Failure::file(
            BUILD_SETTINGS,
            format!(
                "the development build's content policy lacks `{directive}`, which the installed build's holds (SEC-03)"
            ),
        )
    };
    assert_eq!(
        failures,
        [
            lacks("connect-src"),
            lacks("default-src"),
            lacks("img-src"),
            lacks("style-src"),
        ]
    );
}

#[test]
fn sec_03_a_development_builds_policy_that_is_no_object_fails() {
    for policy in [
        json!("default-src 'none'"),
        json!(["default-src 'none'"]),
        json!(null),
    ] {
        let failures = development_with(SERVER, |development| *development = policy.clone());

        assert_eq!(
            failures,
            [Failure::file(
                BUILD_SETTINGS,
                "`app.security.devCsp` is no object of directives (SEC-03)"
            )],
            "{policy}"
        );
    }
}

#[test]
fn sec_03_a_development_builds_policy_under_tauris_other_name_for_it_fails() {
    let failures = failures_with(|settings| {
        settings["app"]["security"]["dev-csp"] = json!({ "script-src": "*" })
    });

    assert_eq!(failures.len(), 1, "{failures:?}");
}

#[test]
fn sec_03_a_key_of_the_development_builds_policy_that_is_no_directives_name_fails() {
    for key in ["img-src https://x.example", "font-src;img-src"] {
        // With no source, so that the key alone fails.
        let failures = development(SERVER, key, json!(""));

        assert_eq!(
            failures,
            [no_directive(
                "the development build's content policy's",
                key
            )],
            "{key}"
        );
    }
}
