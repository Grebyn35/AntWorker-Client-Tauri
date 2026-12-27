//! The downloads: a file that the API serves, whose bytes the sender writes to a file of the app's
//! own as they come, so that it holds none whole (SHELL-125 to SHELL-128).

use std::fs::File;
use std::io::{self, Seek, SeekFrom, Write};
use std::path::Path;
use std::sync::Arc;

use bytes::Bytes;
use reqwest::header::CONTENT_RANGE;
use serde_json::json;
use tauri::async_runtime::JoinHandle;
use tokio::sync::mpsc::{self, Receiver};

use super::answer::{self, Answered, Success, Unread};
use super::patience::FILE_WAIT;
use super::unanswered::{NoAnswer, Unanswered, unanswered};
use super::upload::{Tells, percent};
use super::{Body, SendFailure, Sender, Sent, parts, within};
use crate::contract::operations::Operation;
use crate::contract::requests::DownloadRequest;
use crate::shell::device::Device;
use crate::shell::failure::FailureKind;
use crate::shell::log::Log;

/// How many pieces of an answer wait to be written at most, beside the one that is.
const BEHIND: usize = 4;

/// Whether the body of an answer of `status` to a request of `operation` is the bytes of a file that
/// the sender downloads: one of 200, whole, or of 206, the rest that it asked for.
pub fn is_open(operation: &Operation, status: u16) -> bool {
    operation.download && matches!(status, 200 | 206)
}

/// What the shell has of a file that it downloads: the bytes that came, in a file that the system
/// removes with the last who holds it open, so with the app, and the entity tag of the file that they
/// are of, where the API gave one.
pub struct Partial {
    bytes: File,
    length: u64,
    etag: Option<String>,
}

impl Partial {
    /// Nothing yet of a file, whose bytes go into the directory `directory`, which this makes where
    /// it isn't there. It may block its thread.
    ///
    /// # Errors
    ///
    /// Fails where the system makes no file there.
    pub fn new(directory: &Path) -> io::Result<Self> {
        make_directory(directory)?;
        Ok(Self {
            bytes: tempfile::tempfile_in(directory)?,
            length: 0,
            etag: None,
        })
    }

    /// A new file beside the place `path`, which goes unless it takes the place's name. It may block its
    /// thread.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system doesn't let the file be made there.
    pub fn beside(path: &Path) -> Result<tempfile::NamedTempFile, FailureKind> {
        beside(path.parent().unwrap_or(path)).map_err(|error| FailureKind::of(&error.kind()))
    }

    /// The bytes that came in `beside`, a file that [`Self::beside`] made, into which `device` copies
    /// them. It may block its thread.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system doesn't let the file be written.
    pub fn copied_into(
        mut self,
        mut beside: tempfile::NamedTempFile,
        device: &dyn Device,
    ) -> Result<tempfile::NamedTempFile, FailureKind> {
        let kind = |error: io::Error| FailureKind::of(&error.kind());
        self.bytes.seek(SeekFrom::Start(0)).map_err(kind)?;
        device.copy_bytes(&mut self.bytes, beside.as_file_mut())?;
        Ok(beside)
    }

    /// The byte from which the rest of the file is asked for, with the entity tag that the rest must
    /// be of, or `None` where the file is asked for whole: where nothing of it came, and where the API
    /// gave no tag that tells one file of bytes from every other, as a weak one doesn't.
    fn rest(&self) -> Option<(u64, &str)> {
        let etag = self.etag.as_deref().filter(|etag| !etag.starts_with("W/"));
        etag.filter(|_| self.length > 0)
            .map(|etag| (self.length, etag))
    }

    /// Goes on with what `opened` gives, which is the rest of the file or the whole of it: gives the
    /// file to write to, from the byte [`Opened::from`] on.
    fn goes_on(&mut self, opened: &Opened) -> io::Result<File> {
        self.length = opened.from;
        self.etag.clone_from(&opened.etag);
        self.bytes.try_clone()
    }
}

/// Makes the directory `directory`, with those on the way to it, where it isn't there.
#[expect(
    clippy::disallowed_methods,
    reason = "each caller runs where the async runtime puts blocking work (CODE-07)"
)]
fn make_directory(directory: &Path) -> io::Result<()> {
    std::fs::create_dir_all(directory)
}

