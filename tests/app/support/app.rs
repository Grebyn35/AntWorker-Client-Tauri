//! The built app as an app test starts it, and where it keeps its log.

use std::fs::File;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::time::Duration;

use serde_json::{Value, json};
use test_support::{PROGRAM_BOUND, status_within};

use crate::display::Display;

/// How long a test waits for what it expects before it fails (TEST-05): longer than the app takes
/// to open its window on CI's runners.
const BOUND: Duration = Duration::from_secs(180);

/// The settings that the tests' builds take over the app's own.
fn test_settings() -> Value {
    serde_json::from_str(include_str!("../tauri.conf.json")).expect("the tests' settings are JSON")
}

/// The app's own settings.
pub(crate) fn settings() -> Value {
    serde_json::from_str(include_str!("../../../src-tauri/tauri.conf.json"))
        .expect("the app's settings are JSON")
}

/// The identifier that the systems know a build of the tests by, so that a test touches no
/// file of an app that a person installed.
///
/// # Panics
///
/// Panics where the tests' settings name none.
#[must_use]
pub fn identifier() -> String {
    test_settings()["identifier"]
        .as_str()
        .expect("the tests' settings name an identifier")
        .to_owned()
}

/// The product's name.
///
/// # Panics
///
/// Panics where the app's settings name none.
#[must_use]
pub fn product_name() -> String {
    settings()["productName"]
        .as_str()
        .expect("the app's settings name the product")
        .to_owned()
}

/// The loopback port at which a build of the tests asks for updates.
///
/// # Panics
///
/// Panics where the tests' settings give no such address.
#[must_use]
pub fn updates_port() -> u16 {
    test_settings()["plugins"]["updater"]["endpoints"][0]
        .as_str()
        .and_then(|endpoint| endpoint.strip_prefix("http://127.0.0.1:"))
        .and_then(|rest| rest.split('/').next())
        .and_then(|port| port.parse().ok())
        .expect("the tests' settings ask a loopback port for updates")
}

/// The loopback port at which a build of the tests asks the API.
///
/// # Panics
///
/// Panics where the tests' settings give no such address.
#[must_use]
pub fn api_port() -> u16 {
    test_settings()["plugins"]["shell"]["api"]
        .as_str()
        .and_then(|address| address.strip_prefix("http://127.0.0.1:"))
        .and_then(|port| port.parse().ok())
        .expect("the tests' settings name a loopback port as the API's")
}

/// The repository's directory.
#[must_use]
pub fn repository() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}

/// The variable of the environment that names to an app on Linux a session bus that isn't there, by
/// a socket in the directory `own` that nothing makes, so that the app reaches no store of secrets,
/// the one of the person at the machine among them (TEST-05).
pub(crate) fn no_session_bus(own: &Path) -> (String, String) {
    let socket = own.join("no-session-bus");
    (
        "DBUS_SESSION_BUS_ADDRESS".to_owned(),
        format!("unix:path={}", socket.display()),
    )
}

/// Where a system keeps the log file of the app that `identifier` names, as the `shell` area's
/// spec states it, given the directory that takes the place of the person's own.
fn log_file(identifier: &str, home: &Path) -> PathBuf {
    let logs = if cfg!(target_os = "macos") {
        home.join("Library/Logs").join(identifier)
    } else if cfg!(windows) {
        home.join(identifier).join("logs")
    } else {
        home.join(".local/share").join(identifier).join("logs")
    };
    logs.join("app.log")
}

/// A build of the app, and what a test gives its environment.
pub struct App {
    program: PathBuf,
    /// The identifier that the systems know the build by, which names where its log file is.
    identifier: String,
    /// The directory that the app takes for the person's own, where a test can give it one:
    /// on Linux it is a directory of the test's own, and elsewhere the system's.
    home: PathBuf,
    _own_home: Option<tempfile::TempDir>,
    pub(crate) env: Vec<(String, String)>,
    /// The directory that a driver gives WebView2 for its files, where a test gives it one.
    #[cfg(windows)]
    webview_files: Option<PathBuf>,
}

impl App {
    /// The build that `just build-for-tests` makes: the app with its window, as no installer.
    ///
    /// # Panics
    ///
    /// Panics where the build isn't there.
    #[must_use]
    pub fn built() -> Self {
        let name = if cfg!(windows) {
            "client.exe"
        } else {
            "client"
        };
        Self::at(repository().join("target/debug").join(name))
    }

    /// The app at `program`, a build of the tests, which the systems know by [`identifier`].
    ///
    /// # Panics
    ///
    /// Panics where no file is there.
    #[must_use]
    pub fn at(program: PathBuf) -> Self {
        Self::known_as(program, identifier())
    }

