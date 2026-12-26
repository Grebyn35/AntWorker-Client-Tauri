//! The uploads: a file that the person chose, sent as the body of a request that the window names
//! (SHELL-112), whose bytes the sender reads as they go, so that it holds no file whole.

use std::convert::Infallible;
use std::fs::File;
use std::io::{self, Read};
use std::path::{Path, PathBuf};
use std::pin::{Pin, pin};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::task::{Context, Poll, ready};
use std::time::{Duration, SystemTime};

use bytes::Bytes;
use http_body::{Body, Frame, SizeHint};
use percent_encoding::{AsciiSet, NON_ALPHANUMERIC, utf8_percent_encode};
use serde_json::json;
use tokio::sync::mpsc::{self, Receiver};

use super::answer;
use super::{OperationAnswer, SendFailure, Sender, Sent, parts, within};
use crate::contract::requests::UploadRequest;
use crate::shell::device::Device;
use crate::shell::failure::FailureKind;
use crate::shell::log::Log;

/// How many bytes of a file the sender reads at once.
const CHUNK: usize = 64 * 1024;

/// How many pieces of a file wait to be sent at most, beside the one that is read.
const AHEAD: usize = 4;

/// How long a try holds the file back once its head went, after a try whose connection broke
/// ([`UploadFile::broke`]).
pub const HELD_BACK: Duration = Duration::from_secs(2);

/// The characters of a file's name that stand as they are in the header that carries it: the
/// `attr-char` of RFC 8187.
const AS_THEY_ARE: &AsciiSet = &NON_ALPHANUMERIC
    .remove(b'!')
    .remove(b'#')
    .remove(b'$')
    .remove(b'&')
    .remove(b'+')
    .remove(b'-')
    .remove(b'.')
    .remove(b'^')
    .remove(b'_')
    .remove(b'`')
    .remove(b'|')
    .remove(b'~');

/// What an upload, or a download, tells of how far it is: the percent of the file's bytes that went, or
/// came, whole and rounded down.
pub type Tells = Box<dyn Fn(u8) + Send + Sync>;

/// A file that an upload sends.
pub struct UploadFile {
    path: PathBuf,
    name: String,
    size: u64,
    modified: Option<SystemTime>,
    /// How many bytes went in all the tries of the upload, which only grows, so that the sender
    /// sees whether any went since it looked last ([`super::patience::FILE_WAIT`]).
    moved: AtomicU64,
    /// Whether a try broke, as [`UploadFile::broke`] says.
    broke: AtomicBool,
    /// Whether a try found that the file can't be opened any more.
    lost: AtomicBool,
    tells: Tells,
}

impl UploadFile {
    /// The file at `path`, whose upload tells `tells` how far it is. It may block its thread.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the file can't be opened, or is no file.
    pub fn at(path: &Path, tells: Tells) -> Result<Self, FailureKind> {
        let kind = |error: io::Error| FailureKind::of(&error.kind());
        let known = opened(path)
            .and_then(|file| file.metadata())
            .map_err(kind)?;
        Ok(Self {
            path: path.to_owned(),
            name: path
                .file_name()
                .ok_or_else(|| FailureKind::of(&io::ErrorKind::InvalidInput))?
                .to_string_lossy()
                .into_owned(),
            size: known.len(),
            modified: known.modified().ok(),
            moved: AtomicU64::new(0),
            broke: AtomicBool::new(false),
            lost: AtomicBool::new(false),
            tells,
        })
    }

    /// The file's name, without its directory.
    pub fn name(&self) -> &str {
        &self.name
    }

    /// The file's size, in bytes.
    pub const fn size(&self) -> u64 {
        self.size
    }

    /// Whether a try of the upload couldn't be made, since the file can't be opened any more, as one of
    /// a drive that the person took out.
    pub fn is_lost(&self) -> bool {
        self.lost.load(Ordering::SeqCst)
    }

    /// How many bytes went in all the tries of the upload.
    pub(super) fn moved(&self) -> u64 {
        self.moved.load(Ordering::SeqCst)
    }

    /// Says that a try got no answer after the request may have reached the API. An API that turns a
    /// file away by its length may answer the head and close the connection while the file goes, and
    /// the system then tells of the connection's end before anyone reads the answer: so each try
    /// from here on sends its head, and holds the file back for [`HELD_BACK`], in which such an
    /// answer comes.
    pub(super) fn broke(&self) {
        self.broke.store(true, Ordering::SeqCst);
    }

    /// The body of a try of the upload, which reads the file anew where the async runtime puts
    /// blocking work, and holds it back as [`UploadFile::broke`] says, by a wait of `device`'s.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the file can't be opened.
    pub(super) async fn body(
        self: &Arc<Self>,
        device: &dyn Device,
    ) -> Result<reqwest::Body, FailureKind> {
        let path = self.path.clone();
        let file = tauri::async_runtime::spawn_blocking(move || opened(&path))
            .await
            .map_err(|error| FailureKind::of(&error))?
            .map_err(|error| {
                self.lost.store(true, Ordering::SeqCst);
                FailureKind::of(&error.kind())
            })?;
        let (gives, pieces) = mpsc::channel(AHEAD);
        let size = self.size;
        let held_back = self.broke.load(Ordering::SeqCst);
        let wait = held_back.then(|| device.wait(HELD_BACK));
        tauri::async_runtime::spawn(async move {
            if let Some(wait) = wait
                && within(wait, pin!(gives.closed())).await.is_none()
            {
                // The try has ended.
                return;
            }
            // Where it panics, the pieces end before the file does, which fails the try.
            drop(tauri::async_runtime::spawn_blocking(move || read(file, size, &gives)).await);
        });
        (self.tells)(percent(0, self.size));
        Ok(reqwest::Body::wrap(FileBody {
            file: Arc::clone(self),
            pieces,
            gone: 0,
        }))
    }
}

