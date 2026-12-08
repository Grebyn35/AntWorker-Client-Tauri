//! The display that the app opens its window on. On Linux the tests bring one of their own, so
//! that no other program's window is on it: an X server that draws to memory, and a window
//! manager, which is what holds a window to its smallest size.

use std::process::{Child, Command};

/// A display, until it is dropped.
pub struct Display {
    #[cfg_attr(
        not(target_os = "linux"),
        expect(dead_code, reason = "only Linux starts programs for a display")
    )]
    programs: Vec<Child>,
    /// What an app's environment needs to open its window on this display.
    pub env: Vec<(String, String)>,
}

impl Display {
    /// On Linux a new display, and on the other systems the one that is there.
    ///
    /// # Panics
    ///
    /// Panics where, on Linux, `Xvfb` or `openbox` doesn't start.
    #[must_use]
    pub fn open() -> Self {
        if !cfg!(target_os = "linux") {
            return Self {
                programs: Vec::new(),
                env: Vec::new(),
            };
        }
        let name = ":97";
        let server = Command::new("Xvfb")
            .args([name, "-screen", "0", "1920x1200x24", "-nolisten", "tcp"])
            .spawn()
            .expect("Xvfb starts");
        let ready = std::path::Path::new("/tmp/.X11-unix/X97");
        super::wait_for("the display is there", || ready.exists().then_some(()));
        let manager = Command::new("openbox")
            .env("DISPLAY", name)
            .spawn()
            .expect("openbox starts");
        Self {
            programs: vec![server, manager],
            // GTK opens the window on the display that `DISPLAY` names where its backend is X's.
            env: vec![
                ("DISPLAY".into(), name.into()),
                ("GDK_BACKEND".into(), "x11".into()),
            ],
        }
    }
}

impl Display {
    /// The title of each window that the window manager holds on this display, as the system
    /// holds it, apart from the title of the page that a window shows.
    ///
    /// # Panics
    ///
    /// Panics where `xprop`, of the system's package `x11-utils`, doesn't run.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn window_titles(&self) -> Vec<String> {
        let read = |arguments: &[&str]| {
            let answer = Command::new("xprop")
                .envs(self.env.iter().cloned())
                .args(arguments)
                .output()
                .expect("xprop runs: tools/linux/packages.txt names its package");
            String::from_utf8_lossy(&answer.stdout).into_owned()
        };
        // As in `_NET_CLIENT_LIST(WINDOW): window id # 0x1200003, 0x1400007`, which has no `#`
        // while the list is empty.
        let clients = read(&["-root", "_NET_CLIENT_LIST"]);
        let Some((_, ids)) = clients.split_once('#') else {
            return Vec::new();
        };
        ids.split(',')
            .map(str::trim)
            .filter(|id| !id.is_empty())
            .map(|id| {
                // As in `_NET_WM_NAME(UTF8_STRING) = "The Product"`.
                let name = read(&["-id", id, "_NET_WM_NAME"]);
                name.split_once('"')
                    .and_then(|(_, rest)| rest.rsplit_once('"'))
                    .map(|(title, _)| title.to_owned())
                    .unwrap_or_default()
            })
            .collect()
    }
}

impl Drop for Display {
    fn drop(&mut self) {
        #[cfg(target_os = "linux")]
        for program in self.programs.iter_mut().rev() {
            // A program that has ended already needs no end.
            drop(program.kill());
            drop(program.wait());
        }
    }
}
