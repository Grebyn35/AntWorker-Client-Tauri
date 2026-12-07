//! The build's settings, `src-tauri/tauri.conf.json`, held to what the rules say of an
//! installed build: the window's content policy (SEC-03), and where the app asks for updates
//! (SEC-10).

use std::fs;
use std::path::Path;

use serde_json::Value;

use crate::failure::Failure;

/// The one address that the content policy may name: Tauri's own way from the window's page to
/// the shell on Windows, which leaves the app for no host.
const BRIDGE_ADDRESS: &str = "http://ipc.localhost";

/// Checks the settings, and gives each failure.
///
/// It fails where `app.security.csp` is no object, lacks `default-src` with the value `'none'`
/// or `script-src` with the value `'self'`, or holds, in any directive, a source with `unsafe`
/// in it, a `*`, or a source with `://` in it that is not `http://ipc.localhost`.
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
                    let outside = source.contains("://") && source != BRIDGE_ADDRESS;
                    if source.contains("unsafe") || source.contains('*') || outside {
                        fail(format!(
                            "the content policy's `{directive}` allows `{source}` (SEC-03)"
                        ));
                    }
                }
            }
        }
        None => fail("`app.security.csp` is no object of directives (SEC-03)".into()),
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

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    /// A repository's directory whose settings are the right ones, changed by `change`.
    fn failures_with(change: impl FnOnce(&mut Value)) -> Vec<Failure> {
        let mut settings = json!({
            "app": { "security": { "csp": {
                "default-src": "'none'",
                "script-src": "'self'",
                "connect-src": "ipc: http://ipc.localhost",
            } } },
            "plugins": { "updater": {
                "endpoints": ["https://example.com/latest.json"],
                "requireSignedVersion": true,
            } },
        });
        change(&mut settings);
        let root = tempfile::tempdir().expect("a temporary directory");
        fs::create_dir(root.path().join("src-tauri")).expect("a directory");
        fs::write(
            root.path().join("src-tauri/tauri.conf.json"),
            settings.to_string(),
        )
        .expect("a file");
        check(root.path())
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
