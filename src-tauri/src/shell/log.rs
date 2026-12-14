//! The shell's one logger (CODE-15): each line goes to the standard output and to the log file,
//! but where one of the two takes no more lines (SHELL-005), and the file never grows past
//! [`LOG_FILE_BYTES`] (ADR-0019).
//!
//! A line is one JSON object. The values that the shell gives it are those that the `shell` spec's
//! Design names (The log), and never a text that an error carried, since such a text may hold a
//! path or a name (SEC-11). A line of the window's holds the values that the window's logger sends (SHELL-009).

use std::collections::VecDeque;
use std::fs::{self, File, OpenOptions};
use std::io::{self, Read, Seek, SeekFrom, Write};
use std::panic::{self, AssertUnwindSafe};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::thread::{self, ThreadId};
use std::time::SystemTime;

use serde::Deserialize;
use tauri::{AppHandle, Manager, Runtime};
use time::OffsetDateTime;

use super::Device;
use super::failure::FailureKind;
use super::lock::Held;
use super::telemetry::{Ids, Telemetry};

/// The name of the log file, in the directory of the app's logs.
pub const LOG_FILE: &str = "app.log";

/// The size that the log file never grows past, in bytes.
const LOG_FILE_BYTES: u64 = 1024 * 1024;

/// How many characters a value of a line holds at most. A longer one is cut.
pub const VALUE_CHARS: usize = 256;

/// How much a line says to worry.
#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Level {
    Info,
    Warn,
    Error,
}

impl Level {
    /// The level's name, as a line writes it.
    pub const fn name(self) -> &'static str {
        match self {
            Self::Info => "info",
            Self::Warn => "warn",
            Self::Error => "error",
        }
    }
}

/// The shell's logger. Its lines are written by a thread of its own, in the order in which
/// they were given, so that no caller waits for a file, and each line of the log, but that of a
/// try of a batch of the telemetry, is told to the shell's telemetry, which holds it where it holds
/// what is recorded (SHELL-046).
pub struct Log {
    shared: Arc<Shared>,
    writer: ThreadId,
    /// Gives each line its time.
    device: Arc<dyn Device>,
    telemetry: Arc<Telemetry>,
}

struct Shared {
    /// Whole after each change made under its lock, since none of them panics: the push of a line
    /// with the count of the lines given, the take of a line, the count of the lines written, and
    /// the setting of `closed`.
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
    /// The queue, under its lock.
    fn queue(&self) -> MutexGuard<'_, Queue> {
        self.queue.lock().held()
    }
}

impl Log {
    /// Opens the log of `app` on `device`, which tells `telemetry` of its lines, and starts its
    /// writer.
    ///
    /// # Errors
    ///
    /// Fails where the system starts no thread for the writer.
    pub fn open<R: Runtime>(
        app: &AppHandle<R>,
        device: Arc<dyn Device>,
        telemetry: Arc<Telemetry>,
    ) -> io::Result<Self> {
        let dir = device.log_dir().or_else(|| app.path().app_log_dir().ok());
        let shared = Arc::new(Shared {
            queue: Mutex::default(),
            given: Condvar::new(),
            written: Condvar::new(),
        });
        let writer = thread::Builder::new().name("log".into()).spawn({
            let shared = Arc::clone(&shared);
            let device = Arc::clone(&device);
            let telemetry = Arc::clone(&telemetry);
            move || Writer::new(dir.as_deref(), device, telemetry).run(&shared)
        })?;
        Ok(Self {
            shared,
            writer: writer.thread().id(),
            device,
            telemetry,
        })
    }

    /// Writes a line that says that `event` happened, with `values`: what the app did, and no
    /// failure (CODE-21).
    pub fn info(&self, event: &str, values: &[(&str, &str)]) {
        self.write(Level::Info, "shell", event, values);
    }

    /// Writes a line that says that `event` happened, with `values`, at `warn`, of whose lines
    /// CODE-21 says.
    pub fn warn(&self, event: &str, values: &[(&str, &str)]) {
        self.write(Level::Warn, "shell", event, values);
    }

    /// Writes a line that says that `event` happened, with `values`, at `error`, of whose lines
    /// CODE-21 says.
    pub fn error(&self, event: &str, values: &[(&str, &str)]) {
        self.write(Level::Error, "shell", event, values);
    }

