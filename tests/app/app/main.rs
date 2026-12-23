//! The app tests: each runs the built app, with its shell and its window (TEST-02). They run
//! one at a time, for what they share, which `docs/operations/ci.md` names.

#[cfg(any(target_os = "linux", windows))]
mod components;
#[cfg(any(target_os = "linux", windows))]
mod navigation;
mod shell;
#[cfg(any(target_os = "linux", windows))]
mod sign_in;
#[cfg(any(target_os = "linux", windows))]
mod startup;
