//! The device store: the one file in which the shell keeps the installation's ID, which the sender
//! adds to a sign-in and a registration (SHELL-033), and what the person chose on this device, the
//! workspace that was open last among it,
//! which the window reads through the command `chosen` (SHELL-073) and changes through the command
//! `choose` (SHELL-074), with the zoom of the window, which the command `zoom` steps (SHELL-078),
//! and which the main thread sets as the window asks for what the person chose (SHELL-079).

use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use tauri::{AppHandle, Manager, Runtime, Webview, WebviewWindow};
use tokio::sync::OnceCell;

use super::device::{Device, random_uuid};
use super::failure::FailureKind;
use super::lock::Held as _;
use super::log::Log;
use super::theme;
use super::zoom::{Showing, Zoom, ZoomStep};
use crate::contract::{Fields, Json};

/// The device store's file, in the directory of the app's data.
const DEVICE_STORE: &str = "device.json";

/// How the device store fails.
#[derive(Debug)]
enum StoreFailure {
    /// The system names no directory of the app's data.
    NoDirectory,
    /// The store holds what is no object of the form that [`read`] says.
    Unreadable,
}

/// The theme that the person chose on this device: the system's light or dark, or one of the two.
/// The command `choose` takes it as the text `system`, `light` or `dark`, and nothing else, such as
/// an object that names one of them (SHELL-074).
#[derive(Clone, Copy, Default, Serialize, Deserialize)]
#[serde(rename_all = "snake_case", try_from = "String")]
pub enum Theme {
    /// The system's light or dark, which the store keeps as no `theme`.
    #[default]
    System,
    /// The light theme.
    Light,
    /// The dark theme.
    Dark,
}

impl TryFrom<String> for Theme {
    type Error = &'static str;

    fn try_from(text: String) -> Result<Self, Self::Error> {
        match text.as_str() {
            "system" => Ok(Self::System),
            "light" => Ok(Self::Light),
            "dark" => Ok(Self::Dark),
            _ => Err("a theme is `system`, `light` or `dark`"),
        }
    }
}

/// The ID of the workspace that was open last on this device: a UUID as text of hexadecimal digits
/// in groups of 8, 4, 4, 4 and 12 between hyphens, the form in which the API gives a workspace's
/// ID, which the store keeps as it was given. The command `choose` takes it as such a text, and
/// nothing else, such as a UUID in braces (SHELL-074).
#[derive(Clone, Serialize, Deserialize)]
#[serde(try_from = "String")]
pub struct KeptWorkspace(String);

impl TryFrom<String> for KeptWorkspace {
    type Error = &'static str;

    fn try_from(text: String) -> Result<Self, Self::Error> {
        if is_uuid_text(&text) {
            Ok(Self(text))
        } else {
            Err("a workspace's ID is a UUID as text of 36 characters")
        }
    }
}

/// Whether `text` is a UUID as text of 36 characters: hexadecimal digits, of either case, in groups
/// of 8, 4, 4, 4 and 12, with a hyphen between each two.
fn is_uuid_text(text: &str) -> bool {
    text.len() == 36
        && text.char_indices().all(|(at, letter)| match at {
            8 | 13 | 18 | 23 => letter == '-',
            _ => letter.is_ascii_hexdigit(),
        })
}

/// What the person chose on this device, as the command `chosen` answers it: a `workspace_id` only
/// where the store keeps one.
#[derive(Clone, Default, Serialize)]
pub struct Chosen {
    /// The theme.
    pub theme: Theme,
    /// Whether the sidebar is folded to its rail.
    pub sidebar_folded: bool,
    /// The workspace that was open last, where one was.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub workspace_id: Option<KeptWorkspace>,
}

/// One choice that the person made on this device, as the command `choose` takes it (SEC-09): an
/// object of one field, `theme`, of `system`, `light` or `dark`, `sidebar_folded`, of `true` or
/// `false`, or `workspace_id`, of a [`KeptWorkspace`].
#[derive(Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Choice {
    /// The theme.
    Theme(Theme),
    /// Whether the sidebar is folded to its rail.
    SidebarFolded(bool),
    /// The workspace that is open.
    WorkspaceId(KeptWorkspace),
}

