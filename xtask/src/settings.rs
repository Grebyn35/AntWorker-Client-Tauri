//! The build's settings, `src-tauri/tauri.conf.json`, alone and with the settings of an
//! installer's build merged into them, held to what the rules say of them: the window's content
//! policy and the headers of its own files (SEC-03), the capabilities that grant the window
//! commands (SEC-04), and where the app asks for updates (SEC-10). [`check`] says what it reads,
//! and what it refuses of each.

use std::fs;
use std::path::Path;

use serde_json::Value;

use crate::builds::BUNDLE;
use crate::failure::Failure;

/// The build's settings, from the root.
const SETTINGS: &str = "src-tauri/tauri.conf.json";

/// The systems whose own file of settings, beside [`SETTINGS`], Tauri merges into them on that
/// system: `tauri.<system>.conf.json`, and, where the features of Tauri's crates read those
/// forms, `tauri.<system>.conf.json5` and `Tauri.<system>.toml`.
const SYSTEMS: [&str; 5] = ["macos", "windows", "linux", "android", "ios"];

/// The failure of settings that hold `app.security.capabilities`, as [`check`] says.
const CAPABILITIES: &str = "`app.security.capabilities` is Tauri's setting of the capabilities that the app takes, which the check of the grants doesn't read: a capability of its list grants commands beside the files of `src-tauri/capabilities/`, and a list that isn't empty leaves out each capability of those files that it doesn't name, where the check reads every file of that directory as granted (SEC-04)";

/// The one address that the content policy may name: Tauri's own way from the window's page to
/// the shell on Windows, which leaves the app for no host.
const BRIDGE_ADDRESS: &str = "http://ipc.localhost";

/// The sources that the content policy may hold in any directive, each as it is written there: the app's own files,
/// none, and the two ways of Tauri's own from the window's page to the shell, `ipc:` and
/// [`BRIDGE_ADDRESS`].
const SOURCES: [&str; 4] = ["'self'", "'none'", "ipc:", BRIDGE_ADDRESS];

/// The one source that the content policy may hold in `img-src` alone, beside [`SOURCES`]: the
/// addresses of the bytes that the window holds in its page, of a picture that the bridge handed it
/// (SEC-03, ADR-0057).
const PICTURES: &str = "blob:";

/// The names by which the updater reads whether the app takes a version that isn't newer.
const DOWNGRADES: [&str; 2] = ["allowDowngrades", "allow-downgrades"];

/// Whether the content policy may hold `source` in `directive`: one of [`SOURCES`] in any
/// directive, and [`PICTURES`] in `img-src`.
fn allows(directive: &str, source: &str) -> bool {
    SOURCES.contains(&source) || (directive == "img-src" && source == PICTURES)
}

