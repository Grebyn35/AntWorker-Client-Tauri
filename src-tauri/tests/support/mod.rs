//! What the shell tests share (TEST-07): the app as a test starts it, and the stand-in for the
//! device.

mod app;
mod device;

pub use app::{
    NEWER_VERSION, Start, Started, build_with_updater, newer, start, start_alone, wait_for,
};
pub use device::TestDevice;
