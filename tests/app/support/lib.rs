//! What the app tests share (TEST-07): the built app and where it keeps its log, the app as
//! `just dev` runs it, the driver that reads and presses in its window, Sign in in that window, the
//! app in each theme that its device store can keep, the display that it opens the window on, and
//! the desktop whose setting of light or dark it reads.

mod app;
#[cfg(any(target_os = "linux", windows))]
mod desktop;
mod dev;
mod display;
mod driver;
mod http;
mod installed;
mod press;
mod sign_in;
#[cfg(any(target_os = "linux", windows))]
mod theme;

pub use app::{App, Running, api_port, identifier, product_name, updates_port, wait_for};
#[cfg(any(target_os = "linux", windows))]
pub use desktop::Desktop;
pub use dev::{Dev, dev_server_port};
pub use driver::{Driver, Key};
pub use installed::{Builds, Installed, Release, end_all};
pub use press::Pressing;
pub use sign_in::{PASSWORD, SignIn, challenge, held_failure, signed_in, too_many};
#[cfg(any(target_os = "linux", windows))]
pub use theme::in_each_theme;