/// A new file in the folder `folder`, which goes unless it takes a name for good. Those may read and
/// change it whom the person's own setting for a new file lets, as of any file that they save, and not
/// the person alone.
#[cfg(unix)]
fn beside(folder: &Path) -> io::Result<tempfile::NamedTempFile> {
    use std::os::unix::fs::PermissionsExt;
    tempfile::Builder::new()
        .permissions(std::fs::Permissions::from_mode(0o666))
        .tempfile_in(folder)
}

/// A new file in the folder `folder`, which goes unless it takes a name for good, and which those may
/// read and change whom the folder lets, as the system has of each file.
#[cfg(windows)]
fn beside(folder: &Path) -> io::Result<tempfile::NamedTempFile> {
    tempfile::NamedTempFile::new_in(folder)
}

/// The bytes of a file that came whole, the last of which a thread may still write.
pub struct Whole(JoinHandle<io::Result<()>>);

impl Whole {
    /// Completes once each byte that came is written.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the bytes can't be written on the device.
    pub async fn written(self) -> Result<(), FailureKind> {
        let written = self.0.await;
        let written = written.unwrap_or_else(|error| Err(io::Error::other(error)));
        written.map_err(|error| FailureKind::of(&error.kind()))
    }
}

/// How a download ends where the file didn't come whole.
pub enum Undownloaded {
    /// The request ended with no answer of a file, as any request that the window sent may (ARCH-05).
    Sent(SendFailure),
    /// The connection broke while the file came, or nothing of it came for [`FILE_WAIT`]: the bytes
    /// that came are kept.
    Broke(Broken),
    /// The bytes can't be written on the device, by the kind of the failure.
    Unwritten(FailureKind),
}

/// What a line of the log says of a download whose connection broke (CODE-21).
pub struct Broken {
    operation: &'static str,
    trace_id: Option<String>,
    kind: FailureKind,
}

impl Broken {
    /// The values of the line: the operation, the trace ID that the answer gave, where it gave one, and
    /// the kind of the failure.
    pub fn values(&self) -> Vec<(&'static str, &str)> {
        let trace_id = self.trace_id.as_deref().map(|id| ("trace_id", id));
        [("operation", self.operation), ("kind", self.kind.name())]
            .into_iter()
            .chain(trace_id)
            .collect()
    }
}

/// The answer that a download reads its file of: its connection, whose body is the file's bytes from
/// the byte `from` on, counted from 0, and the file's entity tag, where the answer gives one.
struct Opened {
    status: u16,
    connection: reqwest::Response,
    from: u64,
    etag: Option<String>,
    /// The trace ID that the answer gave ([`answer::trace_id`]).
    trace_id: Option<String>,
}

impl Success for Opened {
    fn status(&self) -> u16 {
        self.status
    }
}

/// Reads `answered`, the answer to a download of `operation` that asked for the file from the byte
/// `asked` on: the file's connection where the answer is one of [`is_open`], of a media type that the
/// copy documents for the status, whose `ETag`, where it has one, is an entity tag, and which is, where
/// it is of 206, of the part that was asked for ([`part`]). An answer of 400 or more is read as
/// [`answer::read`] reads it, and any other is undocumented.
fn opened(
    operation: &'static Operation,
    answered: Answered,
    asked: Option<u64>,
) -> Result<Opened, Unread> {
    let status = answered.status;
    let undocumented = || Unread::Undocumented(status);
    let Some(connection) = answered.open else {
        return answer::read(operation, &answered).and(Err(undocumented()));
    };
    let media = answer::media_type(&answered.headers).flatten();
    let is_documented = media.is_some_and(|kind| operation.media.contains(&(status, &*kind)));
    let etag = answer::etag(&answered.headers).filter(|_| is_documented);
    let range = answer::field(&answered.headers, &CONTENT_RANGE).flatten();
    let from = if status == 206 {
        range.and_then(part).filter(|from| Some(*from) == asked)
    } else {
        Some(0)
    };
    match (etag, from) {
        (Some(etag), Some(from)) => Ok(Opened {
            status,
            connection,
            from,
            etag,
            trace_id: answer::trace_id(&answered.headers),
        }),
        _ => Err(undocumented()),
    }
}