    /// The app at `program`, which the systems know by `identifier`.
    ///
    /// # Panics
    ///
    /// Panics where no file is there.
    #[must_use]
    pub fn known_as(program: PathBuf, identifier: String) -> Self {
        assert!(
            program.is_file(),
            "the app is built at {}: run `just app-test`, which builds it",
            program.display()
        );
        if cfg!(target_os = "linux") {
            let own = tempfile::tempdir().expect("the system gives a temporary directory");
            let home = own.path().to_owned();
            // Empty, each has its directory in the home folder, whatever the machine sets.
            let own_directories = ["XDG_CACHE_HOME", "XDG_CONFIG_HOME", "XDG_DATA_HOME"]
                .map(|name| (name.to_owned(), String::new()));
            let mut env = vec![
                ("HOME".to_owned(), home.display().to_string()),
                no_session_bus(&home),
            ];
            env.extend(own_directories);
            return Self {
                program,
                identifier,
                home,
                _own_home: Some(own),
                env,
                #[cfg(windows)]
                webview_files: None,
            };
        }
        let variable = if cfg!(windows) {
            "LOCALAPPDATA"
        } else {
            "HOME"
        };
        let home = PathBuf::from(
            std::env::var_os(variable).expect("the system names the person's directory"),
        );
        let app = Self {
            program,
            identifier,
            home,
            _own_home: None,
            env: Vec::new(),
            #[cfg(windows)]
            webview_files: None,
        };
        // On these systems the log is in the system's own place, so a test starts from none.
        if app.log_file().exists() {
            std::fs::remove_file(app.log_file())
                .expect("the log file of an earlier test is removed");
        }
        // What a test that was stopped left.
        #[cfg(windows)]
        app.forget();
        app
    }

    /// Gives the app's environment `name` with `value`.
    #[must_use]
    pub fn with_env(mut self, name: &str, value: &str) -> Self {
        self.env.retain(|(held, _)| held != name);
        self.env.push((name.to_owned(), value.to_owned()));
        self
    }

    /// This app with `directory` for WebView2's files, which stay there once the app has ended: a
    /// driver otherwise gives WebView2 a directory that it removes then.
    #[cfg(windows)]
    #[must_use]
    pub fn with_webview_files_in(mut self, directory: &Path) -> Self {
        self.webview_files = Some(directory.to_owned());
        self
    }

    /// What a driver takes of this app: its program, and the directory of WebView2's files, where a test
    /// gives one.
    pub(crate) fn driven(&self) -> Value {
        #[cfg(windows)]
        if let Some(directory) = &self.webview_files {
            return json!({
                "application": self.program,
                "webviewOptions": { "userDataFolder": directory },
            });
        }
        json!({ "application": self.program })
    }

    /// The directory of the app's data, which holds its device store (SHELL-033).
    #[cfg(any(target_os = "linux", windows))]
    fn data_dir(&self) -> PathBuf {
        let data = if cfg!(windows) {
            PathBuf::from(std::env::var_os("APPDATA").expect("the system names the directory"))
        } else {
            self.home.join(".local/share")
        };
        data.join(&self.identifier)
    }

    /// Removes what the app kept in the places that Windows gives its identifier, but for its log:
    /// the device store, and the secrets of the Credential Manager (SHELL-027, SHELL-039).
    #[cfg(windows)]
    fn forget(&self) {
        // Neither is there where the app kept none, which is as well.
        drop(std::fs::remove_file(self.data_dir().join("device.json")));
        for secret in ["session", "device_tokens"] {
            let target = format!("/delete:{secret}.{}", self.identifier);
            let mut removes = Command::new("cmdkey");
            removes.arg(target);
            let _none_there = status_within(removes, PROGRAM_BOUND);
        }
    }

    /// Writes `bytes` as the device store of the app, `device.json` in the directory of its data,
    /// before it starts (SHELL-033).
    ///
    /// # Panics
    ///
    /// Panics where the file can't be written.
    #[cfg(any(target_os = "linux", windows))]
    pub fn keep_device_store(&self, bytes: &[u8]) {
        let dir = self.data_dir();
        std::fs::create_dir_all(&dir).expect("the directory of the app's data is made");
        std::fs::write(dir.join("device.json"), bytes).expect("the device store is written");
    }

    /// This app with a device store that keeps `theme`, `light` or `dark`, and nothing else.
    ///
    /// # Panics
    ///
    /// Panics as [`App::keep_device_store`] does.
    #[cfg(any(target_os = "linux", windows))]
    #[must_use]
    pub fn keeping_theme(self, theme: &str) -> Self {
        self.keep_device_store(json!({ "theme": theme }).to_string().as_bytes());
        self
    }

