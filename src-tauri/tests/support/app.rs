//! The app as a shell test starts it: the shell's own code, built on Tauri's runtime that opens
//! no window, with the test in the window's place.

use std::path::PathBuf;
use std::sync::Arc;
use std::sync::mpsc::{self, Receiver};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use serde_json::{Value, json};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder};
use tauri::webview::InvokeRequest;
use tauri::{App, Listener, Manager, WebviewWindow};
use test_support::{Offer, SigningKey, StandInApi, UpdatePlace};

use super::TestDevice;
use super::apart::Apart;
use super::requests::ANSWER_WAIT;
use super::session::{REFRESH_WAIT, STREAM_FIRST_FRAME_WAIT};

/// The address that the window's own page has on this system, which is where Tauri takes a
/// command from as the window's.
pub(super) const WINDOW_ADDRESS: &str = if cfg!(windows) {
    "http://tauri.localhost"
} else {
    "tauri://localhost"
};

/// How long a test waits for what it expects before it fails (TEST-05).
pub(super) const BOUND: Duration = Duration::from_secs(20);

/// What a test sets before the app starts.
pub struct Start {
    /// Whether an installer put the app on the device.
    pub installed: bool,
    /// Whether the device can't tell whether an installer put the app there, which then counts
    /// for more than `installed`.
    pub installed_unknown: bool,
    /// What the place that serves updates answers from the start, given the key that the app
    /// checks an update against.
    pub offer: Box<dyn FnOnce(&SigningKey) -> Offer>,
    /// What the log file holds before the app starts, where it is there at all.
    pub log: Option<Vec<u8>>,
    /// Whether a file stands where the directory of the log would be, so that the shell can't
    /// open the log file.
    pub log_place_taken: bool,
    /// Whether a directory stands where the shell puts the kept lines when the oldest go, so that
    /// they can't go.
    pub cut_place_taken: bool,
    /// Whether the settings name the place that serves updates, without which Tauri's updater
    /// can't be made.
    pub updates_named: bool,
    /// Whether the API's address in the settings is the stand-in API's, or an address on which
    /// nothing listens.
    pub api_reachable: bool,
    /// The API's address that the settings name in place of both, where a test gives one.
    pub api_address: Option<&'static str>,
}

impl Default for Start {
    fn default() -> Self {
        Self {
            installed: true,
            installed_unknown: false,
            offer: Box::new(|_| Offer::Status(204)),
            log: None,
            log_place_taken: false,
            cut_place_taken: false,
            updates_named: true,
            api_reachable: true,
            api_address: None,
        }
    }
}

/// The start with the fewest lines: an app that no installer installed asks for no update, so
/// its log holds the line of its start and the line that says so.
pub fn quiet() -> Start {
    Start {
        installed: false,
        ..Start::default()
    }
}

/// Waits until `started`, a quiet app, has written the two lines of its start.
pub fn wait_for_start(started: &Started) {
    started.wait_for_line("update.off");
}

/// An app that has started, quietly: [`started_with`] of [`quiet`].
pub fn started() -> Started {
    started_with(quiet())
}

/// An app that has started from `start_with`, a start of an app that no installer installed, as
/// [`quiet`] is, once it has written the two lines of its start.
fn started_with(start_with: Start) -> Started {
    let started = start(start_with);
    wait_for_start(&started);
    started
}

/// An app that has started, quietly, whose API's address nothing answers at.
pub fn started_with_no_api() -> Started {
    started_with(Start {
        api_reachable: false,
        ..quiet()
    })
}

/// A started app, with what stands in around it.
pub struct Started {
    pub app: App<MockRuntime>,
    pub device: Arc<TestDevice>,
    pub updates: UpdatePlace,
    pub key: SigningKey,
    pub api: StandInApi,
    log_dir: PathBuf,
    pub(super) _own: tempfile::TempDir,
    pub(super) _apart: Apart,
}

/// Starts the app as the system would, on a stand-in for the device, with a place that serves
/// updates of the test's own, once no test that panics on purpose runs its app, or waits to
/// ([`Apart::beside`]).
pub fn start(start: Start) -> Started {
    start_apart(start, Apart::beside())
}

/// Starts the app for a test that panics on purpose, once no other test's app runs
/// ([`Apart::alone`]).
pub fn start_alone(start: Start) -> Started {
    start_apart(start, Apart::alone())
}

