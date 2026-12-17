//! Whether a build may send to the API's address that its settings name, which `build.rs` asks of
//! the settings that it reads.

use serde_json::Value;
use url::{Host, Url};

/// Fails, with why, where `settings`, the text of the build's settings, with `patch` merged into
/// them as a JSON Merge Patch (RFC 7396), where there is one, name no API's address as
/// `plugins.shell.api`, where `url` reads no address of what they name, and where [`check`] fails
/// on the address, for a build for which Cargo sets `PROFILE` to `profile`. `build.rs` gives it
/// the text of `tauri.conf.json`, that of `TAURI_CONFIG`, which Tauri's command line gives the settings of
/// `--config` in, as Tauri's build merges them, and the profile that Cargo gives it in `PROFILE`,
/// where no file of settings of the build's system stands beside `tauri.conf.json`.
/// It fails, too, where `settings` or `patch` is no JSON.
pub fn check_settings(settings: &str, patch: Option<&str>, profile: &str) -> Result<(), String> {
    let read = |text: &str| serde_json::from_str::<Value>(text).map_err(|e| e.to_string());
    let mut settings = read(settings)?;
    if let Some(patch) = patch {
        merge(&mut settings, &read(patch)?);
    }
    let text = settings
        .pointer("/plugins/shell/api")
        .and_then(Value::as_str)
        .ok_or("the build's settings name no API's address as `plugins.shell.api`")?;
    let address = Url::parse(text)
        .map_err(|error| format!("the API's address `{text}` is no address: {error}"))?;
    check(&address, profile == "debug")
}

/// Merges `patch` into `settings`, as a JSON Merge Patch (RFC 7396) does.
fn merge(settings: &mut Value, patch: &Value) {
    let Value::Object(patch) = patch else {
        *settings = patch.clone();
        return;
    };
    if !settings.is_object() {
        *settings = Value::Object(serde_json::Map::new());
    }
    if let Value::Object(fields) = settings {
        for (name, value) in patch {
            if value.is_null() {
                fields.remove(name);
            } else {
                merge(fields.entry(name.clone()).or_insert(Value::Null), value);
            }
        }
    }
}

/// Fails, with why, where a build may not send to `address`, which `url`, the parser of the
/// app's own `Url`, read: where its scheme is not `https`, but for `http` on a loopback address
/// where `debug`, which [`check_settings`] gives a build for which Cargo sets `PROFILE` to `debug`, as it
/// does for its profile `dev`. A loopback address
/// is the host `localhost`, or a loopback IP address, such as `127.0.0.2` or `[::1]`, as the
/// sender reads one, to which it goes through no proxy.
pub fn check(address: &Url, debug: bool) -> Result<(), String> {
    let loopback = match address.host() {
        Some(Host::Domain(name)) => name == "localhost",
        Some(Host::Ipv4(ip)) => ip.is_loopback(),
        Some(Host::Ipv6(ip)) => ip.is_loopback(),
        None => false,
    };
    match address.scheme() {
        "https" => Ok(()),
        "http" if debug && loopback => Ok(()),
        _ => Err(format!(
            "the API's address `{address}` is no `https://` address, which a build needs, but a build for which Cargo sets `PROFILE` to `debug`, as it does for its profile `dev`, which may name `http://` on a loopback address"
        )),
    }
}
