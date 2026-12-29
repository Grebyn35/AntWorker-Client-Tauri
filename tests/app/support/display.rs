//! The display that the app opens its window on. On Linux the tests bring one of their own, so
//! that no other program's window is on it: an X server that draws to memory, and a window
//! manager, which is what holds a window to its smallest size.

#[cfg(target_os = "linux")]
use std::os::unix::fs::FileExt;
use std::process::Child;
#[cfg(target_os = "linux")]
use std::process::Command;
#[cfg(target_os = "linux")]
use std::time::Duration;

#[cfg(target_os = "linux")]
use test_support::{PROGRAM_BOUND, output_of, try_for};

/// The file in which `Xvfb` keeps what its first screen shows, in the directory that it is given.
#[cfg(target_os = "linux")]
const SHOWN: &str = "Xvfb_screen0";

/// The file that the window manager has made once it has started, in the directory of [`SHOWN`].
#[cfg(target_os = "linux")]
const MANAGED: &str = "managed";

/// How many times [`Display::answers`] types into a dialog at most.
#[cfg(target_os = "linux")]
const TYPED: usize = 3;

/// How long [`Display::answers`] waits for the dialog to close, or for another over it.
#[cfg(target_os = "linux")]
const CLOSES: Duration = Duration::from_secs(10);

/// The title of the window of [`Display::covered`].
#[cfg(target_os = "linux")]
const COVERS: &str = "Another program";

/// Another program's window over the app's, until this is dropped.
#[cfg(target_os = "linux")]
pub struct Covering(Child);

#[cfg(target_os = "linux")]
impl Drop for Covering {
    fn drop(&mut self) {
        // One that has ended already is as well.
        drop(self.0.kill());
        drop(self.0.wait());
    }
}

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
        self.windows().iter().map(|id| self.title_of(id)).collect()
    }

    /// The title that the system holds of the window `id`, or nothing where it holds none.
    #[cfg(target_os = "linux")]
    fn title_of(&self, id: &str) -> String {
        // As in `_NET_WM_NAME(UTF8_STRING) = "The Product"`, or `WM_NAME(STRING)` of a window that
        // holds no other.
        let names = self.property(&["-id", id, "_NET_WM_NAME", "WM_NAME"]);
        let title = names.lines().find_map(|name| {
            let (_, rest) = name.split_once('"')?;
            rest.rsplit_once('"').map(|(title, _)| title.to_owned())
        });
        title.unwrap_or_default()
    }

    /// Types `path`, and then Enter, into the system's file picker or its save panel, which opens over
    /// the app's window on this display. GTK's opens a field for the path of a file at a `/`, and takes
    /// no key while it does, so the whole path is typed once the `/` was. Where the picker says that
    /// there is no such file, the path is typed again.
    ///
    /// # Panics
    ///
    /// Panics where `xdotool` doesn't run, where no dialog opens within the bound, and where it stays
    /// after the last time that it was typed into.
    #[cfg(target_os = "linux")]
    pub fn picks(&self, path: &std::path::Path) {
        let path = path.to_str().expect("the path is text");
        self.answers(|| {
            if self.windows().len() > 2 {
                // What the picker says of a path that it doesn't find, over it.
                self.keys(&["key", "Return"]);
            }
            self.keys(&["type", "/"]);
            self.keys(&["key", "ctrl+a"]);
            self.keys(&["type", "--delay", "20", path]);
            self.keys(&["key", "Return"]);
        });
    }

    /// Presses Enter in the system's save panel, which opens over the app's window on this display, so
    /// that the file is saved in the folder and by the name that the panel shows.
    ///
    /// # Panics
    ///
    /// Panics where `xdotool` doesn't run, where no dialog opens within the bound, and where it stays
    /// after the last time that it was typed into.
    #[cfg(target_os = "linux")]
    pub fn saves(&self) {
        self.answers(|| self.keys(&["key", "Return"]));
    }

    /// Has `types` type into the system's dialog that opens over the app's window on this display, once
    /// the dialog has the keyboard, and waits until it has closed: where it doesn't within 10 seconds,
    /// or another opens over it, `types` types again, [`TYPED`] times at most.
    ///
    /// # Panics
    ///
    /// Panics where `xdotool` doesn't run, where no dialog opens within the bound, and where it stays
    /// after the last time that it was typed into.
    #[cfg(target_os = "linux")]
    fn answers(&self, types: impl Fn()) {
        super::wait_for("the dialog is over the app's window", || {
            let windows = self.windows();
            let active = self.property(&["-root", "_NET_ACTIVE_WINDOW"]);
            let dialog = windows.get(1)?;
            active.trim_end().ends_with(dialog.as_str()).then_some(())
        });
        for _ in 0..TYPED {
            types();
            let closed = try_for(CLOSES, || {
                let windows = self.windows().len();
                (windows != 2).then_some(windows)
            });
            if closed == Some(1) {
                return;
            }
        }
        panic!("the dialog stays, of {TYPED} times that it was typed into");
    }

    /// Has the keyboard of this display do as `arguments` of `xdotool` say.
    #[cfg(target_os = "linux")]
    fn keys(&self, arguments: &[&str]) {
        let mut program = Command::new("xdotool");
        program.args(arguments).envs(self.env.iter().cloned());
        let answer =
            output_of(program).expect("xdotool runs: tools/linux/packages.txt names its package");
        assert!(answer.status.success(), "xdotool types: {answer:?}");
    }

    /// Opens another program's window over the app's, as a browser's is, until this is dropped, and waits
    /// until it has the keyboard.
    ///
    /// # Panics
    ///
    /// Panics where `xev`, of the system's package `x11-utils`, doesn't run, and where its window doesn't
    /// come to the front within the bound.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn covered(&self) -> Covering {
        let window = Command::new("xev")
            .args(["-name", COVERS, "-geometry", "1920x1200+0+0"])
            .stdout(std::process::Stdio::null())
            .envs(self.env.iter().cloned())
            .spawn()
            .expect("xev runs: tools/linux/packages.txt names its package");
        let covering = Covering(window);
        super::wait_for("the other window is in front", || {
            (self.title_in_front() == COVERS).then_some(())
        });
        covering
    }

    /// Minimizes the window in front, and waits until none is.
    ///
    /// # Panics
    ///
    /// Panics where `xdotool` doesn't run, and where the window stays.
    #[cfg(target_os = "linux")]
    pub fn minimize_the_front(&self) {
        let title = self.title_in_front();
        self.keys(&["getactivewindow", "windowminimize"]);
        super::wait_for("the window is minimized", || {
            (self.title_in_front() != title).then_some(())
        });
    }

    /// The title of the window that has the keyboard, or nothing where none has.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn title_in_front(&self) -> String {
        // As in `_NET_ACTIVE_WINDOW(WINDOW): window id # 0x1200003`.
        let active = self.property(&["-root", "_NET_ACTIVE_WINDOW"]);
        let id = active.rsplit_once("# ").map(|(_, id)| id.trim());
        id.map(|id| self.title_of(id)).unwrap_or_default()
    }

    /// The themes that the one window on this display gives the window manager for its frame, from
    /// now on, once the display holds one.
    ///
    /// # Panics
    ///
    /// Panics where `xprop` doesn't run, and where the display holds no window within the bound.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn window_themes(&self) -> WindowThemes {
        let id = super::wait_for("the display holds the app's window", || {
            self.windows().into_iter().next()
        });
        let told = tempfile::NamedTempFile::new().expect("the system gives a temporary file");
        let writes = told.reopen().expect("the file is there");
        let reader = self
            .xprop()
            .args(["-id", &id, "-spy", "_GTK_THEME_VARIANT"])
            .stdout(writes)
            .spawn()
            .expect("xprop runs: tools/linux/packages.txt names its package");
        WindowThemes { reader, told }
    }

    /// The IDs of the windows that the window manager holds on this display, as `xprop` writes them.
    #[cfg(target_os = "linux")]
    fn windows(&self) -> Vec<String> {
        // As in `_NET_CLIENT_LIST(WINDOW): window id # 0x1200003, 0x1400007`, which has no `#`
        // while the list is empty.
        let clients = self.property(&["-root", "_NET_CLIENT_LIST"]);
        let Some((_, ids)) = clients.split_once('#') else {
            return Vec::new();
        };
        ids.split(',')
            .map(|id| id.trim().to_owned())
            .filter(|id| !id.is_empty())
            .collect()
    }

    /// What `xprop` says of a window's property, which `arguments` name.
    #[cfg(target_os = "linux")]
    fn property(&self, arguments: &[&str]) -> String {
        let mut program = self.xprop();
        program.args(arguments);
        let answer =
            output_of(program).expect("xprop runs: tools/linux/packages.txt names its package");
        String::from_utf8_lossy(&answer.stdout).into_owned()
    }

    /// `xprop`, of the system's package `x11-utils`, on this display.
    #[cfg(target_os = "linux")]
    fn xprop(&self) -> Command {
        let mut program = Command::new("xprop");
        program.envs(self.env.iter().cloned());
        program
    }
}