/// Checks the build's settings in two forms, and gives each failure: [`SETTINGS`] alone, which
/// the build of `just dev` reads, and [`SETTINGS`] with [`BUNDLE`] merged into them ([`merge`]),
/// since the build of each installer is given [`BUNDLE`] with `--config`. A failure of the first
/// is at [`SETTINGS`], and a failure of the second that the first doesn't give is at [`BUNDLE`].
///
/// It fails where [`SETTINGS`] or [`BUNDLE`] can't be read or is no JSON, and on each file
/// directly in the directory of [`SETTINGS`] that is named as [`SYSTEMS`] says for one of its
/// systems, which the check doesn't read. The rest says what it refuses of each of the two
/// settings ([`failures_of`]).
///
/// It fails where `app.security.csp` is no object, lacks `default-src` with the value `'none'`
/// or `script-src` with the value `'self'`, holds a directive that is no text, or holds, in a
/// directive, a source that [`allows`] doesn't let it hold, such as a host, a scheme like `https:`
/// or `data:`, `blob:` outside `img-src`, `*`, or one with `unsafe` in it. It fails, too, on each
/// of its keys that is no directive's name, as [`is_directive`] reads one, such as `img-src https://x.example` or
/// `font-src;img-src`: Tauri's `Csp` writes each key into the policy's text as it stands,
/// followed by the key's sources, so that what follows the key's first name is read there as
/// sources and directives.
///
/// It fails where `app.security` holds `dev-csp`, which Tauri reads as `devCsp` and the check
/// doesn't read. Where `app.security` holds `devCsp`, it fails where `devCsp` is no object, on
/// each of its keys that is no directive's name, as [`is_directive`] reads one, where it lacks a
/// directive that `app.security.csp` holds, and where a directive of it is no text, or holds a
/// source that the same directive of `app.security.csp` doesn't hold, but for `http://` or
/// `ws://` and the host and port of `build.devUrl`, where that address is `http://` and
/// `localhost` or `127.0.0.1` with a port, and for `'unsafe-inline'` in `style-src`.
///
/// It fails where `app.security` holds `headers`, Tauri's setting of the headers of the window's
/// own files, and where it holds `capabilities`, Tauri's setting of the capabilities that the app
/// takes, which the check of the grants (`xtask/src/window.rs`, SEC-04) doesn't read: each entry
/// of its list is a capability, which grants commands beside the files of
/// `src-tauri/capabilities/`, or the identifier of a capability of those files, and a list that
/// isn't empty leaves out each capability of those files that it doesn't name, where the check of
/// the grants reads every file of that directory as granted.
///
/// It fails where `build.frontendDist`, or the `url` of a window of `app.windows`, is a text that
/// starts as an address does, with a scheme and a `:`, such as `https:` or `data:`: the window would
/// load its page from there.
///
/// It fails where an entry of `plugins.updater.endpoints` doesn't start with `https://`, where
/// the list is empty or missing or is no list, where a key of `plugins.updater` that starts with `dangerous`
/// is `true`, where `allowDowngrades` there is `true`, by either of the names that the updater reads
/// it by, and where `plugins.updater.requireSignedVersion` is not `true`.
pub fn check(root: &Path) -> Vec<Failure> {
    let mut failures = system_settings(root);
    let settings = match read(root, SETTINGS) {
        Ok(settings) => settings,
        Err(failure) => {
            failures.push(failure);
            return failures;
        }
    };
    let own = failures_of(&settings);
    failures.extend(own.iter().map(|what| Failure::file(SETTINGS, what)));
    match read(root, BUNDLE) {
        Ok(bundle) => {
            let mut installed = settings;
            merge(&mut installed, &bundle);
            failures.extend(
                failures_of(&installed)
                    .into_iter()
                    .filter(|what| !own.contains(what))
                    .map(|what| Failure::file(BUNDLE, what)),
            );
        }
        Err(failure) => failures.push(failure),
    }
    failures
}

/// The JSON of the file at `path`, from the root, or the failure of reading it as JSON.
fn read(root: &Path, path: &str) -> Result<Value, Failure> {
    fs::read_to_string(root.join(path))
        .map_err(|error| error.to_string())
        .and_then(|text| serde_json::from_str(&text).map_err(|error| error.to_string()))
        .map_err(|error| Failure::file(path, error))
}

/// Merges `patch` into `settings` as JSON Merge Patch (RFC 7396) merges a patch into a document,
/// which is how `tauri-build` and `tauri-codegen` merge the settings that Tauri's command line
/// is given with `--config` into those of [`SETTINGS`]: where `patch` is an object, each of its
/// keys whose value is `null` takes that key out of `settings`, and each other key's value is
/// merged into the value of the same key of `settings`, as into `null` where `settings` lacks
/// it, after `settings` is made an empty object where it is none; where `patch` is no object,
/// it takes the place of `settings`.
fn merge(settings: &mut Value, patch: &Value) {
    let Some(patch) = patch.as_object() else {
        *settings = patch.clone();
        return;
    };
    if !settings.is_object() {
        *settings = Value::Object(serde_json::Map::new());
    }
    let Some(settings) = settings.as_object_mut() else {
        return;
    };
    for (key, value) in patch {
        if value.is_null() {
            settings.remove(key);
        } else {
            merge(settings.entry(key.as_str()).or_insert(Value::Null), value);
        }
    }
}

