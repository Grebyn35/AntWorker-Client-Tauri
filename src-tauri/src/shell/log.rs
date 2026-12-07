//! The shell's one logger (CODE-15): each line goes to the standard output and to the log file,
//! which never grows past [`LOG_FILE_BYTES`] (ADR-0019).
//!
//! A line is one JSON object. Its values are the names of events and of kinds of failure,
//! versions, and places in the code, and never a text that an error carried, since such a text
//! may hold a path or a name (SEC-11).

use std::collections::{BTreeMap, VecDeque};
use std::fmt::Debug;
use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::panic;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Condvar, Mutex, MutexGuard, PoisonError};
use std::thread::{self, ThreadId};

use serde::Deserialize;
use tauri::{AppHandle, Manager, Runtime, State};
use time::OffsetDateTime;

use super::Device;

/// The name of the log file, in the directory of the app's logs.
pub const LOG_FILE: &str = "app.log";

/// The size that the log file never grows past, in bytes.
pub const LOG_FILE_BYTES: u64 = 1024 * 1024;

/// How many characters a value of a line holds at most. A longer one is cut.
const VALUE_CHARS: usize = 256;

/// How much a line says to worry.
#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Level {
    Info,
    Warn,
    Error,
}

impl Level {
    fn name(self) -> &'static str {
        match self {
            Self::Info => "info",
            Self::Warn => "warn",
            Self::Error => "error",
        }
    }
}

/// The shell's logger. Its lines are written by a thread of its own, in the order in which
/// they were given, so that no caller waits for a file.
pub struct Log {
    shared: Arc<Shared>,
    writer: ThreadId,
}

struct Shared {
    queue: Mutex<Queue>,
    /// Signalled when a line is given, and when the logger is dropped.
    given: Condvar,
    /// Signalled when the writer has written what it took, and when it ends.
    written: Condvar,
}

#[derive(Default)]
struct Queue {
    lines: VecDeque<String>,
    /// How many lines were given, and how many of them are written.
    given: u64,
    written: u64,
    /// Set when the logger is dropped, or its writer ends.
    closed: bool,
}

impl Shared {
    /// The queue, also after a thread panicked while it held the lock: the queue is whole after
    /// each of the changes that are made under the lock.
    fn queue(&self) -> MutexGuard<'_, Queue> {
        self.queue.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

impl Log {
    /// Opens the log of `app` on `device`, and starts its writer.
    ///
    /// # Errors
    ///
    /// Fails where the system starts no thread for the writer.
    pub fn open<R: Runtime>(app: &AppHandle<R>, device: Arc<dyn Device>) -> io::Result<Self> {
        let dir = device.log_dir().or_else(|| app.path().app_log_dir().ok());
        let shared = Arc::new(Shared {
            queue: Mutex::default(),
            given: Condvar::new(),
            written: Condvar::new(),
        });
        let writer = thread::Builder::new().name("log".into()).spawn({
            let shared = Arc::clone(&shared);
            move || Writer::new(dir.as_deref(), device).run(&shared)
        })?;
        Ok(Self {
            shared,
            writer: writer.thread().id(),
        })
    }

    /// Writes a line that says that `event` happened, with `values`.
    pub fn info(&self, event: &str, values: &[(&str, &str)]) {
        self.write(Level::Info, "shell", event, values);
    }

    /// Writes a line that says that `event` went wrong in a way that the app goes on from.
    pub fn warn(&self, event: &str, values: &[(&str, &str)]) {
        self.write(Level::Warn, "shell", event, values);
    }

    /// Writes a line that says that `event` failed.
    pub fn error(&self, event: &str, values: &[(&str, &str)]) {
        self.write(Level::Error, "shell", event, values);
    }

    /// Returns once every line that was given before this call is written, or the writer has
    /// ended.
    pub fn flush(&self) {
        if thread::current().id() == self.writer {
            return;
        }
        let mut queue = self.shared.queue();
        let given = queue.given;
        while queue.written < given && !queue.closed {
            queue = self
                .shared
                .written
                .wait(queue)
                .unwrap_or_else(PoisonError::into_inner);
        }
    }

