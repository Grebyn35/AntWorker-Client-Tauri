//! What the app tests share (TEST-07): the built app and where it keeps its log, the driver
//! that reads and presses in its window, and the display that it opens the window on.

mod app;
mod display;
mod driver;
mod http;
mod installed;
mod press;

pub use app::{App, Running, identifier, product_name, updates_port, wait_for};
pub use driver::Driver;
pub use installed::{Builds, Installed, end_all};
pub use press::Pressing;
