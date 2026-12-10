use serde_json::json;

use super::*;
use crate::fixture::Tree;

/// The settings of the build of an installer that the repository holds: where Tauri's bundler
/// takes the notices from.
fn bundle() -> Value {
    json!({ "bundle": { "resources": { "../target/notices/": "licenses/" } } })
}

/// The build's settings that the rules ask for.
fn right() -> Value {
    json!({
        "app": { "security": { "csp": {
            "default-src": "'none'",
            "script-src": "'self'",
            "style-src": "'self'",
            "img-src": "'self'",
            "connect-src": "ipc: http://ipc.localhost",
        } } },
        "plugins": { "updater": {
            "endpoints": ["https://example.com/latest.json"],
            "requireSignedVersion": true,
        } },
    })
}

/// The failures of a repository whose settings are the right ones, changed by `change`, and whose
/// settings of the build of an installer are `bundle`.
fn failures_with_bundle(change: impl FnOnce(&mut Value), bundle: &Value) -> Vec<Failure> {
    let mut settings = right();
    change(&mut settings);
    let tree = Tree::empty();
    tree.write(SETTINGS, &settings.to_string())
        .write(BUNDLE, &bundle.to_string());
    check(tree.root())
}

/// The failures of a repository whose settings are the right ones, changed by `change`, and whose
/// settings of the build of an installer are [`bundle`].
fn failures_with(change: impl FnOnce(&mut Value)) -> Vec<Failure> {
    failures_with_bundle(change, &bundle())
}

/// The failures of a repository whose settings are the right ones, and whose settings of the
/// build of an installer are [`bundle`], changed by `change`.
fn failures_with_installers(change: impl FnOnce(&mut Value)) -> Vec<Failure> {
    let mut installers = bundle();
    change(&mut installers);
    failures_with_bundle(|_| {}, &installers)
}

#[test]
fn sec_03_a_header_or_a_looser_policy_in_the_installers_settings_fails() {
    assert_eq!(failures_with_installers(|_| {}), Vec::new());
    for (change, failure) in [
        (
            json!({ "app": { "security": { "headers": { "X-Content-Type-Options": "nosniff" } } } }),
            "`app.security.headers` sets headers of the window's files beside the content policy (SEC-03)",
        ),
        (
            json!({ "app": { "security": { "csp": { "img-src": "'self' https:" } } } }),
            "the content policy's `img-src` allows `https:` (SEC-03)",
        ),
        (
            json!({ "app": { "security": { "csp": { "style-src": "'self' 'unsafe-inline'" } } } }),
            "the content policy's `style-src` allows `'unsafe-inline'` (SEC-03)",
        ),
        (
            json!({ "app": { "security": { "csp": null } } }),
            "`app.security.csp` is no object of directives (SEC-03)",
        ),
        (
            json!({ "app": { "security": { "csp": "default-src *" } } }),
            "`app.security.csp` is no object of directives (SEC-03)",
        ),
    ] {
        let failures = failures_with_installers(|installers| {
            installers["app"] = change["app"].clone();
        });

        assert_eq!(failures, [Failure::file(BUNDLE, failure)], "{change}");
    }
}

#[test]
fn sec_10_a_setting_of_the_installers_that_loosens_the_updates_fails() {
    for (updater, failure) in [
        (
            json!({ "dangerousInsecureTransportProtocol": true }),
            "`plugins.updater.dangerousInsecureTransportProtocol` is on (SEC-10)",
        ),
        (
            json!({ "endpoints": ["http://example.com/latest.json"] }),
            "the app asks for updates at \"http://example.com/latest.json\", which is not HTTPS (SEC-10)",
        ),
        (
            json!({ "requireSignedVersion": null }),
            "`plugins.updater.requireSignedVersion` is not on (SEC-10)",
        ),
    ] {
        let failures = failures_with_installers(|installers| {
            installers["plugins"] = json!({ "updater": updater.clone() });
        });

        assert_eq!(failures, [Failure::file(BUNDLE, failure)], "{updater}");
    }
}