    /// Returns once every line that was given before this call is written, or the writer has
    /// ended, and at once on the writer's own thread, which can't wait for itself.
    pub fn flush(&self) {
        if thread::current().id() == self.writer {
            return;
        }
        let mut queue = self.shared.queue();
        let given = queue.given;
        while queue.written < given && !queue.closed {
            queue = self.shared.written.wait(queue).held();
        }
    }

    /// Writes a line of `half`, which says that `event` happened, at `level`, with `values`, and
    /// tells the telemetry of it.
    pub fn write(&self, level: Level, half: &str, event: &str, values: &[(&str, &str)]) {
        let now = self.device.now();
        self.telemetry.line(now, level, half, event, values);
        self.queue(line_of(now, level, half, event, values));
    }

    /// Writes a line of the shell's about the try whose span's IDs are `span`, which says that
    /// `event` happened, at `level`, with `values`, and tells the telemetry of it with those IDs
    /// (SHELL-051).
    pub fn write_in(&self, span: Ids, level: Level, event: &str, values: &[(&str, &str)]) {
        let now = self.device.now();
        self.telemetry.line_of_try(span, now, level, event, values);
        self.queue(line_of(now, level, "shell", event, values));
    }

    /// Writes a line of the shell's, which says that `event` happened, at `level`, with `values`,
    /// and tells the telemetry nothing of it: the line of a try of a batch of the telemetry, of
    /// which the shell holds nothing (SHELL-046).
    pub fn write_unheld(&self, level: Level, event: &str, values: &[(&str, &str)]) {
        self.queue(line_of(self.device.now(), level, "shell", event, values));
    }

    /// Gives the writer `line`.
    fn queue(&self, line: String) {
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

/// One line of the log: a JSON object with the time `now`, `level`, `half`, `event` and `values`.
fn line_of(
    now: SystemTime,
    level: Level,
    half: &str,
    event: &str,
    values: &[(&str, &str)],
) -> String {
    let mut line = String::from("{");
    push_pair(&mut line, "time", &time_of(now));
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

/// The time `now`, in Coordinated Universal Time (UTC), to the millisecond.
fn time_of(now: SystemTime) -> String {
    let now = OffsetDateTime::from(now);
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

/// Adds `"name":"value",` to `line`, with `value` cut as [`cut`] cuts it.
fn push_pair(line: &mut String, name: &str, value: &str) {
    line.push_str(&serde_json::Value::from(name).to_string());
    line.push(':');
    line.push_str(&serde_json::Value::from(cut(value)).to_string());
    line.push(',');
}

/// `value`, cut to its first [`VALUE_CHARS`] characters where it holds more: each value of a line
/// of the log, as the line holds it (SHELL-005), and as the telemetry holds the line (SHELL-051).
pub fn cut(value: &str) -> &str {
    value
        .char_indices()
        .nth(VALUE_CHARS)
        .map_or(value, |(at, _)| &value[..at])
}

/// Makes every panic of the process a line of `log`, with the place in the code that panicked,
/// and its message where that is a text of the code's own, before the process's earlier handling
/// of a panic runs, but on the writer's own thread, where the writer writes the line once it has
/// caught the panic of its write to the standard output (SHELL-008).
pub fn record_panics(log: Arc<Log>) {
    /// Held while the process's handling of a panic is changed, so that two apps that start at
    /// once in one process, as in its tests, each keep the other's handling. It holds no value,
    /// so a thread that panicked while it held the lock left none broken.
    static CHANGING: Mutex<()> = Mutex::new(());
    let changing = CHANGING.lock().held();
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
        // The handling of a panic after this may end the process, so the line is written first,
        // on a thread of the async runtime too (CODE-07), and on any but the writer's own.
        log.flush();
        earlier(panic);
    }));
    drop(changing);
}

/// The thread that writes the lines, and what it writes them to.
struct Writer {
    /// Gives a line of the writer's own its time, and holds the standard output.
    device: Arc<dyn Device>,
    /// Is told of each line of the writer's own, as the logger tells it of each line that it is
    /// given.
    telemetry: Arc<Telemetry>,
    /// Whether the standard output still takes lines: no write to it has failed.
    prints: bool,
    /// The log file, until a write to it fails.
    file: Option<LogFile>,
}

impl Writer {
    fn new(dir: Option<&Path>, device: Arc<dyn Device>, telemetry: Arc<Telemetry>) -> Self {
        let file = dir.and_then(|dir| LogFile::open(dir).ok());
        let mut writer = Self {
            device,
            telemetry,
            prints: true,
            file,
        };
        if writer.file.is_none() {
            writer.say("log.file_not_opened", &[]);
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
            queue = shared.given.wait(queue).held();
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
            let kind = FailureKind::of(&error.kind());
            self.say("log.file_stopped", &[("kind", kind.name())]);
        }
    }

