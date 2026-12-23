//! The app tests: each runs the built app, with its shell and its window (TEST-02). They run
//! one at a time, for what they share, which `docs/operations/ci.md` names.

#[cfg(target_os = "linux")]
mod components;
#[cfg(target_os = "linux")]
mod navigation;
mod shell;
#[cfg(target_os = "linux")]
mod sign_in;
#[cfg(target_os = "linux")]
mod startup;