    fn write(&self, level: Level, half: &str, event: &str, values: &[(&str, &str)]) {
        let line = line_of(level, half, event, values);
        let mut queue = self.shared.queue();
        queue.lines.push_back(line);
        queue.given += 1;
        drop(queue);
        self.shared.given.notify_one();
    }
}

impl Drop for Log {
    fn drop(&mut self) {
        self.shared.queue().closed = true;
        self.shared.given.notify_one();
    }
}

/// One line of the log: a JSON object with the time, `level`, `half`, `event` and `values`.
fn line_of(level: Level, half: &str, event: &str, values: &[(&str, &str)]) -> String {
    let mut line = String::from("{");
    push_pair(&mut line, "time", &now());
    push_pair(&mut line, "level", level.name());
    push_pair(&mut line, "half", half);
    push_pair(&mut line, "event", event);
    for (name, value) in values {
        push_pair(&mut line, name, value);
    }
    line.pop();
    line.push('}');
    line
}

/// The time now, in Coordinated Universal Time (UTC), to the millisecond.
fn now() -> String {
    let now = OffsetDateTime::now_utc();
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        now.year(),
        u8::from(now.month()),
        now.day(),
        now.hour(),
        now.minute(),
        now.second(),
        now.millisecond()
    )
}

/// Adds `"name":"value",` to `line`, with `value` cut to [`VALUE_CHARS`] characters.
fn push_pair(line: &mut String, name: &str, value: &str) {
    let cut: String = value.chars().take(VALUE_CHARS).collect();
    line.push_str(&serde_json::Value::from(name).to_string());
    line.push(':');
    line.push_str(&serde_json::Value::from(cut).to_string());
    line.push(',');
}

/// The name of the kind of failure that `error` is: the first word of its debug form, which
/// for an enum is the variant's name. The rest of an error's text stays out of the log.
pub fn kind_of(error: &impl Debug) -> String {
    format!("{error:?}")
        .chars()
        .take_while(char::is_ascii_alphanumeric)
        .collect()
}

/// Makes every panic of the process a line of `log`, with the place in the code that panicked,
/// and its message where that is a text of the code's own, before the process's earlier handling
/// of a panic runs.
pub fn record_panics(log: Arc<Log>) {
    // Two apps that start at once in one process, as in its tests, each keep the other's handling.
    static CHANGING: Mutex<()> = Mutex::new(());
    let changing = CHANGING.lock().unwrap_or_else(PoisonError::into_inner);
    let earlier = panic::take_hook();
    panic::set_hook(Box::new(move |panic| {
        let at = panic
            .location()
            .map(ToString::to_string)
            .unwrap_or_default();
        let message = panic
            .payload()
            .downcast_ref::<&'static str>()
            .copied()
            .unwrap_or_default();
        log.error("shell.panicked", &[("at", &at), ("message", message)]);
        log.flush();
        earlier(panic);
    }));
    drop(changing);
}

/// The thread that writes the lines, and what it writes them to.
struct Writer {
    /// The standard output, until a write to it fails.
    output: Option<Arc<dyn Device>>,
    /// The log file, until a write to it fails.
    file: Option<LogFile>,
}

impl Writer {
    fn new(dir: Option<&Path>, device: Arc<dyn Device>) -> Self {
        let file = dir.and_then(|dir| LogFile::open(dir).ok());
        let mut writer = Self {
            output: Some(device),
            file,
        };
        if writer.file.is_none() {
            writer.print(&line_of(Level::Error, "shell", "log.file_not_opened", &[]));
        }
        writer
    }

    fn run(mut self, shared: &Shared) {
        let ended = Ended(shared);
        let mut queue = shared.queue();
        loop {
            while let Some(line) = queue.lines.pop_front() {
                drop(queue);
                self.write(&line);
                queue = shared.queue();
                queue.written += 1;
            }
            shared.written.notify_all();
            if queue.closed {
                break;
            }
            queue = shared
                .given
                .wait(queue)
                .unwrap_or_else(PoisonError::into_inner);
        }
        drop(queue);
        drop(ended);
    }

    fn write(&mut self, line: &str) {
        self.print(line);
        if let Some(file) = &mut self.file
            && let Err(error) = file.append(line)
        {
            self.file = None;
            let kind = format!("{:?}", error.kind());
            self.print(&line_of(
                Level::Error,
                "shell",
                "log.file_stopped",
                &[("kind", &kind)],
            ));
        }
    }

    /// Writes `line` to the standard output, and no further line once one write has failed.
    fn print(&mut self, line: &str) {
        if let Some(device) = &self.output
            && device.print(line).is_err()
        {
            self.output = None;
        }
    }
}

/// Tells whoever waits for the writer that it has ended, also where it ends by a panic.
struct Ended<'a>(&'a Shared);

impl Drop for Ended<'_> {
    fn drop(&mut self) {
        self.0.queue().closed = true;
        self.0.written.notify_all();
    }
}