/// Opens the file at `path`.
///
/// # Errors
///
/// Fails where it can't be opened, and where it is no file, before it is opened: the open of a named pipe
/// waits until something writes to it.
#[expect(
    clippy::disallowed_methods,
    reason = "each caller runs where the async runtime puts blocking work (CODE-07)"
)]
fn opened(path: &Path) -> io::Result<File> {
    if std::fs::metadata(path)?.is_file() {
        File::open(path)
    } else {
        Err(io::ErrorKind::InvalidInput.into())
    }
}

/// Gives `gives` the first `size` bytes of `file`, a piece at a time, until the file's end, its first
/// failure, or the end of the try that takes them.
fn read(file: File, size: u64, gives: &mpsc::Sender<Bytes>) {
    let mut file = file.take(size);
    loop {
        let mut piece = vec![0; CHUNK];
        let Ok(length @ 1..) = file.read(&mut piece) else {
            return;
        };
        piece.truncate(length);
        if gives.blocking_send(piece.into()).is_err() {
            return;
        }
    }
}

/// The body of a try of an upload: as many bytes as the file held when the upload began, which is
/// the `Content-Length` that the request names. Where the file got shorter since, or can't be read to
/// there, the body ends before them, and hyper fails the try.
struct FileBody {
    file: Arc<UploadFile>,
    pieces: Receiver<Bytes>,
    gone: u64,
}

impl Body for FileBody {
    type Data = Bytes;
    type Error = Infallible;

    fn poll_frame(
        mut self: Pin<&mut Self>,
        context: &mut Context<'_>,
    ) -> Poll<Option<Result<Frame<Bytes>, Infallible>>> {
        let Some(piece) = ready!(self.pieces.poll_recv(context)) else {
            return Poll::Ready(None);
        };
        let before = percent(self.gone, self.file.size);
        let length = u64::try_from(piece.len()).unwrap_or(u64::MAX);
        self.gone += length;
        self.file.moved.fetch_add(length, Ordering::SeqCst);
        let now = percent(self.gone, self.file.size);
        if now != before {
            (self.file.tells)(now);
        }
        Poll::Ready(Some(Ok(Frame::data(piece))))
    }

    fn size_hint(&self) -> SizeHint {
        SizeHint::with_exact(self.file.size - self.gone)
    }
}

/// How many percent `gone` is of `size`, whole and rounded down.
pub(super) fn percent(gone: u64, size: u64) -> u8 {
    let percent = gone.saturating_mul(100).checked_div(size).unwrap_or(100);
    u8::try_from(percent).unwrap_or(100)
}

/// The value of the header `Content-Disposition` that names a file `name`, as the copy asks for it:
/// `filename*`, encoded as RFC 8187 says.
fn attachment(name: &str) -> String {
    format!(
        "attachment; filename*=UTF-8''{}",
        utf8_percent_encode(name, AS_THEY_ARE)
    )
}

impl Sender {
    /// Sends `request` with the bytes of `file` as its body, and its name in `Content-Disposition`
    /// where the operation takes that header, and reads its answer, through the tries and the answers
    /// of any request (SHELL-036, SHELL-044), each of which sends the file anew. The request has a key
    /// of its own, as [`Sender::send`] gives one, which holds for the same request of the same file,
    /// by its name, its size and the time of its last change (SHELL-115).
    ///
    /// # Errors
    ///
    /// Fails as [`SendFailure`] says.
    pub async fn upload(
        &self,
        request: &UploadRequest,
        file: &Arc<UploadFile>,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> Result<OperationAnswer, SendFailure> {
        let Some((operation, mut parts)) = parts(request) else {
            return Err(SendFailure::Undocumented);
        };
        let modified = file
            .modified
            .and_then(|at| at.duration_since(SystemTime::UNIX_EPOCH).ok())
            .map(|since| since.as_nanos().to_string());
        if operation.content_disposition {
            parts["content_disposition"] = json!(attachment(&file.name));
        }
        // The key is the file's too, whose name the header holds.
        parts["file"] = json!({ "size": file.size, "modified": modified });
        self.read_secrets(device, log).await;
        let taken = operation
            .idempotency_key
            .then(|| self.keys.take(operation, &parts, device.as_ref()))
            .transpose()
            .map_err(|kind| answer::unsent(log, operation, &kind))?;
        let sent = Sent {
            operation,
            body: super::Body::File(file),
            parts: &parts,
            key: taken.as_ref().map(|taken| taken.key.as_str()),
            read: &|operation, answered| answer::read(operation, &answered),
        };
        let attempted = self.attempt(&sent, device, log).await;
        let (ended, _) = self.answered(&sent, attempted, device, log).await;
        if let Some(taken) = taken {
            self.keys.keep(operation, &parts, taken, &ended);
        }
        ended
    }
}
