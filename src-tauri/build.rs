//! Builds what Tauri generates for the shell: the context, and a permission for each command, and
//! fails where the build's settings name no API's address that the build may send to.

use tauri_build::{Attributes, InlinedPlugin};

/// The commands of the `shell` area, each of which gets a permission of its own (SEC-04).
const SHELL_COMMANDS: &[&str] = &[
    "log",
    "region",
    "send",
    "restart_to_update",
    "update_status",
];

fn main() {
    let attributes =
        Attributes::new().plugin("shell", InlinedPlugin::new().commands(SHELL_COMMANDS));
    let built = tauri_build::try_build(attributes)
        .map_err(|error| format!("the Tauri build failed: {error:#}"))
        .and_then(|()| api_address());
    if let Err(why) = built {
        #[expect(
            clippy::panic,
            reason = "a build script fails by a panic, whose message Cargo shows"
        )]
        {
            panic!("{why}");
        }
    }
}

/// Fails, with why, where the build's settings name no API's address as `plugins.shell.api`,
/// or where they name one that is not `https://`, but for `http://` on `127.0.0.1`, `[::1]` or
/// `localhost` in a build of Cargo's profile `debug`, which a development build is. The settings
/// are `tauri.conf.json` with `TAURI_CONFIG`, which Tauri's command line gives the settings of
/// `--config` in, merged into them as a JSON Merge Patch, as Tauri's build reads them.
fn api_address() -> Result<(), String> {
    println!("cargo:rerun-if-changed=tauri.conf.json");
    println!("cargo:rerun-if-env-changed=TAURI_CONFIG");
    let read =
        |text: &str| serde_json::from_str::<serde_json::Value>(text).map_err(|e| e.to_string());
    #[expect(
        clippy::disallowed_methods,
        reason = "a build script runs no async code, so it may block (CODE-07)"
    )]
    let text = std::fs::read_to_string("tauri.conf.json").map_err(|error| error.to_string())?;
    let mut settings = read(&text)?;
    if let Ok(more) = std::env::var("TAURI_CONFIG") {
        merge(&mut settings, &read(&more)?);
    }
    let address = settings
        .pointer("/plugins/shell/api")
        .and_then(serde_json::Value::as_str)
        .ok_or("the build's settings name no API's address as `plugins.shell.api`")?;
    let development = std::env::var("PROFILE").as_deref() == Ok("debug");
    let loopback = ["http://127.0.0.1", "http://[::1]", "http://localhost"]
        .iter()
        .any(|start| {
            address
                .strip_prefix(start)
                .is_some_and(|rest| rest.is_empty() || rest.starts_with([':', '/']))
        });
    if address.starts_with("https://") || (development && loopback) {
        Ok(())
    } else {
        Err(format!(
            "the API's address `{address}` is no `https://` address, which a build needs, but a development build, which may name `http://` on a loopback address"
        ))
    }
}

/// Merges `patch` into `settings`, as a JSON Merge Patch (RFC 7396) does.
fn merge(settings: &mut serde_json::Value, patch: &serde_json::Value) {
    let serde_json::Value::Object(patch) = patch else {
        *settings = patch.clone();
        return;
    };
    if !settings.is_object() {
        *settings = serde_json::Value::Object(serde_json::Map::new());
    }
    if let serde_json::Value::Object(fields) = settings {
        for (name, value) in patch {
            if value.is_null() {
                fields.remove(name);
            } else {
                merge(
                    fields
                        .entry(name.clone())
                        .or_insert(serde_json::Value::Null),
                    value,
                );
            }
        }
    }
}