#[test]
fn sec_03_settings_of_an_installer_or_of_one_system_that_the_check_doesnt_read_fail() {
    let tree = Tree::empty();
    tree.write(SETTINGS, "{}");
    let failures = check(tree.root());
    assert!(
        failures
            .iter()
            .any(|failure| failure.to_string().starts_with(&format!("{BUNDLE}: "))),
        "{failures:?}"
    );
    tree.write(SETTINGS, &right().to_string())
        .write(BUNDLE, "{ \"bundle\": ");
    let failures = check(tree.root());
    assert_eq!(failures.len(), 1, "{failures:?}");
    assert!(
        failures[0].to_string().starts_with(&format!("{BUNDLE}: ")),
        "{failures:?}"
    );

    for name in [
        "tauri.linux.conf.json",
        "tauri.windows.conf.json5",
        "Tauri.macos.toml",
        "tauri.ios.conf.json",
    ] {
        let tree = Tree::empty();
        tree.write(SETTINGS, &right().to_string())
            .write(BUNDLE, &bundle().to_string())
            .write(&format!("src-tauri/{name}"), "{}")
            .write(&format!("src-tauri/other/{name}"), "{}")
            .write("src-tauri/tauri.web.conf.json", "{}");

        assert_eq!(
            check(tree.root()),
            [Failure::file(
                &format!("src-tauri/{name}"),
                "settings of one system, which Tauri may merge into the build's on that system, and the check doesn't read (SEC-03, SEC-10)"
            )],
            "{name}"
        );
    }
}

#[test]
fn sec_03_settings_that_hold_headers_fail_and_settings_without_them_pass() {
    assert!(failures_with(|_| {}).is_empty());
    for headers in [
        json!({ "X-Content-Type-Options": "nosniff" }),
        json!({ "Permissions-Policy": null }),
        json!({}),
    ] {
        let failures = failures_with(|settings| settings["app"]["security"]["headers"] = headers);
        assert_eq!(failures.len(), 1, "{failures:?}");
    }
}

#[test]
fn sec_03_the_policy_of_the_rule_passes() {
    assert_eq!(failures_with(|_| {}), Vec::new());
}

#[test]
fn sec_03_a_policy_that_lets_scripts_from_elsewhere_fails() {
    for sources in [
        "'self' 'unsafe-inline'",
        "'self' https://cdn.example.com",
        "*",
        "'self' 'unsafe-eval'",
    ] {
        let failures = failures_with(|settings| {
            settings["app"]["security"]["csp"]["script-src"] = json!(sources)
        });
        assert!(!failures.is_empty(), "{sources}");
    }
}

#[test]
fn sec_03_a_policy_that_names_a_host_in_another_directive_fails() {
    let failures = failures_with(|settings| {
        settings["app"]["security"]["csp"]["img-src"] = json!("'self' https://example.com")
    });

    assert_eq!(failures.len(), 1, "{failures:?}");
}

#[test]
fn sec_03_a_policy_that_names_a_scheme_or_a_host_without_its_scheme_fails() {
    for (directive, sources) in [
        ("img-src", "'self' https:"),
        ("connect-src", "ipc: http://ipc.localhost example.com"),
        ("font-src", "'self' data:"),
        ("style-src", "'SELF'"),
    ] {
        let failures = failures_with(|settings| {
            settings["app"]["security"]["csp"][directive] = json!(sources)
        });

        assert_eq!(failures.len(), 1, "{directive} {sources}: {failures:?}");
    }
}

#[test]
fn sec_03_a_policy_as_one_text_or_with_no_default_fails() {
    assert!(
        !failures_with(|settings| settings["app"]["security"]["csp"] = json!("default-src 'none'"))
            .is_empty()
    );
    assert!(
        !failures_with(
            |settings| settings["app"]["security"]["csp"]["default-src"] = json!("'self'")
        )
        .is_empty()
    );
    assert!(!failures_with(|settings| settings["app"]["security"] = json!({})).is_empty());
}

