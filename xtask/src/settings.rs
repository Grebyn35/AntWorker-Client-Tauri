//! The build's settings, `src-tauri/tauri.conf.json`, held to what the rules say of an
//! installed build: the window's content policy (SEC-03), and where the app asks for updates
//! (SEC-10). [`check`] says what it refuses of the policy of a build whose window loads its code
//! from the development server, `app.security.devCsp`.

use std::fs;
use std::path::Path;

use serde_json::Value;

use crate::failure::Failure;

/// The one address that the content policy may name: Tauri's own way from the window's page to
/// the shell on Windows, which leaves the app for no host.
const BRIDGE_ADDRESS: &str = "http://ipc.localhost";

/// The sources that the content policy may hold, each as it is written there: the app's own files,
/// none, and the two ways of Tauri's own from the window's page to the shell, `ipc:` and
/// [`BRIDGE_ADDRESS`].
const SOURCES: [&str; 4] = ["'self'", "'none'", "ipc:", BRIDGE_ADDRESS];

/// Checks the settings, and gives each failure.
///
/// It fails where `app.security.csp` is no object, lacks `default-src` with the value `'none'`
/// or `script-src` with the value `'self'`, or holds, in any directive, a source that is not one
/// of [`SOURCES`], such as a host, a scheme like `https:`, `*`, or one with `unsafe` in it.
///
/// It fails where `app.security` holds `dev-csp`, which Tauri reads as `devCsp` and the check
/// doesn't read. Where `app.security` holds `devCsp`, it fails where `devCsp` is no object, where it lacks a
/// directive that `app.security.csp` holds, and where a directive of it is no text, or holds a
/// source that the same directive of `app.security.csp` doesn't hold, but for `http://` or
/// `ws://` and the host and port of `build.devUrl`, where that address is `http://` and
/// `localhost` or `127.0.0.1` with a port, and for `'unsafe-inline'` in `style-src`.
///
/// It fails where `app.security` holds `headers`, Tauri's setting of the headers of the window's
/// own files.
///
/// It fails where an entry of `plugins.updater.endpoints` doesn't start with `https://`, where
/// the list is empty or missing, where a key of `plugins.updater` that starts with `dangerous`
/// is `true`, and where `plugins.updater.requireSignedVersion` is not `true`.
pub fn check(root: &Path) -> Vec<Failure> {
    let file = "src-tauri/tauri.conf.json";
    let settings: Value = match fs::read_to_string(root.join(file))
        .map_err(|error| error.to_string())
        .and_then(|text| serde_json::from_str(&text).map_err(|error| error.to_string()))
    {
        Ok(settings) => settings,
        Err(error) => return vec![Failure::file(file, error)],
    };
    let mut failures = Vec::new();
    let mut fail = |what: String| failures.push(Failure::file(file, what));

    match settings["app"]["security"]["csp"].as_object() {
        Some(policy) => {
            if policy.get("default-src").and_then(Value::as_str) != Some("'none'") {
                fail("the content policy's `default-src` is not `'none'` (SEC-03)".into());
            }
            if policy.get("script-src").and_then(Value::as_str) != Some("'self'") {
                fail("the content policy's `script-src` is not `'self'` (SEC-03)".into());
            }
            for (directive, sources) in policy {
                let Some(sources) = sources.as_str() else {
                    fail(format!(
                        "the content policy's `{directive}` is no text (SEC-03)"
                    ));
                    continue;
                };
                for source in sources.split_whitespace() {
                    if !SOURCES.contains(&source) {
                        fail(format!(
                            "the content policy's `{directive}` allows `{source}` (SEC-03)"
                        ));
                    }
                }
            }
        }
        None => fail("`app.security.csp` is no object of directives (SEC-03)".into()),
    }
    for failure in development_policy(&settings) {
        fail(failure);
    }
    if settings["app"]["security"].get("headers").is_some() {
        fail("`app.security.headers` sets headers of the window's files beside the content policy (SEC-03)".into());
    }

    let updater = &settings["plugins"]["updater"];
    match updater["endpoints"].as_array() {
        Some(endpoints) if !endpoints.is_empty() => {
            for endpoint in endpoints {
                if !endpoint
                    .as_str()
                    .is_some_and(|endpoint| endpoint.starts_with("https://"))
                {
                    fail(format!(
                        "the app asks for updates at {endpoint}, which is not HTTPS (SEC-10)"
                    ));
                }
            }
        }
        _ => fail("`plugins.updater.endpoints` names no address (SEC-10)".into()),
    }
    for (key, value) in updater.as_object().into_iter().flatten() {
        if key.starts_with("dangerous") && value == &Value::Bool(true) {
            fail(format!("`plugins.updater.{key}` is on (SEC-10)"));
        }
    }
    if updater["requireSignedVersion"] != Value::Bool(true) {
        fail("`plugins.updater.requireSignedVersion` is not on (SEC-10)".into());
    }
    failures
}