/// What the device store keeps.
#[derive(Clone, Default)]
struct Kept {
    /// The installation's ID, where the store holds one or the shell made one.
    installation_id: Option<String>,
    /// What the person chose.
    chosen: Chosen,
    /// The zoom of the window.
    zoom: Zoom,
}

/// The device store, read once, as the shell starts, before it opens the window.
pub struct DeviceStore {
    /// The directory of the store, where the system names one.
    dir: Option<PathBuf>,
    /// What the store keeps, as the shell holds it. Each change replaces a value of it whole under
    /// the lock, so what a thread that panicked left there is whole (CODE-14).
    kept: OnceCell<Mutex<Kept>>,
    /// Held while the store is written, so that one write ends before the next begins, and the
    /// last one writes what the shell holds then. It holds no value, so a panic leaves nothing
    /// half made in it (CODE-14).
    writing: Mutex<()>,
}

impl DeviceStore {
    /// The device store in `dir`.
    pub fn new(dir: Option<PathBuf>) -> Self {
        Self {
            dir,
            kept: OnceCell::new(),
            writing: Mutex::new(()),
        }
    }

    /// The installation's ID: the one that the store holds, or else a new one, a UUID of `device`'s
    /// random numbers, which the store keeps from then on (SHELL-033). Each failure of the store is a
    /// line of `log`.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the store holds none and `device` gives no random
    /// numbers for one.
    pub async fn installation_id(
        self: &Arc<Self>,
        device: &dyn Device,
        log: &Arc<Log>,
    ) -> Result<String, FailureKind> {
        let (id, new) = {
            let mut kept = self.kept(log).await.lock().held();
            match &kept.installation_id {
                Some(id) => (id.clone(), false),
                None => {
                    let id = random_uuid(device)?;
                    kept.installation_id = Some(id.clone());
                    (id, true)
                }
            }
        };
        if new {
            self.write(log).await;
        }
        Ok(id)
    }

    /// What the person chose on this device, as the store keeps it (SHELL-073), and what `show`
    /// gives of the zoom that the store keeps (SHELL-079). `show` takes the zoom under the store's
    /// lock, so that it gets each zoom in the order in which the shell held them.
    pub async fn chosen<Shown>(
        &self,
        log: &Arc<Log>,
        show: impl FnOnce(Zoom) -> Shown,
    ) -> (Chosen, Shown) {
        let kept = self.kept(log).await.lock().held();
        (kept.chosen.clone(), show(kept.zoom))
    }

    /// The theme that the person chose on this device, as the shell holds it, which is the
    /// system's until the store was read.
    pub fn theme(&self) -> Theme {
        self.kept
            .get()
            .map(|kept| kept.lock().held().chosen.theme)
            .unwrap_or_default()
    }

    /// Reads the store, where nothing has yet: as the shell starts, before it opens the window in
    /// the theme that the store keeps ([`Self::theme`]). Each failure of the store is a line of
    /// `log`.
    pub async fn read(&self, log: &Arc<Log>) {
        self.kept(log).await;
    }

    /// Keeps `choice` in place of what the person chose before of its kind, and writes the store
    /// with it (SHELL-074). Each failure of the store is a line of `log`.
    pub async fn choose(self: &Arc<Self>, log: &Arc<Log>, choice: Choice) {
        {
            let mut kept = self.kept(log).await.lock().held();
            match choice {
                Choice::Theme(theme) => kept.chosen.theme = theme,
                Choice::SidebarFolded(folded) => kept.chosen.sidebar_folded = folded,
                Choice::WorkspaceId(workspace) => kept.chosen.workspace_id = Some(workspace),
            }
        }
        self.write(log).await;
    }

    /// Takes the zoom of the window by `step`, writes the store with it, and gives it, with what
    /// `show` gives of it (SHELL-078). `show` takes the zoom under the store's lock, so that it gets
    /// each zoom in the order in which the shell held them. Each failure of the store is a line of
    /// `log`.
    pub async fn step_zoom<Shown>(
        self: &Arc<Self>,
        log: &Arc<Log>,
        step: ZoomStep,
        show: impl FnOnce(Zoom) -> Shown,
    ) -> (Zoom, Shown) {
        let stepped = {
            let mut kept = self.kept(log).await.lock().held();
            kept.zoom = kept.zoom.stepped(step);
            (kept.zoom, show(kept.zoom))
        };
        self.write(log).await;
        stepped
    }

