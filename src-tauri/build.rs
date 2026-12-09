//! Builds what Tauri generates for the shell: the context, and a permission for each command.

use tauri_build::{Attributes, InlinedPlugin};

/// The commands of the `shell` area, each of which gets a permission of its own (SEC-04).
const SHELL_COMMANDS: &[&str] = &["log", "region", "restart_to_update", "update_status"];

fn main() {
    let attributes =
        Attributes::new().plugin("shell", InlinedPlugin::new().commands(SHELL_COMMANDS));
    if let Err(error) = tauri_build::try_build(attributes) {
        #[expect(
            clippy::panic,
            reason = "a build script fails by a panic, whose message Cargo shows"
        )]
        {
            panic!("the Tauri build failed: {error:#}");
        }
    }
}
