//! Photographs of the screens of the built app, which `just look` makes on Linux, where the tests'
//! display is their own, for a person to look at.

#[cfg(target_os = "linux")]
mod members;
#[cfg(target_os = "linux")]
mod photographs;
#[cfg(target_os = "linux")]
mod sign_in;
#[cfg(target_os = "linux")]
mod workspaces;

#[cfg(target_os = "linux")]
fn main() {
    photographs::take();
}

/// The task is one of Linux alone.
#[cfg(not(target_os = "linux"))]
fn main() -> std::process::ExitCode {
    std::process::ExitCode::FAILURE
}