/// What [`check`] refuses of `app.security.devCsp`, the policy of the development build, as it
/// says.
fn development_policy(settings: &Value) -> Vec<String> {
    if settings["app"]["security"].get("dev-csp").is_some() {
        return vec![
            "`app.security.dev-csp`, which Tauri reads as `devCsp`, and the check doesn't read: write it as `devCsp` (SEC-03)".to_owned(),
        ];
    }
    let Some(development) = settings["app"]["security"]
        .as_object()
        .and_then(|security| security.get("devCsp"))
    else {
        return Vec::new();
    };
    let Some(development) = development.as_object() else {
        return vec!["`app.security.devCsp` is no object of directives (SEC-03)".to_owned()];
    };
    let mut failures = Vec::new();
    for directive in settings["app"]["security"]["csp"]
        .as_object()
        .into_iter()
        .flat_map(|installed| installed.keys())
        .filter(|directive| !development.contains_key(*directive))
    {
        failures.push(format!(
            "the development build's content policy lacks `{directive}`, which the installed build's holds (SEC-03)"
        ));
    }
    let server = settings["build"]["devUrl"]
        .as_str()
        .and_then(|address| address.strip_prefix("http://"))
        .map(|host| host.trim_end_matches('/'))
        .filter(|host| {
            host.split_once(':').is_some_and(|(name, port)| {
                matches!(name, "localhost" | "127.0.0.1")
                    && !port.is_empty()
                    && port.bytes().all(|byte| byte.is_ascii_digit())
            })
        });
    for (directive, sources) in development {
        let Some(sources) = sources.as_str() else {
            failures.push(format!(
                "the development build's content policy's `{directive}` is no text (SEC-03)"
            ));
            continue;
        };
        let installed = settings["app"]["security"]["csp"][directive]
            .as_str()
            .unwrap_or_default();
        for source in sources.split_whitespace() {
            let held = installed.split_whitespace().any(|held| held == source);
            let of_the_server = server.is_some_and(|host| {
                source == format!("http://{host}") || source == format!("ws://{host}")
            });
            let inline_style = directive == "style-src" && source == "'unsafe-inline'";
            if !held && !of_the_server && !inline_style {
                failures.push(format!(
                    "the development build's content policy's `{directive}` allows `{source}`, which the installed build's doesn't (SEC-03)"
                ));
            }
        }
    }
    failures
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::fixture::Tree;

    /// The failures of a repository whose settings are the right ones, changed by `change`.
    fn failures_with(change: impl FnOnce(&mut Value)) -> Vec<Failure> {
        let mut settings = json!({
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
        });
        change(&mut settings);
        let tree = Tree::empty();
        tree.write("src-tauri/tauri.conf.json", &settings.to_string());
        check(tree.root())
    }

    #[test]
    fn sec_03_settings_that_hold_headers_fail_and_settings_without_them_pass() {
        assert!(failures_with(|_| {}).is_empty());
        for headers in [
            json!({ "X-Content-Type-Options": "nosniff" }),
            json!({ "Permissions-Policy": null }),
            json!({}),
        ] {
            let failures =
                failures_with(|settings| settings["app"]["security"]["headers"] = headers);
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
            !failures_with(
                |settings| settings["app"]["security"]["csp"] = json!("default-src 'none'")
            )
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
            let failures =
                failures_with(|settings| settings["plugins"]["updater"][key] = json!(true));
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
}
