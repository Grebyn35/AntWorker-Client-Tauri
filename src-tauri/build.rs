//! Builds what Tauri generates for the shell before its code compiles, such as a permission for each
//! command, and the color of the window's background in each theme, and fails where the build's
//! settings name no API's address that the build may send to.

#[path = "build/address.rs"]
mod address;
#[path = "build/canvas.rs"]
mod canvas;

use tauri_build::{Attributes, InlinedPlugin};

/// The commands of the `shell` area, each of which gets a permission of its own (SEC-04).
const SHELL_COMMANDS: &[&str] = &[
    "copy",
    "copy_public_link",
    "copy_secret",
    "choose",
    "choose_file",
    "choose_place",
    "chosen",
    "continue_with",
    "download",
    "give_up_provider",
    "log",
    "open_provider_again",
    "open_terms",
    "picture",
    "region",
    "restart",
    "restart_to_update",
    "send",
    "show_in_folder",
    "stop_transfer",
    "update_status",
    "upload",
    "version",
    "zoom",
];

/// The commands of the `startup` area, each of which gets a permission of its own (SEC-04).
const STARTUP_COMMANDS: &[&str] = &["session", "reconnecting"];

fn main() {
    let attributes = Attributes::new()
        .plugin("shell", InlinedPlugin::new().commands(SHELL_COMMANDS))
        .plugin("startup", InlinedPlugin::new().commands(STARTUP_COMMANDS));
    let built = tauri_build::try_build(attributes)
        .map_err(|error| format!("the Tauri build failed: {error:#}"))
        .and_then(|()| api_address())
        .and_then(|()| backgrounds());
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

/// Fails, with why, where a file of settings of the system that the build is for stands beside
/// `tauri.conf.json`, as `tauri.<system>.conf.json`, `tauri.<system>.conf.json5` or
/// `Tauri.<system>.toml`, of the system that Cargo gives in `CARGO_CFG_TARGET_OS`, which Tauri's
/// build merges into it where the features of Tauri's crates read that form, and the check
/// doesn't read. It watches none of those files, since Cargo runs a build script that watches a
/// file that doesn't exist again on every build: the check of the repository's settings refuses
/// such a file (ADR-0039). Otherwise it fails where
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
            "{found} holds settings of one system, which Tauri's build merges into the build's where the features of Tauri's crates read that form, and the check of the API's address doesn't read"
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

/// The tokens of the page's look, from the shell's directory.
const TOKENS: &str = "../src/components/tokens.css";

/// Writes `canvas.rs` into the build's directory: `LIGHT` and `DARK`, the colors of the window's
/// background, as [`canvas::canvases`] makes them of the page's tokens. Fails, with why, where it
/// makes none, and where a file can't be read or written.
#[expect(
    clippy::disallowed_methods,
    reason = "a build script runs no async code, so it may block (CODE-07)"
)]
fn backgrounds() -> Result<(), String> {
    println!("cargo:rerun-if-changed={TOKENS}");
    let tokens = std::fs::read_to_string(TOKENS)
        .map_err(|error| format!("{TOKENS} is not read: {error}"))?;
    let [light, dark] = canvas::canvases(&tokens).map_err(|why| format!("{TOKENS}: {why}"))?;
    let constant = |name: &str, [red, green, blue]: [u8; 3]| {
        format!("const {name}: Color = Color({red}, {green}, {blue}, 255);\n")
    };
    let into = std::env::var("OUT_DIR").map_err(|error| error.to_string())?;
    std::fs::write(
        std::path::Path::new(&into).join("canvas.rs"),
        constant("LIGHT", light) + &constant("DARK", dark),
    )
    .map_err(|error| error.to_string())
}