/// A development build's policy that is the installed build's, but for `directive`, which
/// holds `sources`, with the development server at `http://localhost:1420`.
fn development(directive: &str, sources: &str) -> Vec<Failure> {
    failures_with(|settings| {
        settings["build"] = json!({ "devUrl": "http://localhost:1420" });
        let mut policy = settings["app"]["security"]["csp"].clone();
        policy[directive] = json!(sources);
        settings["app"]["security"]["devCsp"] = policy;
    })
}

#[test]
fn sec_03_the_development_builds_policy_adds_the_servers_address_and_inline_styles_alone() {
    assert_eq!(
        development(
            "connect-src",
            "ipc: http://ipc.localhost ws://localhost:1420"
        ),
        Vec::new()
    );
    assert_eq!(
        development("img-src", "'self' http://localhost:1420"),
        Vec::new()
    );
    assert_eq!(
        development("style-src", "'self' 'unsafe-inline'"),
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
            development(directive, sources).len(),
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
        let failures = failures_with(|settings| {
            settings["build"] = json!({ "devUrl": address });
            let mut policy = settings["app"]["security"]["csp"].clone();
            policy["connect-src"] = json!("ipc: http://ipc.localhost ws://localhost:1420");
            settings["app"]["security"]["devCsp"] = policy;
        });
        assert_eq!(failures.len(), 1, "{address}");
    }
    let failures = failures_with(|settings| {
        let mut policy = settings["app"]["security"]["csp"].clone();
        policy["default-src"] = json!(["'none'"]);
        settings["app"]["security"]["devCsp"] = policy;
    });
    assert_eq!(failures.len(), 1, "{failures:?}");
}

#[test]
fn sec_03_a_development_builds_policy_that_lacks_a_directive_of_the_installed_builds_fails() {
    let failures = failures_with(|settings| {
        settings["build"] = json!({ "devUrl": "http://localhost:1420" });
        settings["app"]["security"]["devCsp"] = json!({ "script-src": "'self'" });
    });

    let lacks = |directive: &str| {
        Failure::file(
            "src-tauri/tauri.conf.json",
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
        let failures = failures_with(|settings| {
            settings["app"]["security"]["devCsp"] = policy.clone();
        });

        assert_eq!(
            failures,
            [Failure::file(
                "src-tauri/tauri.conf.json",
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
fn sec_10_an_address_for_updates_that_is_not_https_fails() {
    for endpoints in [
        json!(["http://example.com/latest.json"]),
        json!([]),
        json!(["https://a.example", "http://127.0.0.1:1/x"]),
    ] {
        let failures = failures_with(|settings| {
            settings["plugins"]["updater"]["endpoints"] = endpoints.clone()
        });
        assert_eq!(failures.len(), 1, "{endpoints}");
    }
}

#[test]
fn sec_10_a_setting_that_loosens_the_updates_fails() {
    for key in [
        "dangerousInsecureTransportProtocol",
        "dangerousAcceptInvalidCerts",
        "dangerousAcceptInvalidHostnames",
    ] {
        let failures = failures_with(|settings| settings["plugins"]["updater"][key] = json!(true));
        assert_eq!(failures.len(), 1, "{key}");
    }
    assert_eq!(
        failures_with(
            |settings| settings["plugins"]["updater"]["requireSignedVersion"] = json!(false)
        )
        .len(),
        1
    );
}

#[test]
fn sec_04_settings_that_grant_capabilities_beside_their_files_fail() {
    for capabilities in [
        json!(["main"]),
        json!([{ "identifier": "inline", "windows": ["main"], "permissions": ["core:default"] }]),
    ] {
        let own = failures_with(|settings| {
            settings["app"]["security"]["capabilities"] = capabilities.clone()
        });
        assert_eq!(own.len(), 1, "{own:?}");
        let bundled = failures_with_bundle(
            |_| {},
            &json!({ "app": { "security": { "capabilities": capabilities } } }),
        );
        assert_eq!(bundled.len(), 1, "{bundled:?}");
    }
}