/// What a start makes before the app is built: the test's own directory, the place of the log in
/// it, the stand-in for the device, the place that serves updates with the key that signs what
/// it serves, and what the build holds, whose updater asks that place.
struct Prepared {
    own: tempfile::TempDir,
    log_dir: PathBuf,
    device: Arc<TestDevice>,
    updates: UpdatePlace,
    key: SigningKey,
    api: StandInApi,
    context: tauri::Context<MockRuntime>,
}

fn start_apart(start: Start, apart: Apart) -> Started {
    let prepared = prepare(start);
    let mut app = client::build(mock_builder(), prepared.context, prepared.device.clone())
        .expect("the app is built");
    #[expect(
        deprecated,
        reason = "the one call that starts the app as the system would, without its event loop"
    )]
    app.run_iteration(|_, _| {});
    Started {
        app,
        device: prepared.device,
        updates: prepared.updates,
        key: prepared.key,
        api: prepared.api,
        log_dir: prepared.log_dir,
        _own: prepared.own,
        _apart: apart,
    }
}

#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn prepare(start: Start) -> Prepared {
    let own = tempfile::tempdir().expect("the system gives a temporary directory");
    // The directory of the log is not there yet, nor the one that holds it, as at an app's
    // first start, but where a test gives the file that the log holds, a file in the place of
    // the log's directory, or a directory in the place of the kept lines.
    let log_dir = own.path().join("app").join("logs");
    if let Some(log) = start.log {
        std::fs::create_dir_all(&log_dir).expect("the directory of the log is made");
        std::fs::write(log_dir.join(client::LOG_FILE), log).expect("the log file is written");
    }
    if start.cut_place_taken {
        let log_file = log_dir.join(client::LOG_FILE);
        std::fs::create_dir_all(log_file.with_extension("log.new"))
            .expect("a directory takes the place of the kept lines");
    }
    if start.log_place_taken {
        std::fs::create_dir(own.path().join("app")).expect("the directory above the log's is made");
        std::fs::write(&log_dir, b"").expect("a file takes the place of the log's directory");
    }
    let device = TestDevice::new(
        log_dir.clone(),
        (!start.installed_unknown).then_some(start.installed),
    );
    let updates = UpdatePlace::start();
    let key = SigningKey::generate();
    updates.offer((start.offer)(&key));
    let mut context = client::context::<MockRuntime>();
    // What a test changes of the build's settings of the updater, which it keeps the rest of:
    // where updates are asked for, the key that they are checked against, and the plain HTTP that
    // a place on a loopback address answers with (TEST-03).
    let updater = context
        .config_mut()
        .plugins
        .0
        .get_mut("updater")
        .and_then(Value::as_object_mut)
        .expect("the build's settings hold the updater's");
    updater.insert(
        "endpoints".into(),
        json!(if start.updates_named {
            vec![updates.endpoint()]
        } else {
            Vec::new()
        }),
    );
    updater.insert("pubkey".into(), json!(key.public()));
    updater.insert("dangerousInsecureTransportProtocol".into(), json!(true));
    // The API's address is the stand-in API's, or one on which nothing listens: a port that the
    // system gave a listener, which is gone.
    let api = StandInApi::start();
    let address = if let Some(address) = start.api_address {
        address.to_owned()
    } else if start.api_reachable {
        api.address()
    } else {
        let gone = std::net::TcpListener::bind((std::net::Ipv4Addr::LOCALHOST, 0))
            .expect("a loopback port is free");
        format!(
            "http://{}",
            gone.local_addr().expect("a bound listener has an address")
        )
    };
    context
        .config_mut()
        .plugins
        .0
        .insert("shell".into(), json!({ "api": address }));
    Prepared {
        own,
        log_dir,
        device,
        updates,
        key,
        api,
        context,
    }
}

/// What lasts as long as a build of [`build_with_updater`]: its directory, and its share of the
/// apps that run ([`Apart`]).
pub struct Kept {
    _own: tempfile::TempDir,
    _apart: Apart,
}