    /// The directory that the app takes for the person's own.
    #[must_use]
    pub fn home(&self) -> &Path {
        &self.home
    }

    /// The path of the app's program.
    #[must_use]
    pub fn program(&self) -> &Path {
        &self.program
    }

    /// Where this app keeps its log file.
    #[must_use]
    pub fn log_file(&self) -> PathBuf {
        log_file(&self.identifier, &self.home)
    }

    /// The lines of the log file, each as the JSON that it is, or none where no file is there.
    ///
    /// # Panics
    ///
    /// Panics where the file is there and can't be read, and where a line is no JSON.
    #[must_use]
    pub fn log_lines(&self) -> Vec<Value> {
        test_support::log_lines(&self.log_file())
    }

    /// Waits until the log file holds `count` lines of `event`, and gives them.
    ///
    /// # Panics
    ///
    /// Panics where the lines don't come within the bound.
    #[must_use]
    pub fn wait_for_lines(&self, event: &str, count: usize) -> Vec<Value> {
        test_support::wait_for_lines(&self.log_file(), event, count, BOUND)
    }

    /// Starts the app as a person does, with no driver, on a display.
    ///
    /// # Panics
    ///
    /// Panics where the program doesn't start.
    #[must_use]
    pub fn start(&self) -> Running {
        self.start_with_output(Stdio::inherit())
    }

    /// Starts the app as [`App::start`] does, with a new file at `path` as its standard output.
    ///
    /// # Panics
    ///
    /// Panics where the file can't be made, and where the program doesn't start.
    #[must_use]
    pub fn start_with_output_in(&self, path: &Path) -> Running {
        let file = File::create(path).expect("the file of the standard output is made");
        self.start_with_output(file.into())
    }

    /// Starts the app with `output` as its standard output.
    fn start_with_output(&self, output: Stdio) -> Running {
        let display = Display::open();
        let mut command = Command::new(&self.program);
        command
            .envs(self.env.iter().cloned())
            .envs(display.env.iter().cloned())
            .stdout(output);
        let process = start_apart(&mut command).expect("the app starts");
        Running { process, display }
    }
}

#[cfg(windows)]
impl Drop for App {
    /// Leaves none of what the app kept to the test after this one, nor on the machine.
    fn drop(&mut self) {
        self.forget();
    }
}

/// A started app, which ends when this is dropped.
pub struct Running {
    process: Child,
    #[cfg_attr(
        not(target_os = "linux"),
        expect(dead_code, reason = "only Linux's display is the test's own to read")
    )]
    display: Display,
}

impl Running {
    /// The system's number for the app's process.
    #[must_use]
    pub fn id(&self) -> u32 {
        self.process.id()
    }

    /// The red, the green and the blue of the point of the app's display that is `x` from its left
    /// and `y` from its top, as it shows now.
    ///
    /// # Panics
    ///
    /// Panics where the display's server doesn't say what it shows.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn color_at(&self, x: u32, y: u32) -> [u8; 3] {
        self.display.color_at(x, y)
    }
}

impl Drop for Running {
    fn drop(&mut self) {
        end_with_what_it_started(&mut self.process);
    }
}

/// Starts `command` so that [`end_with_what_it_started`] finds what it starts in turn: on macOS
/// and Linux, as the first process of a group of its own.
///
/// # Errors
///
/// Fails where the program doesn't start.
pub(crate) fn start_apart(command: &mut Command) -> std::io::Result<Child> {
    #[cfg(unix)]
    std::os::unix::process::CommandExt::process_group(command, 0);
    command.spawn()
}

/// Ends `process`, which [`start_apart`] started, and each process that it started in turn and
/// that is still its own: on macOS and Linux its group, on Windows its tree.
pub(crate) fn end_with_what_it_started(process: &mut Child) {
    let mut ends = Command::new(if cfg!(windows) { "taskkill" } else { "kill" });
    if cfg!(windows) {
        ends.args(["/T", "/F", "/PID", &process.id().to_string()]);
    } else {
        ends.args(["-KILL", "--", &format!("-{}", process.id())]);
    }
    // A process that has ended already needs no end, so what the system's tool answers is left.
    let _ended_already = status_within(ends, PROGRAM_BOUND);
    drop(process.kill());
    drop(process.wait());
}

/// Waits until `look` gives something, and gives it.
///
/// # Panics
///
/// Panics where `look` gives nothing within the bound.
pub fn wait_for<T>(what: &str, look: impl FnMut() -> Option<T>) -> T {
    test_support::wait_for(what, BOUND, look)
}

/// Looks until `look` gives something, and gives it, or nothing once the bound has passed.
pub(crate) fn try_for<T>(look: impl FnMut() -> Option<T>) -> Option<T> {
    test_support::try_for(BOUND, look)
}