/// The log file, and how many bytes it holds. The file is opened for each line and closed after
/// it, so that nothing of the logger's holds it open when its oldest lines go.
struct LogFile {
    path: PathBuf,
    bytes: u64,
}

impl LogFile {
    fn open(dir: &Path) -> io::Result<Self> {
        let mut builder = fs::DirBuilder::new();
        builder.recursive(true);
        #[cfg(unix)]
        std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
        builder.create(dir)?;
        let path = dir.join(LOG_FILE);
        let bytes = open_to_append(&path)?.metadata()?.len();
        Ok(Self { path, bytes })
    }

    /// Adds `line` and the end of a line. Where that would take the file past
    /// [`LOG_FILE_BYTES`], the oldest lines go first, until half of that size is left at most.
    fn append(&mut self, line: &str) -> io::Result<()> {
        let adds = line.len() as u64 + 1;
        if self.bytes + adds > LOG_FILE_BYTES {
            self.drop_oldest()?;
        }
        open_to_append(&self.path)?.write_all(format!("{line}\n").as_bytes())?;
        self.bytes += adds;
        Ok(())
    }

    fn drop_oldest(&mut self) -> io::Result<()> {
        let held = fs::read(&self.path)?;
        let keeps_at_most = usize::try_from(LOG_FILE_BYTES / 2).unwrap_or(usize::MAX);
        let from = held.len().saturating_sub(keeps_at_most);
        // What is kept starts after the first end of a line at or after `from`, so that the
        // file starts with a whole line. A file with no end of a line there keeps nothing.
        let kept = held[from..]
            .iter()
            .position(|byte| *byte == b'\n')
            .map_or(&[][..], |end| &held[from + end + 1..]);
        // The kept lines take the file's place in one step. Where the system refuses that, as
        // Windows does while another program holds the file open, they are written over it.
        let newer = self.path.with_extension("log.new");
        fs::write(&newer, kept)?;
        if fs::rename(&newer, &self.path).is_err() {
            fs::write(&self.path, kept)?;
            fs::remove_file(&newer)?;
        }
        self.bytes = kept.len() as u64;
        Ok(())
    }
}

/// Opens the file at `path` to add to it, and makes it where there is none, for its owner alone.
fn open_to_append(path: &Path) -> io::Result<File> {
    let mut options = OpenOptions::new();
    options.create(true).append(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    options.open(path)
}

/// A line that the window's logger sends: what the `log` command takes (SEC-09).
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct WindowLine {
    level: Level,
    event: Name<64>,
    #[serde(default)]
    values: BTreeMap<Name<32>, Value>,
}

/// A name of at most `MAX` characters, each a lowercase letter, a digit, `_` or `.`.
#[derive(Deserialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(try_from = "String")]
struct Name<const MAX: usize>(String);

impl<const MAX: usize> TryFrom<String> for Name<MAX> {
    type Error = &'static str;

    fn try_from(text: String) -> Result<Self, Self::Error> {
        let named = |c: char| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_' || c == '.';
        if text.is_empty() || text.len() > MAX || !text.chars().all(named) {
            return Err("a name is 1 to its maximum of the characters a-z, 0-9, _ and .");
        }
        Ok(Self(text))
    }
}

/// A value of at most [`VALUE_CHARS`] characters.
#[derive(Deserialize)]
#[serde(try_from = "String")]
struct Value(String);

impl TryFrom<String> for Value {
    type Error = &'static str;

    fn try_from(text: String) -> Result<Self, Self::Error> {
        if text.chars().count() > VALUE_CHARS {
            return Err("a value is too long");
        }
        Ok(Self(text))
    }
}

/// The names that every line has, which no value of the window's takes.
const LINE_NAMES: [&str; 4] = ["time", "level", "half", "event"];

/// How many values a line of the window's holds at most.
const WINDOW_VALUES: usize = 8;

/// Writes a line of the window's logger to the log.
///
/// # Errors
///
/// Fails, and writes nothing, where the line holds more than 8 values, or a value under a name
/// that every line has.
#[tauri::command]
pub fn log(log: State<'_, Arc<Log>>, line: WindowLine) -> Result<(), &'static str> {
    if line.values.len() > WINDOW_VALUES {
        return Err("a line holds 8 values at most");
    }
    if line
        .values
        .keys()
        .any(|name| LINE_NAMES.contains(&name.0.as_str()))
    {
        return Err("a value takes no name that every line has");
    }
    let values: Vec<(&str, &str)> = line
        .values
        .iter()
        .map(|(name, value)| (name.0.as_str(), value.0.as_str()))
        .collect();
    log.write(line.level, "window", &line.event.0, &values);
    Ok(())
}
