use serde_json::json;

use super::*;
use crate::fixture::Tree;

mod development;

/// The build's settings.
const BUILD_SETTINGS: &str = "src-tauri/tauri.conf.json";

/// The settings of the build of an installer.
const INSTALLER_SETTINGS: &str = "src-tauri/tauri.bundle.conf.json";

/// The failure of settings that hold `app.security.capabilities`.
const CAPABILITIES_SETTING: &str = "`app.security.capabilities` is Tauri's setting of the capabilities that the app takes, which the check of the grants doesn't read: a capability of its list grants commands beside the files of `src-tauri/capabilities/`, and a list that isn't empty leaves out each capability of those files that it doesn't name, where the check reads every file of that directory as granted (SEC-04)";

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
            "img-src": "'self' blob:",
            "connect-src": "ipc: http://ipc.localhost",
        } } },
        "plugins": { "updater": {
            "endpoints": ["https://example.com/latest.json"],
            "requireSignedVersion": true,
        } },
    })
}

/// Writes `settings` into `tree` as the build's settings, and `bundle` as the settings of the
/// build of an installer.
fn write_settings<'a>(tree: &'a Tree, settings: &str, bundle: &str) -> &'a Tree {
    tree.write(BUILD_SETTINGS, settings)
        .write(INSTALLER_SETTINGS, bundle)
}

/// The failures of a repository whose settings are the right ones, changed by `change`, and whose
/// settings of the build of an installer are `bundle`.
fn failures_with_bundle(change: impl FnOnce(&mut Value), bundle: &Value) -> Vec<Failure> {
    let mut settings = right();
    change(&mut settings);
    let tree = Tree::empty();
    write_settings(&tree, &settings.to_string(), &bundle.to_string());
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

        assert_eq!(
            failures,
            [Failure::file(INSTALLER_SETTINGS, failure)],
            "{change}"
        );
    }
}

#[test]
fn shell_012_an_updater_that_takes_no_older_version_passes() {
    let failures = failures_with_installers(|installers| {
        installers["plugins"] = json!({ "updater": { "allowDowngrades": false } });
    });

    assert_eq!(failures, []);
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
        (
            json!({ "allowDowngrades": true }),
            "`plugins.updater.allowDowngrades` is on, with which the app takes an older version (SHELL-012)",
        ),
        (
            json!({ "allow-downgrades": true }),
            "`plugins.updater.allow-downgrades` is on, with which the app takes an older version (SHELL-012)",
        ),
    ] {
        let failures = failures_with_installers(|installers| {
            installers["plugins"] = json!({ "updater": updater.clone() });
        });

        assert_eq!(
            failures,
            [Failure::file(INSTALLER_SETTINGS, failure)],
            "{updater}"
        );
    }
}

