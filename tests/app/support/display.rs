//! The display that the app opens its window on. On Linux the tests bring one of their own, so
//! that no other program's window is on it: an X server that draws to memory, and a window
//! manager, which is what holds a window to its smallest size.

#[cfg(target_os = "linux")]
use std::os::unix::fs::FileExt;
use std::process::Child;
#[cfg(target_os = "linux")]
use std::process::Command;

/// The file in which `Xvfb` keeps what its first screen shows, in the directory that it is given.
#[cfg(target_os = "linux")]
const SHOWN: &str = "Xvfb_screen0";

/// The file that the window manager has made once it has started, in the directory of [`SHOWN`].
#[cfg(target_os = "linux")]
const MANAGED: &str = "managed";

/// A display, until it is dropped.
pub struct Display {
    #[cfg_attr(
        not(target_os = "linux"),
        expect(dead_code, reason = "only Linux starts programs for a display")
    )]
    programs: Vec<Child>,
    /// The directory of the file that holds what the display shows, on Linux.
    #[cfg(target_os = "linux")]
    memory: tempfile::TempDir,
    /// What an app's environment needs to open its window on this display.
    pub env: Vec<(String, String)>,
}

impl Display {
    /// The display that is there.
    #[cfg(not(target_os = "linux"))]
    #[must_use]
    pub fn open() -> Self {
        Self {
            programs: Vec::new(),
            env: Vec::new(),
        }
    }

    /// A new display: an X server that draws to a file of its own, and a window manager on it, once
    /// that has started: a window that asks to show while `openbox` still starts may never show, and
    /// its page then draws no frame.
    ///
    /// # Panics
    ///
    /// Panics where `Xvfb` or `openbox` doesn't start.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn open() -> Self {
        let name = ":97";
        let memory = tempfile::tempdir().expect("the system gives a temporary directory");
        let server = Command::new("Xvfb")
            .args([name, "-screen", "0", "1920x1200x24", "-nolisten", "tcp"])
            .arg("-fbdir")
            .arg(memory.path())
            .spawn()
            .expect("Xvfb starts");
        let ready = std::path::Path::new("/tmp/.X11-unix/X97");
        let shown = memory.path().join(SHOWN);
        super::wait_for("the display is there", || {
            (ready.exists() && shown.exists()).then_some(())
        });
        let managed = memory.path().join(MANAGED);
        let manager = Command::new("openbox")
            .arg("--startup")
            .arg(format!("touch {}", managed.display()))
            .env("DISPLAY", name)
            .spawn()
            .expect("openbox starts");
        super::wait_for("the window manager has started", || {
            managed.exists().then_some(())
        });
        Self {
            programs: vec![server, manager],
            memory,
            // GTK opens the window on the display that `DISPLAY` names where its backend is X's.
            env: vec![
                ("DISPLAY".into(), name.into()),
                ("GDK_BACKEND".into(), "x11".into()),
            ],
        }
    }
}

impl Display {
    /// The red, the green and the blue of the point of this display that is `x` from its left and `y`
    /// from its top, as it shows now: the server keeps what it shows in a file, in the form of the
    /// program `xwd`, whose header of numbers of 4 bytes says where the first point is.
    ///
    /// # Panics
    ///
    /// Panics where the server's file can't be read.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn color_at(&self, x: u32, y: u32) -> [u8; 3] {
        let file = std::fs::File::open(self.memory.path().join(SHOWN))
            .expect("the server keeps what it shows in a file");
        let number = |place: u64| {
            let mut bytes = [0; 4];
            file.read_exact_at(&mut bytes, place * 4)
                .expect("the file has its header");
            u32::from_be_bytes(bytes)
        };
        // The places in the header of its own size, of the bytes of a line, and of how many colors of
        // 12 bytes stand between it and the first line.
        let (header, line, colors) = (number(0), number(12), number(19));
        let mut point = [0; 4];
        file.read_exact_at(
            &mut point,
            u64::from(header + colors * 12 + y * line + x * 4),
        )
        .expect("the file holds the point");
        let [blue, green, red, _] = point;
        [red, green, blue]
    }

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