/// The first byte of the part of a file that the `Content-Range` `text` names, as `bytes 58-99/100`,
/// where it names one that goes to the file's end, which is what the sender asks for.
fn part(text: &str) -> Option<u64> {
    let (part, whole) = text.strip_prefix("bytes ")?.split_once('/')?;
    let (from, to) = part.split_once('-')?;
    let number = |digits: &str| {
        let is_number = digits.bytes().all(|byte| byte.is_ascii_digit());
        is_number.then(|| digits.parse::<u64>().ok()).flatten()
    };
    let (from, to, whole) = (number(from)?, number(to)?, number(whole)?);
    (from <= to && to.checked_add(1)? == whole).then_some(from)
}

impl Sender {
    /// Downloads the file that `request` names into `partial`, of which `partial` may hold bytes
    /// already: the request then asks for the rest alone ([`Partial::rest`]), and where the API answers
    /// with the whole file, the file starts again. The request goes through the tries and the answers
    /// of any (SHELL-036, SHELL-044). `tells` hears how far the file is, of `size` bytes, each time that
    /// this changes. Gives the file as soon as it came whole.
    ///
    /// # Errors
    ///
    /// Fails as [`Undownloaded`] says.
    pub async fn download(
        &self,
        request: &DownloadRequest,
        partial: &mut Partial,
        (size, tells): (u64, &Tells),
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> Result<Whole, Undownloaded> {
        let Some((operation, mut parts)) = parts(request) else {
            return Err(Undownloaded::Sent(SendFailure::Undocumented));
        };
        let rest = partial.rest();
        let asked = rest.map(|(from, _)| from);
        if let Some((from, etag)) = rest {
            parts["range"] = json!(format!("bytes={from}-"));
            parts["if_range"] = json!(etag);
        }
        self.read_secrets(device, log).await;
        let sent = Sent {
            operation,
            body: Body::Empty,
            parts: &parts,
            key: None,
            read: &|operation, answered| opened(operation, answered, asked),
        };
        let attempted = self.attempt(&sent, device, log).await;
        let (ended, _) = self.answered(&sent, attempted, device, log).await;
        let mut opened = ended.map_err(Undownloaded::Sent)?;
        let file = partial
            .goes_on(&opened)
            .map_err(|error| Undownloaded::Unwritten(FailureKind::of(&error.kind())))?;
        let (gives, pieces) = mpsc::channel(BEHIND);
        let from = opened.from;
        let writes = tauri::async_runtime::spawn_blocking(move || write(file, from, pieces));
        let mut told = percent(partial.length, size);
        tells(told);
        let came = loop {
            let piece = match next(&mut opened.connection, device.as_ref()).await {
                Ok(Some(piece)) => piece,
                Ok(None) => break Ok(()),
                Err(kind) => {
                    break Err(Undownloaded::Broke(Broken {
                        operation: operation.name,
                        trace_id: opened.trace_id.take(),
                        kind,
                    }));
                }
            };
            partial.length += u64::try_from(piece.len()).unwrap_or(u64::MAX);
            if gives.send(piece).await.is_err() {
                // The writing has failed, which it says as it ends ([`Whole::written`]).
                break Ok(());
            }
            let now = percent(partial.length, size);
            if now != told {
                told = now;
                tells(now);
            }
        };
        drop(gives);
        let whole = Whole(writes);
        let Err(broke) = came else {
            return Ok(whole);
        };
        whole.written().await.map_err(Undownloaded::Unwritten)?;
        Err(broke)
    }
}

/// The next piece of the body of `connection`, or `None` at its end.
///
/// # Errors
///
/// Fails, with the kind of the failure, where the connection ends before the body does, and where
/// nothing of it came for [`FILE_WAIT`], as `device` counts it.
async fn next(
    connection: &mut reqwest::Response,
    device: &dyn Device,
) -> Result<Option<Bytes>, FailureKind> {
    let piece = within(connection.chunk(), device.wait(FILE_WAIT).as_mut()).await;
    let piece = piece.ok_or_else(|| FailureKind::of(&Unanswered::Waited))?;
    piece.map_err(|error| match unanswered(&error) {
        NoAnswer::Lost(kind) | NoAnswer::Unsent(kind) => kind,
        NoAnswer::Unconnected => FailureKind::of(&Unanswered::Connect),
    })
}

/// Writes each of `pieces` to `file`, after its first `from` bytes, which alone stay of it, until their
/// end or the first failure.
fn write(mut file: File, from: u64, mut pieces: Receiver<Bytes>) -> io::Result<()> {
    file.set_len(from)?;
    file.seek(SeekFrom::Start(from))?;
    while let Some(piece) = pieces.blocking_recv() {
        file.write_all(&piece)?;
    }
    file.flush()
}