#[test]
fn sec_03_settings_of_an_installer_or_of_one_system_that_the_check_doesnt_read_fail() {
    let tree = Tree::empty();
    tree.write(BUILD_SETTINGS, "{}");
    let failures = check(tree.root());
    assert!(
        failures
            .iter()
            .any(|failure| failure.path == INSTALLER_SETTINGS),
        "{failures:?}"
    );
    write_settings(&tree, &right().to_string(), "{ \"bundle\": ");
    let failures = check(tree.root());
    assert_eq!(failures.len(), 1, "{failures:?}");
    assert_eq!(failures[0].path, INSTALLER_SETTINGS, "{failures:?}");

    for name in [
        "tauri.linux.conf.json",
        "tauri.windows.conf.json5",
        "Tauri.macos.toml",
        "tauri.ios.conf.json",
    ] {
        let tree = Tree::empty();
        write_settings(&tree, &right().to_string(), &bundle().to_string())
            .write(&format!("src-tauri/{name}"), "{}")
            .write(&format!("src-tauri/other/{name}"), "{}")
            .write("src-tauri/tauri.web.conf.json", "{}");

        assert_eq!(
            check(tree.root()),
            [Failure::file(
                &format!("src-tauri/{name}"),
                "settings of one system, which Tauri may merge into the build's on that system, and the check doesn't read (SEC-03, SEC-04, SEC-10)"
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
        ("img-src", "'self' blob: data:"),
        ("style-src", "'SELF'"),
    ] {
        let failures = failures_with(|settings| {
            settings["app"]["security"]["csp"][directive] = json!(sources)
        });

        assert_eq!(failures.len(), 1, "{directive} {sources}: {failures:?}");
    }
}

#[test]
fn sec_03_a_policy_that_names_blob_outside_img_src_fails() {
    for directive in [
        "script-src",
        "style-src",
        "font-src",
        "connect-src",
        "default-src",
    ] {
        let failures = failures_with(|settings| {
            let policy = &mut settings["app"]["security"]["csp"];
            let sources = policy[directive].as_str().unwrap_or("'none'").to_owned();
            policy[directive] = json!(format!("{sources} blob:"));
        });

        assert!(
            failures.iter().any(|failure| failure.message
                == format!("the content policy's `{directive}` allows `blob:` (SEC-03)")),
            "{directive}: {failures:?}"
        );
    }
}

/// The failure of `key`, a key of the policy that `policy` names, which is no directive's name.
fn no_directive(policy: &str, key: &str) -> Failure {
    Failure::file(
        BUILD_SETTINGS,
        format!(
            "{policy} key {key:?} is no directive's name, which Tauri writes into the policy's text as it stands (SEC-03)"
        ),
    )
}

#[test]
fn sec_03_a_key_of_the_policy_that_is_no_directives_name_fails() {
    for key in [
        "img-src https://x.example",
        "font-src;img-src",
        "img--src",
        "Img-src",
    ] {
        let failures =
            failures_with(|settings| settings["app"]["security"]["csp"][key] = json!("'self'"));

        assert_eq!(
            failures,
            [no_directive("the content policy's", key)],
            "{key}"
        );
    }
}

#[test]
fn sec_03_keys_that_are_directives_names_pass_in_both_policies() {
    let failures = failures_with(|settings| {
        let security = &mut settings["app"]["security"];
        security["csp"]["base-uri"] = json!("'none'");
        security["csp"]["upgrade-insecure-requests"] = json!("");
        security["devCsp"] = security["csp"].clone();
    });

    assert_eq!(failures, Vec::new());
}

#[test]
fn code_14_build_settings_that_are_no_json_fail_with_why() {
    let tree = Tree::empty();
    write_settings(&tree, "{ \"app\": ", &bundle().to_string());

    assert_eq!(
        check(tree.root()),
        [Failure::file(
            BUILD_SETTINGS,
            "EOF while parsing a value at line 1 column 9"
        )]
    );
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
fn sec_04_settings_that_name_a_capability_of_the_files_or_hold_one_of_their_own_fail() {
    assert_eq!(failures_with(|_| {}), Vec::new());
    for capabilities in [
        json!(["main"]),
        json!([{ "identifier": "inline", "windows": ["main"], "permissions": ["core:default"] }]),
    ] {
        let own = failures_with(|settings| {
            settings["app"]["security"]["capabilities"] = capabilities.clone()
        });
        let bundled = failures_with_installers(|installers| {
            installers["app"] = json!({ "security": { "capabilities": capabilities } })
        });

        assert_eq!(
            own,
            [Failure::file(BUILD_SETTINGS, CAPABILITIES_SETTING)],
            "{own:?}"
        );
        assert_eq!(
            bundled,
            [Failure::file(INSTALLER_SETTINGS, CAPABILITIES_SETTING)],
            "{bundled:?}"
        );
    }
}

#[test]
fn sec_03_a_page_that_the_window_would_load_from_a_host_fails() {
    let of_a_window = |url: &str| json!([{ "label": "main", "url": url }]);
    assert_eq!(
        failures_with(|settings| {
            settings["build"] = json!({ "frontendDist": "../dist" });
            settings["app"]["windows"] = of_a_window("index.html?at=10:30");
        }),
        []
    );

    assert_eq!(
        failures_with(|settings| {
            settings["build"] = json!({ "frontendDist": "https://x.example" });
            settings["app"]["windows"] = json!([
                { "label": "main", "url": "index.html" },
                { "label": "more", "url": "http://y.example/" },
                { "label": "last", "url": "data:text/html,A" },
            ]);
        }),
        [
            Failure::file(
                BUILD_SETTINGS,
                "`build.frontendDist` is `https://x.example`, from which the window would load its page (SEC-03)"
            ),
            Failure::file(
                BUILD_SETTINGS,
                "`url` of a window of `app.windows` is `http://y.example/`, from which the window would load its page (SEC-03)"
            ),
            Failure::file(
                BUILD_SETTINGS,
                "`url` of a window of `app.windows` is `data:text/html,A`, from which the window would load its page (SEC-03)"
            ),
        ]
    );
}
