//! The built app in each theme that its device store can keep.

use crate::app::App;
use crate::driver::Driver;

/// Starts the build of the tests twice, one after the other, with a device store that keeps the
/// theme `light` and then `dark`, and gives `look` the driver on the window of each and its theme.
///
/// # Panics
///
/// Panics where `look` does, and as [`App::keep_device_store`] and [`Driver::start`] do.
pub fn in_each_theme(look: impl Fn(&Driver, &str)) {
    for theme in ["light", "dark"] {
        let app = App::built().keeping_theme(theme);
        let driver = Driver::start(&app);
        look(&driver, theme);
    }
}