    /// What the store keeps, which it reads the first time that it is asked.
    async fn kept(&self, log: &Arc<Log>) -> &Mutex<Kept> {
        self.kept
            .get_or_init(|| async {
                let dir = self.dir.clone();
                let log_of_read = Arc::clone(log);
                let kept = tauri::async_runtime::spawn_blocking(move || {
                    dir.as_deref().map_or_else(Kept::default, |dir| {
                        read(dir).unwrap_or_else(|kind| {
                            failed(&log_of_read, "read", &kind);
                            Kept::default()
                        })
                    })
                })
                .await
                .unwrap_or_else(|error| {
                    failed(log, "read", &FailureKind::of(&error));
                    Kept::default()
                });
                Mutex::new(kept)
            })
            .await
    }

    /// Writes what the shell holds of the store into its file, where the system names its
    /// directory, and otherwise gives the log the line of the failure.
    async fn write(self: &Arc<Self>, log: &Arc<Log>) {
        let store = Arc::clone(self);
        let log_of_write = Arc::clone(log);
        let written = tauri::async_runtime::spawn_blocking(move || {
            let _writing = store.writing.lock().held();
            let Some(dir) = store.dir.as_deref() else {
                failed(
                    &log_of_write,
                    "write",
                    &FailureKind::of(&StoreFailure::NoDirectory),
                );
                return;
            };
            let kept = store
                .kept
                .get()
                .map(|kept| kept.lock().held().clone())
                .unwrap_or_default();
            if let Err(error) = write(dir, &kept) {
                failed(&log_of_write, "write", &FailureKind::of(&error.kind()));
            }
        })
        .await;
        if let Err(error) = written {
            failed(log, "write", &FailureKind::of(&error));
        }
    }
}

/// What the person chose on this device, which the device store keeps (SHELL-073), once the main
/// thread has set the zoom of the window that asks to the one that the store keeps (SHELL-079).
/// Where the main thread takes no ask, or the window's webview takes no zoom, the log gets the line
/// `zoom.unshown`, at `warn`, and the command answers all the same.
#[tauri::command]
pub async fn chosen<R: Runtime>(app: AppHandle<R>, webview: Webview<R>) -> Chosen {
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    let (chosen, showing) = app
        .state::<Arc<DeviceStore>>()
        .chosen(&log, |zoom| Showing::of(&webview, zoom))
        .await;
    if let Err(kind) = showing.shown().await {
        log.warn("zoom.unshown", &[("kind", kind.name())]);
    }
    chosen
}

/// Keeps `choice`, which the person made on this device, in the device store (SHELL-074), and
/// gives the window that asks the theme, where the choice is one (SHELL-108).
#[tauri::command]
pub async fn choose<R: Runtime>(app: AppHandle<R>, window: WebviewWindow<R>, choice: Choice) {
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    let store = Arc::clone(app.state::<Arc<DeviceStore>>().inner());
    let of_the_theme = matches!(choice, Choice::Theme(_));
    store.choose(&log, choice).await;
    if of_the_theme {
        theme::show_held(&window);
    }
}

/// Gives `log` the line of a failure of the store: what failed, `read` or `write`, and its kind.
fn failed(log: &Log, what: &str, kind: &FailureKind) {
    log.warn(
        "device_store.failed",
        &[("what", what), ("kind", kind.name())],
    );
}

