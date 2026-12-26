//! The stream of server-sent events (STARTUP-013, STARTUP-014): its open, which goes through the
//! tries and the answers of any request (SHELL-036, SHELL-044), and the reader of its frames, which
//! reads each frame into the copy's type of it where it enters the app (SEC-09, ADR-0026).

use std::collections::VecDeque;
use std::sync::Arc;

use serde::Deserialize;
use serde_json::{Map, Value, json};

use super::answer::{self, Answered, Success, Unread};
use super::{Body, SendFailure, Sender, Sent};
use crate::contract::frames::{EVENTS, Frame};
use crate::contract::operations::{OPERATIONS, Operation};
use crate::contract::{Json, Uuid, from_json};
use crate::shell::answers::Stamp;
use crate::shell::device::Device;
use crate::shell::log::Log;

/// The stream's operation.
const OPEN: &str = "GET /v1/users/me/events";

/// The media type of the stream's answer of 200.
const EVENT_STREAM: &str = "text/event-stream";

/// The most bytes of a frame that the reader holds (SEC-18): the field `data` of each of its
/// lines, with a line feed after each, or a line that hasn't ended. A frame past it is dropped as
/// one that doesn't read, and the reader holds none of its bytes past it.
pub const FRAME_BOUND: usize = 1024 * 1024;

/// The bytes of a byte-order mark of UTF-8, which the stream's first line may start with.
const BYTE_ORDER_MARK: &[u8] = b"\xEF\xBB\xBF";

/// Whether an answer of `status` to a request of `operation` opens the stream: one of 200 to an
/// operation whose answer of 200 the copy documents as [`EVENT_STREAM`].
pub fn is_open(operation: &Operation, status: u16) -> bool {
    status == 200 && operation.media.contains(&(200, EVENT_STREAM))
}

/// The stream's answer of 200, whose connection holds its frames.
pub struct Opened {
    connection: reqwest::Response,
}

impl Success for Opened {
    fn status(&self) -> u16 {
        200
    }
}

impl Sender {
    /// Opens the stream through `device`, with `last_id` as its `Last-Event-ID` where it is
    /// given, through the tries and the answers of any request (SHELL-036, SHELL-044), once the
    /// sender has read the store of secrets (SHELL-030, SHELL-043). Its answer reads as [`opened`]
    /// says, and an open that fails fails as [`SendFailure`] says. Its end comes with the stamp of
    /// the tokens whose access token its last try carried, where it carried one.
    pub async fn open_stream(
        &self,
        last_id: Option<&str>,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> (Result<Stream, SendFailure>, Option<Stamp>) {
        let Some(operation) = OPERATIONS.iter().find(|operation| operation.name == OPEN) else {
            return (Err(SendFailure::Undocumented), None);
        };
        self.read_secrets(device, log).await;
        let parts = last_id.map_or_else(|| json!({}), |id| json!({ "last_event_id": id }));
        let sent = Sent {
            operation,
            body: Body::Empty,
            parts: &parts,
            key: None,
            read: &opened,
        };
        let attempted = self.attempt(&sent, device, log).await;
        let (ended, carried) = self.answered(&sent, attempted, device, log).await;
        let stream = ended.map(|opened| Stream::new(opened.connection, last_id));
        (stream, carried)
    }
}

/// Reads `answered`, the answer to the stream's open, of `operation`: its connection where the
/// answer is of 200 and its `Content-Type` names [`EVENT_STREAM`] once, an answer of 400 or more
/// as [`answer::read`] reads it, and any other answer as undocumented.
fn opened(operation: &'static Operation, answered: Answered) -> Result<Opened, Unread> {
    let Answered {
        status,
        headers,
        body,
        open,
    } = answered;
    let is_stream = answer::media_type(&headers) == Some(Some(EVENT_STREAM.to_owned()));
    match open {
        Some(connection) if is_stream => Ok(Opened { connection }),
        Some(_) => Err(Unread::Undocumented(status)),
        None => {
            let answered = Answered {
                status,
                headers,
                body,
                open: None,
            };
            answer::read(operation, &answered).and(Err(Unread::Undocumented(status)))
        }
    }
}

/// What the reader read next of the stream.
pub enum Next {
    /// A frame that read as the copy's type of its event.
    Frame(Frame),
    /// A frame of an event that the copy lists, by its event, which didn't read as the copy's type
    /// of it, or was longer than [`FRAME_BOUND`].
    Unreadable(String),
    /// The stream's connection ended, or failed.
    Ended,
}

/// The fields of a frame so far, of the lines that the reader read since the last frame's end.
#[derive(Default)]
struct Pending {
    event: Option<Vec<u8>>,
    data: Vec<u8>,
    has_data: bool,
    id: Option<Vec<u8>>,
    long: bool,
}

/// The `data` of a frame, a JSON text: the payload, and the trace ID of what sent it, or null.
#[derive(Deserialize)]
struct Data {
    data: Json,
    trace_id: Json,
}

/// The stream: its connection, and what the reader holds of it.
pub struct Stream {
    connection: reqwest::Response,
    /// The bytes of the line that hasn't ended yet, up to [`FRAME_BOUND`].
    line: Vec<u8>,
    /// Whether the line that hasn't ended is longer than [`FRAME_BOUND`].
    line_long: bool,
    /// Whether the last byte that ended a line was a carriage return, after which a line feed ends
    /// no other line.
    after_return: bool,
    /// Whether the stream's first line is still to end, which the reader takes a byte-order mark
    /// off.
    first: bool,
    pending: Pending,
    /// What the reader read of the frames that ended, which [`Stream::next`] gives in turn.
    read: VecDeque<Next>,
    /// The `id` of the last frame whose `id` is a UUID of the copy's form.
    last_id: Option<String>,
}

impl Stream {
    /// The stream of `connection`, which was opened after the frame of `last_id`, where one is
    /// given.
    fn new(connection: reqwest::Response, last_id: Option<&str>) -> Self {
        Self {
            connection,
            line: Vec::new(),
            line_long: false,
            after_return: false,
            first: true,
            pending: Pending::default(),
            read: VecDeque::new(),
            last_id: last_id.map(str::to_owned),
        }
    }