/// The failures of each file directly in the directory of [`SETTINGS`] that is named as
/// [`SYSTEMS`] says for one of its systems.
fn system_settings(root: &Path) -> Vec<Failure> {
    let directory = SETTINGS
        .rsplit_once('/')
        .map_or("", |(directory, _)| directory);
    SYSTEMS
        .into_iter()
        .flat_map(|system| {
            [
                format!("tauri.{system}.conf.json"),
                format!("tauri.{system}.conf.json5"),
                format!("Tauri.{system}.toml"),
            ]
        })
        .map(|name| format!("{directory}/{name}"))
        .filter(|path| root.join(path).exists())
        .map(|path| {
            Failure::file(
                &path,
                "settings of one system, which Tauri may merge into the build's on that system, and the check doesn't read (SEC-03, SEC-04, SEC-10)",
            )
        })
        .collect()
}

/// The failures of `settings`, as [`check`] says.
fn failures_of(settings: &Value) -> Vec<String> {
    let mut failures = Vec::new();
    let mut fail = |what: String| failures.push(what);

    match settings["app"]["security"]["csp"].as_object() {
        Some(policy) => {
            if policy.get("default-src").and_then(Value::as_str) != Some("'none'") {
                fail("the content policy's `default-src` is not `'none'` (SEC-03)".into());
            }
            if policy.get("script-src").and_then(Value::as_str) != Some("'self'") {
                fail("the content policy's `script-src` is not `'self'` (SEC-03)".into());
            }
            for (directive, sources) in policy {
                if !is_directive(directive) {
                    fail(format!(
                        "the content policy's key {directive:?} is no directive's name, which Tauri writes into the policy's text as it stands (SEC-03)"
                    ));
                }
                let Some(sources) = sources.as_str() else {
                    fail(format!(
                        "the content policy's `{directive}` is no text (SEC-03)"
                    ));
                    continue;
                };
                for source in sources.split_whitespace() {
                    if !allows(directive, source) {
                        fail(format!(
                            "the content policy's `{directive}` allows `{source}` (SEC-03)"
                        ));
                    }
                }
            }
        }
        None => fail("`app.security.csp` is no object of directives (SEC-03)".into()),
    }
    for failure in development_policy(settings) {
        fail(failure);
    }
    if settings["app"]["security"].get("headers").is_some() {
        fail("`app.security.headers` sets headers of the window's files beside the content policy (SEC-03)".into());
    }
    if settings["app"]["security"].get("capabilities").is_some() {
        fail(CAPABILITIES.into());
    }

    for failure in pages_elsewhere(settings) {
        fail(failure);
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
        if DOWNGRADES.contains(&key.as_str()) && value == &Value::Bool(true) {
            fail(format!(
                "`plugins.updater.{key}` is on, with which the app takes an older version (SHELL-012)"
            ));
        }
    }
    if updater["requireSignedVersion"] != Value::Bool(true) {
        fail("`plugins.updater.requireSignedVersion` is not on (SEC-10)".into());
    }
    failures
}

/// Whether `text` starts with a scheme, a letter and then letters, digits, `+`, `-` and `.`, and a `:`.
fn is_address(text: &str) -> bool {
    text.split_once(':').is_some_and(|(scheme, _)| {
        scheme.starts_with(|c: char| c.is_ascii_alphabetic())
            && scheme
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '-' | '.'))
    })
}

/// What [`check`] refuses of the page that the window loads: an address in the place of a file.
fn pages_elsewhere(settings: &Value) -> Vec<String> {
    let windows = settings["app"]["windows"].as_array().into_iter().flatten();
    [("build.frontendDist", &settings["build"]["frontendDist"])]
        .into_iter()
        .chain(windows.map(|window| ("url` of a window of `app.windows", &window["url"])))
        .filter_map(|(setting, page)| Some((setting, page.as_str()?)))
        .filter(|(_, page)| is_address(page))
        .map(|(setting, address)| {
            format!(
                "`{setting}` is `{address}`, from which the window would load its page (SEC-03)"
            )
        })
        .collect()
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
        if !is_directive(directive) {
            failures.push(format!(
                "the development build's content policy's key {directive:?} is no directive's name, which Tauri writes into the policy's text as it stands (SEC-03)"
            ));
        }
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

/// Whether `name`, a key of a content policy's object, is a directive's name as [`check`] reads
/// one: lowercase ASCII letters, with a single `-` between two of them, such as `default-src` or
/// `upgrade-insecure-requests`.
fn is_directive(name: &str) -> bool {
    name.split('-')
        .all(|part| !part.is_empty() && part.bytes().all(|byte| byte.is_ascii_lowercase()))
}

#[cfg(test)]
mod tests;