/// What the device store in `dir` keeps, which is nothing where there is no store.
///
/// # Errors
///
/// Fails, with the kind of the failure, where the file can't be read, or holds what is no object
/// whose fields are among these five, each of its form, which is of the kind `Unreadable`, as
/// bytes that are no UTF-8 are:
///
/// - `installation_id`: 1 to 64 letters and digits of ASCII, `_` and `-`, the form of the copy's
///   `DeviceId`;
/// - `theme`: `light` or `dark`, where the person chose one of the two;
/// - `sidebar_folded`: `true` or `false`;
/// - `workspace_id`: a [`KeptWorkspace`];
/// - `zoom`: one of the window's zooms but 100%, in percent, as a whole number, such as `125`.
#[expect(
    clippy::disallowed_methods,
    reason = "the device store is read where the async runtime puts blocking work (CODE-07)"
)]
fn read(dir: &Path) -> Result<Kept, FailureKind> {
    let bytes = match fs::read(dir.join(DEVICE_STORE)) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Kept::default()),
        Err(error) => return Err(FailureKind::of(&error.kind())),
    };
    let unreadable = || FailureKind::of(&StoreFailure::Unreadable);
    let Fields(fields) =
        serde_json::from_slice::<Fields<Json>>(&bytes).map_err(|_| unreadable())?;
    let mut kept = Kept::default();
    for (name, Json(value)) in fields {
        match (name.as_str(), value) {
            ("installation_id", Value::String(id))
                if (1..=64).contains(&id.len())
                    && id.chars().all(|letter| {
                        letter.is_ascii_alphanumeric() || letter == '_' || letter == '-'
                    }) =>
            {
                kept.installation_id = Some(id);
            }
            ("theme", Value::String(theme)) if theme == "light" => {
                kept.chosen.theme = Theme::Light;
            }
            ("theme", Value::String(theme)) if theme == "dark" => {
                kept.chosen.theme = Theme::Dark;
            }
            ("sidebar_folded", Value::Bool(folded)) => kept.chosen.sidebar_folded = folded,
            ("workspace_id", Value::String(id)) if is_uuid_text(&id) => {
                kept.chosen.workspace_id = Some(KeptWorkspace(id));
            }
            ("zoom", Value::Number(percent)) => {
                kept.zoom = percent
                    .as_u64()
                    .and_then(Zoom::of)
                    .filter(|zoom| *zoom != Zoom::default())
                    .ok_or_else(unreadable)?;
            }
            _ => return Err(unreadable()),
        }
    }
    Ok(kept)
}

/// Writes `kept` as the device store in `dir`, with each field that [`read`] reads where it holds
/// other than what no store holds: no `theme` for the system's, no `sidebar_folded` for a
/// sidebar that is not folded, and no `zoom` for 100%. It writes into a file beside the store, which then takes its place,
/// so that the store is whole at any time. On macOS and Linux each directory that it makes on the
/// way to `dir`, and the file, are the person's account's alone, as the log's are (SHELL-035), and
/// a directory that is there already keeps its own mode.
#[expect(
    clippy::disallowed_methods,
    reason = "the device store is written where the async runtime puts blocking work (CODE-07)"
)]
fn write(dir: &Path, kept: &Kept) -> io::Result<()> {
    let mut store = Map::new();
    if let Some(id) = &kept.installation_id {
        store.insert("installation_id".to_owned(), Value::String(id.clone()));
    }
    match kept.chosen.theme {
        Theme::System => {}
        Theme::Light => {
            store.insert("theme".to_owned(), Value::String("light".to_owned()));
        }
        Theme::Dark => {
            store.insert("theme".to_owned(), Value::String("dark".to_owned()));
        }
    }
    if kept.chosen.sidebar_folded {
        store.insert("sidebar_folded".to_owned(), Value::Bool(true));
    }
    if let Some(KeptWorkspace(id)) = &kept.chosen.workspace_id {
        store.insert("workspace_id".to_owned(), Value::String(id.clone()));
    }
    if kept.zoom != Zoom::default() {
        store.insert("zoom".to_owned(), Value::from(kept.zoom.percent()));
    }
    let mut builder = fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.create(dir)?;
    let new = dir.join(format!("{DEVICE_STORE}.new"));
    match fs::remove_file(&new) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => return Err(error),
        _ => {}
    }
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    let mut file = options.open(&new)?;
    file.write_all(Value::Object(store).to_string().as_bytes())?;
    file.sync_all()?;
    fs::rename(&new, dir.join(DEVICE_STORE))
}