/// The themes that a window gives the window manager for its frame, until this is dropped.
#[cfg(target_os = "linux")]
pub struct WindowThemes {
    reader: Child,
    told: tempfile::NamedTempFile,
}

#[cfg(target_os = "linux")]
impl WindowThemes {
    /// Whether the window's theme was dark, as the reader came to read it: the first, and one for
    /// each time that the window gave a theme since. Of two that the window gave one right after the
    /// other, the reader can come to both once the second is there, and then reads that one twice.
    ///
    /// # Panics
    ///
    /// Panics where the file that the reader writes to can't be read.
    #[must_use]
    pub fn seen(&self) -> Vec<bool> {
        // As in `_GTK_THEME_VARIANT(UTF8_STRING) = "dark"`, whose text is empty, with no quotes, for
        // a window whose theme is light.
        std::fs::read_to_string(self.told.path())
            .expect("the reader's file is there")
            .split_inclusive('\n')
            .filter(|line| line.ends_with('\n'))
            .map(|line| line.contains("\"dark\""))
            .collect()
    }
}

#[cfg(target_os = "linux")]
impl Drop for WindowThemes {
    fn drop(&mut self) {
        // A reader that has ended already needs no end.
        drop(self.reader.kill());
        drop(self.reader.wait());
    }
}

impl Drop for Display {
    fn drop(&mut self) {
        #[cfg(target_os = "linux")]
        for program in self.programs.iter_mut().rev() {
            // A server that is asked to end removes its lock and its socket from `/tmp`, where one
            // that is killed leaves them (OPS-06).
            let mut ask = Command::new("kill");
            ask.args(["-TERM", &program.id().to_string()]);
            drop(output_of(ask));
            let ended = try_for(PROGRAM_BOUND, || program.try_wait().ok().flatten());
            if ended.is_none() {
                drop(program.kill());
                drop(program.wait());
            }
        }
    }
}
