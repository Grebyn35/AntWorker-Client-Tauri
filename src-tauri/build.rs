//! Builds what Tauri generates for the shell: the context, and a permission for each command, and
//! fails where the build's settings name no API's address that the build may send to.

#[path = "build/address.rs"]
mod address;

use tauri_build::{Attributes, InlinedPlugin};

/// The commands of the `shell` area, each of which gets a permission of its own (SEC-04).
const SHELL_COMMANDS: &[&str] = &[
    "log",
    "region",
    "send",
    "restart_to_update",
    "update_status",
];

/// The commands of the `startup` area, each of which gets a permission of its own (SEC-04).
const STARTUP_COMMANDS: &[&str] = &["session"];

fn main() {
    let attributes = Attributes::new()
        .plugin("shell", InlinedPlugin::new().commands(SHELL_COMMANDS))
        .plugin("startup", InlinedPlugin::new().commands(STARTUP_COMMANDS));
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

/// Fails, with why, where a file of settings of the system that the build is for, which Tauri's
/// build merges into `tauri.conf.json`, stands beside it, as `tauri.<system>.conf.json`,
/// `tauri.<system>.conf.json5` or `Tauri.<system>.toml`, of the system that Cargo gives in
/// `CARGO_CFG_TARGET_OS`, since the check doesn't read it, and otherwise where
/// [`address::check_settings`] fails on the build's settings, which it reads: `tauri.conf.json`,
/// with `TAURI_CONFIG`, where Cargo's environment has it, and the profile that Cargo gives in
/// `PROFILE`.
fn api_address() -> Result<(), String> {
    println!("cargo:rerun-if-changed=tauri.conf.json");
    println!("cargo:rerun-if-env-changed=TAURI_CONFIG");
    let system = std::env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();
    let merged = [
        format!("tauri.{system}.conf.json"),
        format!("tauri.{system}.conf.json5"),
        format!("Tauri.{system}.toml"),
    ];
    #[expect(
        clippy::disallowed_methods,
        reason = "a build script runs no async code, so it may block (CODE-07)"
    )]
    let found = merged
        .iter()
        .find(|name| std::path::Path::new(name).exists());
    if let Some(found) = found {
        return Err(format!(
            "{found} holds settings of one system, which Tauri's build merges into the build's, and the check of the API's address doesn't read"
        ));
    }
    #[expect(
        clippy::disallowed_methods,
        reason = "a build script runs no async code, so it may block (CODE-07)"
    )]
    let settings = std::fs::read_to_string("tauri.conf.json").map_err(|error| error.to_string())?;
    let patch = std::env::var("TAURI_CONFIG").ok();
    let profile = std::env::var("PROFILE").unwrap_or_default();
    address::check_settings(&settings, patch.as_deref(), &profile)
}