/// Builds the app as [`start`] does, for an app that no installer installed, with `updater` in
/// the place of the updater's settings, and gives whether the build failed, the path of its log
/// file, and what keeps both.
pub fn build_with_updater(updater: Value) -> (bool, PathBuf, Kept) {
    let apart = Apart::beside();
    let mut prepared = prepare(quiet());
    prepared
        .context
        .config_mut()
        .plugins
        .0
        .insert("updater".into(), updater);
    let failed = client::build(mock_builder(), prepared.context, prepared.device).is_err();
    let kept = Kept {
        _own: prepared.own,
        _apart: apart,
    };
    (failed, prepared.log_dir.join(client::LOG_FILE), kept)
}

impl Started {
    /// The app's window, as far as the shell knows of it.
    pub fn window(&self) -> WebviewWindow<MockRuntime> {
        self.app
            .get_webview_window("main")
            .expect("the app has its window")
    }

    /// The version of the app.
    pub fn version(&self) -> String {
        self.app.package_info().version.to_string()
    }

    /// A release of a version newer than the app's, whose package is `package`, signed for
    /// that version with the key that the app checks an update against.
    pub fn newer(&self, package: &[u8]) -> Offer {
        newer(&self.key, package)
    }

    /// Sends the shell a command of the `shell` area, as the window's code would, and gives its
    /// answer, or its failure.
    pub fn command(&self, name: &str, input: Value) -> Result<Value, Value> {
        command_in(&self.window(), &format!("plugin:shell|{name}"), input)
    }

    /// Sends the shell the command `name` of the area `area`, as the window's code would, and
    /// gives its answer, or its failure.
    pub fn command_of(&self, area: &str, name: &str, input: Value) -> Result<Value, Value> {
        command_in(&self.window(), &format!("plugin:{area}|{name}"), input)
    }

    /// Sends the shell `request`, a request of an operation, as the window's code would, and gives
    /// the answer, or the failure.
    pub fn send(&self, request: Value) -> Result<Value, Value> {
        send_in(&self.window(), request)
    }

    /// Sends the shell `request` from a thread of its own, as [`Started::send`] does, ends each of
    /// the `waits` waits that the shell begins between its tries, and gives the answer, or the
    /// failure, with the length of each wait. A wait of [`REFRESH_WAIT`] or of
    /// [`STREAM_FIRST_FRAME_WAIT`] is none of them, but `startup`'s, which a session's time left, or
    /// its stream, begins. The open of the stream waits [`ANSWER_WAIT`] for its head, as the
    /// request does, so a test that keeps a session sends the request once the shell is in the
    /// wait of [`STREAM_FIRST_FRAME_WAIT`], which begins once the head has come.
    ///
    /// # Panics
    ///
    /// Panics where the shell is in a wait of [`ANSWER_WAIT`] before the request is sent, such as
    /// that of an open of the stream, where the shell doesn't begin each of the waits within the
    /// bound, or where the request doesn't end within the bound after them.
    pub fn send_through_waits(
        &self,
        request: Value,
        waits: usize,
    ) -> (Result<Value, Value>, Vec<Duration>) {
        assert_eq!(
            self.device.waits_of(ANSWER_WAIT),
            0,
            "the shell is in no wait of 30 seconds before the request is sent"
        );
        let window = self.window();
        let sent = thread::spawn(move || send_in(&window, request));
        let mut lengths = Vec::new();
        for _ in 0..waits {
            // The request's 30 seconds are one wait, and a wait between tries the second.
            let startups = [REFRESH_WAIT, STREAM_FIRST_FRAME_WAIT];
            let length = self.device.wait_until_shell_is_in_waits_but(2, &startups);
            lengths.push(length);
            self.device.pass_the_last_wait_but(&startups);
        }
        (joined("the request ends", sent), lengths)
    }

    /// Takes the messages of `name` that the shell sends from here on.
    pub fn messages(&self, name: &str) -> Receiver<Value> {
        let (sender, receiver) = mpsc::channel();
        self.app.listen_any(name, move |message| {
            let payload = serde_json::from_str(message.payload()).expect("a message is JSON");
            // A test that has ended takes no message.
            drop(sender.send(payload));
        });
        receiver
    }

    /// Waits until the shell answers that an update is ready, and gives the answer.
    pub fn wait_until_ready(&self) -> Value {
        wait_for("an update is ready", || {
            let status = self
                .command("update_status", json!({}))
                .expect("the status is answered");
            (!status.is_null()).then_some(status)
        })
    }

    /// The path of the log file.
    pub fn log_file(&self) -> PathBuf {
        self.log_dir.join(client::LOG_FILE)
    }

