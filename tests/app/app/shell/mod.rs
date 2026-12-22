//! The app tests of the `shell` area.

#[cfg(target_os = "linux")]
mod limits;
mod log;
#[cfg(target_os = "linux")]
mod pictures;
#[cfg(target_os = "linux")]
mod region;
#[cfg(target_os = "linux")]
mod theme;
#[cfg(target_os = "linux")]
mod window;
#[cfg(target_os = "linux")]
mod zoom;
