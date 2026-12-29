//! The app tests of the `shell` area.

#[cfg(any(target_os = "linux", windows))]
mod limits;
mod log;
#[cfg(any(target_os = "linux", windows))]
mod pictures;
#[cfg(target_os = "linux")]
mod provider;
#[cfg(target_os = "linux")]
mod region;
#[cfg(any(target_os = "linux", windows))]
mod restart;
#[cfg(any(target_os = "linux", windows))]
mod theme;
#[cfg(target_os = "linux")]
mod transfers;
#[cfg(windows)]
mod typed;
#[cfg(target_os = "linux")]
mod window;
#[cfg(target_os = "linux")]
mod zoom;
