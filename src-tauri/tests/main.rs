//! The shell tests: each runs the shell's code with no window (TEST-02), on a stand-in for the
//! device, and takes the window's place itself (TEST-03).
//!
//! `cfg(test)` always holds here: it marks what the tests share as test code, where Clippy lets
//! a failure be a panic (CODE-16).

#[cfg(test)]
mod shell;
#[cfg(test)]
mod startup;
#[cfg(test)]
mod support;