    /// The bytes of the log file.
    #[expect(
        clippy::disallowed_methods,
        reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
    )]
    pub fn log_bytes(&self) -> Vec<u8> {
        std::fs::read(self.log_file()).expect("the log file is read")
    }

    /// The text of the log file.
    pub fn log_text(&self) -> String {
        String::from_utf8(self.log_bytes()).expect("the log file is text")
    }

    /// The lines of the log file, each as the JSON that it is, or none where no file is there.
    ///
    /// # Panics
    ///
    /// Panics where the file is there and can't be read, and where a line is no JSON.
    pub fn log_lines(&self) -> Vec<Value> {
        test_support::log_lines(&self.log_file())
    }

    /// Waits until the log file holds `count` lines of `event`, and gives them.
    pub fn wait_for_lines(&self, event: &str, count: usize) -> Vec<Value> {
        test_support::wait_for_lines(&self.log_file(), event, count, BOUND)
    }

    /// Waits until the log file holds a line of `event`, and gives the first.
    pub fn wait_for_line(&self, event: &str) -> Value {
        self.wait_for_lines(event, 1).remove(0)
    }
}

/// Sends the shell the command `name`, such as `plugin:shell|send`, from `window`, as the window's
/// code would, and gives its answer, or its failure: a test that waits for the answer on a thread
/// of its own sends it so, since the app itself stays on the test's thread.
///
/// # Panics
///
/// Panics where the shell doesn't answer within the bound, and where its answer is no JSON.
pub fn command_in(
    window: &WebviewWindow<MockRuntime>,
    name: &str,
    input: Value,
) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: name.to_owned(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: WINDOW_ADDRESS.parse().expect("an address"),
        body: InvokeBody::Json(input),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    // Tauri gives the answer once the shell has given it, so a thread of its own waits for it.
    let window = window.clone();
    let answered = thread::spawn(move || get_ipc_response(&window, request));
    joined(&format!("the shell answers `{name}`"), answered)
        .map(|answer| answer.deserialize::<Value>().expect("an answer is JSON"))
}

/// Sends the shell `request`, a request of an operation, from `window`, as [`command_in`] does.
pub fn send_in(window: &WebviewWindow<MockRuntime>, request: Value) -> Result<Value, Value> {
    command_in(window, "plugin:shell|send", json!({ "request": request }))
}

/// The version that the tests' releases have, which is newer than any that the app has.
pub const NEWER_VERSION: &str = "999.0.0";

/// A release of [`NEWER_VERSION`] whose package is `package`, signed for that version with `key`.
pub fn newer(key: &SigningKey, package: &[u8]) -> Offer {
    release(key, NEWER_VERSION, package)
}

/// A release of `version` whose package is `package`, signed for that version with `key`.
pub fn release(key: &SigningKey, version: &str, package: &[u8]) -> Offer {
    Offer::Release {
        version: version.into(),
        package: package.to_vec(),
        signature: key.sign(package, version),
    }
}

/// Sends the shell of `started` a line of the window's logger whose event is `event`.
pub fn send_line(started: &Started, event: &str) {
    let line = json!({ "line": { "level": "info", "event": event, "values": {} } });
    assert_eq!(started.command("log", line), Ok(Value::Null));
}

/// Waits until `messages`, the messages of `name` that [`Started::messages`] takes, holds one that
/// the shell sent, and gives the first that it holds.
pub fn next_message(messages: &Receiver<Value>, name: &str) -> Value {
    wait_for(&format!("the window gets the message {name}"), || {
        messages.try_recv().ok()
    })
}

/// Waits until `look` gives something, and gives it.
///
/// # Panics
///
/// Panics where `look` gives nothing within the bound.
pub fn wait_for<T>(what: &str, look: impl FnMut() -> Option<T>) -> T {
    test_support::wait_for(what, BOUND, look)
}

/// Waits until `thread` has ended, and gives what it gave.
///
/// # Panics
///
/// Panics, naming `what`, where the thread doesn't end within the bound, and where it panicked.
pub fn joined<T>(what: &str, thread: JoinHandle<T>) -> T {
    wait_for(what, || thread.is_finished().then_some(()));
    thread
        .join()
        .unwrap_or_else(|_| panic!("{what}: its thread panicked"))
}