    /// The `id` of the last frame whose `id` is a UUID of the copy's form, of this stream or of
    /// the one that it took up, where any was.
    pub fn last_id(&self) -> Option<&str> {
        self.last_id.as_deref()
    }

    /// What the reader reads next of the stream: the next frame that ends, as the server-sent
    /// events of the HTML standard end one, which reads, or that doesn't read and whose event the
    /// copy lists, or the stream's end. A frame whose event the copy doesn't list, and one that
    /// holds no `data`, are passed over (ARCH-07). Dropping what it gives loses nothing of the
    /// stream.
    pub async fn next(&mut self) -> Next {
        loop {
            if let Some(read) = self.read.pop_front() {
                return read;
            }
            match self.connection.chunk().await {
                Ok(Some(chunk)) => self.feed(&chunk),
                Ok(None) | Err(_) => return Next::Ended,
            }
        }
    }

    /// Takes `bytes`, the next of the stream, and ends a line at each carriage return, line feed,
    /// or carriage return and line feed.
    fn feed(&mut self, bytes: &[u8]) {
        for &byte in bytes {
            match byte {
                b'\n' if self.after_return => self.after_return = false,
                b'\n' | b'\r' => {
                    self.after_return = byte == b'\r';
                    self.end_line();
                }
                _ => {
                    self.after_return = false;
                    if self.line.len() < FRAME_BOUND {
                        self.line.push(byte);
                    } else {
                        self.line_long = true;
                    }
                }
            }
        }
    }

    /// Reads the line that ended: an empty line ends the frame, a line that starts with `:` is a
    /// comment, and any other is a field, its name before its first `:`, and its value after it and
    /// one space where one follows the `:`. The fields `event`, `data` and `id` are read, each other
    /// passed over, and an `id` that holds a null byte too.
    fn end_line(&mut self) {
        let mut line = std::mem::take(&mut self.line);
        if std::mem::take(&mut self.first) && line.starts_with(BYTE_ORDER_MARK) {
            line.drain(..BYTE_ORDER_MARK.len());
        }
        if std::mem::take(&mut self.line_long) {
            self.pending.long = true;
            return;
        }
        if line.is_empty() {
            self.end_frame();
            return;
        }
        if line.first() == Some(&b':') {
            return;
        }
        let (name, value) = match line.iter().position(|byte| *byte == b':') {
            Some(at) => {
                let value = &line[at + 1..];
                (&line[..at], value.strip_prefix(b" ").unwrap_or(value))
            }
            None => (&line[..], &[][..]),
        };
        let pending = &mut self.pending;
        match name {
            b"event" => pending.event = Some(value.to_vec()),
            b"data" => {
                pending.has_data = true;
                if pending.data.len() + value.len() + 1 > FRAME_BOUND {
                    pending.long = true;
                    pending.data.clear();
                } else if !pending.long {
                    pending.data.extend_from_slice(value);
                    pending.data.push(b'\n');
                }
            }
            b"id" if !value.contains(&0) => pending.id = Some(value.to_vec()),
            _ => {}
        }
    }

    /// Ends the frame of the lines read since the last: its `id`, where it is a UUID of the copy's
    /// form, is the last from then on, and where it holds `data`, or a line longer than
    /// [`FRAME_BOUND`], of an event that the copy lists, the reader reads it as [`frame`] does, or
    /// as one that doesn't read where it is longer. An event that the frame doesn't name is
    /// `message`.
    fn end_frame(&mut self) {
        let mut pending = std::mem::take(&mut self.pending);
        let id = pending
            .id
            .as_deref()
            .and_then(|id| std::str::from_utf8(id).ok())
            .filter(|id| Uuid::of(id).is_some());
        if let Some(id) = id {
            self.last_id = Some(id.to_owned());
        }
        if !pending.has_data && !pending.long {
            return;
        }
        let event = pending.event.as_deref().unwrap_or(b"message");
        let Some(event) = std::str::from_utf8(event)
            .ok()
            .filter(|event| EVENTS.contains(event))
        else {
            return;
        };
        if pending.long {
            self.read.push_back(Next::Unreadable(event.to_owned()));
            return;
        }
        pending.data.pop();
        let read = frame(event, pending.id.as_deref(), &pending.data)
            .map_or_else(|| Next::Unreadable(event.to_owned()), Next::Frame);
        self.read.push_back(read);
    }
}

/// The frame of `event`, with `id` where its lines gave one, whose `data` is `data`: a JSON text
/// of an object that names no field twice, at any depth, of the payload as `data` and the trace ID
/// as `trace_id`, which reads with them as the copy's type of the event. `None` where it doesn't.
fn frame(event: &str, id: Option<&[u8]>, data: &[u8]) -> Option<Frame> {
    let Data { data, trace_id } = from_json(data).ok()?;
    let mut object = Map::new();
    object.insert("event".to_owned(), Value::from(event));
    if let Some(id) = id {
        object.insert("id".to_owned(), Value::from(std::str::from_utf8(id).ok()?));
    }
    object.insert("data".to_owned(), data.0);
    object.insert("trace_id".to_owned(), trace_id.0);
    let text = serde_json::to_vec(&Value::Object(object)).ok()?;
    from_json(&text).ok()
}
