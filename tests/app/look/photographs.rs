//! The photographs of `just look`, for a person to look at: the window tests lay nothing out, and the
//! development server of `just dev` lets in styles that an installed app refuses (SEC-03). Each area
//! names its screens in a file of its own, which [`AREAS`] lists.
//!
//! `look <name>...` photographs the screens whose names hold one of the names, and each of them where
//! it is given none, into [`INTO`]: in the light and the dark theme, at [`WIDE`], and at the window's
//! smallest size at the zooms of [`ZOOMS`].

mod invitations;
mod members;
mod profile;
mod security;
mod sign_in;
mod workspace_files;
mod workspaces;
mod your_files;

use std::io::Write as _;
use std::path::PathBuf;

use app_support::{App, Driver, SignIn, repository};
use serde_json::json;

/// The screens of each area.
const AREAS: [&[Screen]; 8] = [
    sign_in::SCREENS,
    workspaces::SCREENS,
    members::SCREENS,
    invitations::SCREENS,
    workspace_files::SCREENS,
    profile::SCREENS,
    security::SCREENS,
    your_files::SCREENS,
];

/// Where the photographs go, from the repository's root, in the place of those of the run before.
const INTO: &str = "target/look";

/// The size at which the window opens, in pixels.
const WIDE: (u32, u32) = (1280, 800);

/// The least size that the window takes, in pixels (SHELL-001).
const SMALLEST: (u32, u32) = (1100, 600);

/// The zooms at which a screen is photographed at the smallest size, each with how many steps of the
/// zoom come after the one before it (SHELL-078).
const ZOOMS: [(u32, usize); 3] = [(100, 0), (150, 3), (200, 2)];

/// A screen: its name, which starts with its area's, and what brings a window that shows Sign in of
/// the app that it is given to the screen, by the answers of the stand-in API and by keys and clicks.
pub type Screen = (&'static str, fn(App) -> SignIn);

/// Takes the photographs, as the file's own comment says.
pub fn take() {
    let named: Vec<String> = std::env::args().skip(1).collect();
    let into = repository().join(INTO);
    // The directory of an earlier run, where there is one.
    let _none_there = std::fs::remove_dir_all(&into);
    std::fs::create_dir_all(&into).expect("the directory of the photographs is made");
    for (name, shows) in AREAS.concat() {
        if !named.is_empty() && !named.iter().any(|part| name.contains(part.as_str())) {
            continue;
        }
        for theme in ["light", "dark"] {
            let window = shows(App::built().keeping_theme(theme));
            photograph(&window.driver, |size| {
                into.join(format!("{name}-{theme}-{size}.png"))
            });
        }
        writeln!(std::io::stdout(), "{INTO}/{name}-*.png").expect("what was made is printed");
    }
}

/// Whether each motion of the window that ends has ended, as a dialog's that comes, where the turning of
/// a spinner never does.
const STILL: &str = "document.getAnimations().every((motion) => \
    motion.playState !== 'running' || motion.effect.getComputedTiming().endTime === Infinity)";

/// Photographs the window of `driver` at each size and zoom, into the file that `file` gives for its
/// name, each once the window stands still.
fn photograph(driver: &Driver, file: impl Fn(&str) -> PathBuf) {
    let taken = |name: &str| {
        // What came has its motion from the frame that draws it.
        driver.wait_for_a_frame();
        driver.wait_until(STILL);
        driver.photograph(&file(name));
    };
    driver.resize(WIDE.0, WIDE.1);
    taken("wide");
    driver.resize(SMALLEST.0, SMALLEST.1);
    for (zoom, steps) in ZOOMS {
        for _ in 0..steps {
            let zoomed = driver.invoke("plugin:shell|zoom", "{ step: 'in' }");
            assert_eq!(zoomed[0], json!("ok"), "the window zooms in");
        }
        taken(&format!("small-{zoom}"));
    }
}
