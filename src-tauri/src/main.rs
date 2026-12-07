//! The app's program: it starts the shell.

// A release build for Windows opens no console window beside the app's own.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    client::run();
}