    /// Writes a line of the writer's own, which says that `event` failed, to the standard output,
    /// and tells the telemetry of it.
    fn say(&mut self, event: &str, values: &[(&str, &str)]) {
        let now = self.device.now();
        self.telemetry
            .line(now, Level::Error, "shell", event, values);
        self.print(&line_of(now, Level::Error, "shell", event, values));
    }

    /// Writes `line` to the standard output, and no further line once one write has failed or
    /// panicked: a panic is caught, and the writer goes on with the lines that it holds, the line
    /// of that panic among them, with no further call of the device's print (SHELL-008).
    fn print(&mut self, line: &str) {
        if self.prints {
            let printed = panic::catch_unwind(AssertUnwindSafe(|| self.device.print(line)));
            self.prints = matches!(printed, Ok(Ok(())));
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
    #[expect(
        clippy::disallowed_methods,
        reason = "the log's writer runs on a thread of its own, which no async code waits for (CODE-07)"
    )]
    fn open(dir: &Path) -> io::Result<Self> {
        let mut builder = fs::DirBuilder::new();
        builder.recursive(true);
        #[cfg(unix)]
        std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
        builder.create(dir)?;
        let path = dir.join(LOG_FILE);
        let held = open_to_append(&path)?.metadata()?.len();
        // A write that failed part way leaves a part of a line at the file's end, which the next
        // line would join: the part goes, so that each line stays whole.
        let bytes = whole_lines(&path, held)?;
        if bytes < held {
            OpenOptions::new().write(true).open(&path)?.set_len(bytes)?;
        }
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

    #[expect(
        clippy::disallowed_methods,
        reason = "the log's writer runs on a thread of its own, which no async code waits for (CODE-07)"
    )]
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
        made_for_owner(&newer)?.write_all(kept)?;
        if fs::rename(&newer, &self.path).is_err() {
            fs::write(&self.path, kept)?;
            fs::remove_file(&newer)?;
        }
        self.bytes = kept.len() as u64;
        Ok(())
    }
}

/// How many of the `held` bytes of the file at `path` end with its last end of a line: all of
/// them where the file ends with one, and none where it holds none. The file is read from its
/// end, a part at a time.
#[expect(
    clippy::disallowed_methods,
    reason = "the log's writer runs on a thread of its own, which no async code waits for (CODE-07)"
)]
fn whole_lines(path: &Path, held: u64) -> io::Result<u64> {
    const PART: u64 = 4096;
    let mut file = File::open(path)?;
    let mut part = Vec::new();
    let mut end = held;
    while end > 0 {
        let start = end.saturating_sub(PART);
        file.seek(SeekFrom::Start(start))?;
        part.clear();
        Read::by_ref(&mut file)
            .take(end - start)
            .read_to_end(&mut part)?;
        if let Some(last) = part.iter().rposition(|byte| *byte == b'\n') {
            return Ok(start + last as u64 + 1);
        }
        end = start;
    }
    Ok(0)
}

/// Makes the file at `path` anew, empty, in place of one that is there, and on macOS and Linux
/// for its owner alone.
#[expect(
    clippy::disallowed_methods,
    reason = "the log's writer runs on a thread of its own, which no async code waits for (CODE-07)"
)]
fn made_for_owner(path: &Path) -> io::Result<File> {
    match fs::remove_file(path) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => return Err(error),
        _ => {}
    }
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    options.open(path)
}

/// Opens the file at `path` to add to it, and makes it where there is none, on macOS and Linux
/// for its owner alone.
#[expect(
    clippy::disallowed_methods,
    reason = "the log's writer runs on a thread of its own, which no async code waits for (CODE-07)"
)]
fn open_to_append(path: &Path) -> io::Result<File> {
    let mut options = OpenOptions::new();
    options.create(true).append(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    options.open(path)
}
