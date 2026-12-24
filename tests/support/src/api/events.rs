//! A stream of server-sent events that the stand-in API sends on one connection, which a test sends
//! frame by frame while the connection stays open, each checked against the copy's event catalog
//! (TEST-04).

use std::collections::VecDeque;
use std::io::{ErrorKind, Write};
use std::net::TcpStream;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use serde_json::{Value, json};

use super::copy::{self, conforms, followed};
use super::{Received, Reply, StandInApi, TRACE_ID};
use crate::{try_for, wait_for};

/// The stream's operation, whose opens the stand-in keeps apart from the other requests, and
/// answers with a stream that sends nothing where the test set no reply of it.
pub const OPEN: &str = "GET /v1/users/me/events";

/// How long the stand-in keeps a stream open with nothing to send, before it closes the
/// connection, so that no stream outlives its test by long.
const QUIET: Duration = Duration::from_secs(30);

/// The frames that the stand-in sends on the connection of a reply of
/// [`Reply::events`](super::Reply::events), which the test sends while it is open.
#[derive(Clone, Default)]
pub struct Events(Arc<Mutex<Feed>>);

/// What a test has sent that the stand-in hasn't written yet, whether the stream has ended, and
/// whether a client closed a connection that the stand-in sent it on.
#[derive(Default)]
struct Feed {
    chunks: VecDeque<Chunk>,
    ended: bool,
    left: bool,
}

/// What a test sends through a stream.
pub(super) enum Chunk {
    /// The frame of the event `event`, with the `id` `id` where it has one, whose data holds the
    /// payload `data` ([`Events::frame`]).
    Frame {
        event: String,
        id: Option<String>,
        data: Value,
    },
    /// Bytes, which the stand-in sends as they are ([`Events::raw`]).
    Raw(Vec<u8>),
}

/// The feed, also after a test panicked while it held the lock: each change under the lock is one
/// push, one removal or one flag, so what the lock holds is whole.
fn locked(feed: &Mutex<Feed>) -> MutexGuard<'_, Feed> {
    feed.lock().unwrap_or_else(PoisonError::into_inner)
}

impl Events {
    /// A stream that has sent nothing yet.
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Sends the frame of the event `event`, with the `id` `id` where it has one, whose data holds
    /// `data` and a `trace_id`, as the API writes a frame: a line of `event:`, one of `id:`, one of
    /// `data:`, and an empty line. The `trace_id` of a frame of the stream's own, of an event whose
    /// name starts with `stream.`, as does each frame that the copy describes as the stream's
    /// rather than as an event (`stream.opened`, `stream.beat` and `stream.closed`), is the trace ID
    /// of the open that the stream answers ([`TRACE_ID`]), and that of an event is `null`, as the
    /// copy gives it of an event that no request of a signed-in user published.
    ///
    /// # Panics
    ///
    /// Panics where the copy's event catalog holds no such frame (TEST-04).
    pub fn frame(&self, event: &str, id: Option<&str>, data: &Value) {
        // A trace ID that an open gives the frame is a text, as `TRACE_ID` is.
        check(event, id, &payload(event, data, TRACE_ID));
        locked(&self.0).chunks.push_back(Chunk::Frame {
            event: event.to_owned(),
            id: id.map(str::to_owned),
            data: data.clone(),
        });
    }

    /// Sends `bytes` as they are, which the copy needn't document, for a test of what the client
    /// does with a stream that the contract doesn't document, which says so.
    pub fn raw(&self, bytes: &[u8]) {
        locked(&self.0).chunks.push_back(Chunk::Raw(bytes.to_vec()));
    }

    /// Ends the stream: the stand-in closes the connection once it has written what it holds.
    pub fn end(&self) {
        locked(&self.0).ended = true;
    }

    /// Waits until the client has closed a connection on which the stand-in answered it with this
    /// stream, before the stand-in closed it, as [`Events::end`] has it do.
    ///
    /// # Panics
    ///
    /// Panics where that doesn't happen within 20 seconds.
    pub fn wait_until_the_client_closes(&self) {
        wait_for(
            "the client closes the stream's connection",
            Duration::from_secs(20),
            || locked(&self.0).left.then_some(()),
        );
    }

    /// What the test sent next, once it sent it, or `None` where the stream has ended and nothing
    /// is left, where the client has closed `stream`, the connection that this is sent on, which
    /// this keeps for [`Events::wait_until_the_client_closes`], or where nothing came for
    /// [`QUIET`].
    fn next(&self, stream: &TcpStream) -> Option<Chunk> {
        try_for(QUIET, || {
            if has_left(stream) {
                self.leave();
                return Some(None);
            }
            let mut feed = locked(&self.0);
            match feed.chunks.pop_front() {
                Some(chunk) => Some(Some(chunk)),
                None => feed.ended.then_some(None),
            }
        })
        .flatten()
    }

    /// Keeps that a client has closed a connection that the stand-in sent this stream on.
    fn leave(&self) {
        locked(&self.0).left = true;
    }
}

/// Whether the client of `stream`, which sends nothing after its request, has closed the
/// connection, once the stand-in has read that request.
fn has_left(stream: &TcpStream) -> bool {
    let looked = stream
        .set_nonblocking(true)
        .and_then(|()| stream.peek(&mut [0]));
    // A write waits for the client to read.
    match stream.set_nonblocking(false).and(looked) {
        Ok(read) => read == 0,
        Err(error) => error.kind() != ErrorKind::WouldBlock,
    }
}

/// Whether the frame of `event` is one of the stream's own, as [`Events::frame`] says.
fn is_own(event: &str) -> bool {
    event.starts_with("stream.")
}

/// The data of the frame of `event`, of the payload `data`, whose `trace_id` is `trace_id` or
/// `null`, as [`Events::frame`] says.
fn payload(event: &str, data: &Value, trace_id: &str) -> Value {
    json!({ "data": data, "trace_id": is_own(event).then_some(trace_id) })
}

/// The text of the frame of `event`, with `id` where it has one, whose data is `payload`: a line
/// of `event:`, one of `id:`, one of `data:`, and an empty line.
fn text(event: &str, id: Option<&str>, payload: &Value) -> String {
    let mut text = format!("event: {event}\n");
    if let Some(id) = id {
        text.push_str(&format!("id: {id}\n"));
    }
    text.push_str(&format!("data: {payload}\n\n"));
    text
}

/// Checks the frame of `event`, with `id`, whose data is `payload`, against the copy's event
/// catalog: its schema of the event, the `id` that it requires or takes, and its data.
///
/// # Panics
///
/// Panics where the catalog holds no frame of `event`, where the frame requires an `id` that it
/// lacks or takes none of the form of `id`, and where `payload` is none that its data takes.
fn check(event: &str, id: Option<&str>, payload: &Value) {
    let catalog = copy::copy()
        .pointer("/components/schemas/Frame/oneOf")
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or_default();
    let schema = catalog
        .iter()
        .map(followed)
        .find(|schema| schema.get("x-event").and_then(Value::as_str) == Some(event))
        .unwrap_or_else(|| panic!("the copy's event catalog holds no frame `{event}`"));
    let requires_id = schema
        .get("required")
        .and_then(Value::as_array)
        .is_some_and(|required| required.contains(&json!("id")));
    match (id, schema.pointer("/properties/id")) {
        (None, _) if requires_id => panic!("the frame `{event}` requires an `id`"),
        (Some(id), Some(form)) => {
            if let Err(why) = conforms(form, &json!(id), &format!("the `id` of `{event}`")) {
                panic!("the copy documents no such frame: {why}");
            }
        }
        (Some(_), None) => panic!("the frame `{event}` takes no `id`"),
        (None, _) => {}
    }
    let data = schema
        .pointer("/properties/data/contentSchema")
        .unwrap_or_else(|| panic!("the copy gives the frame `{event}` no schema of its data"));
    if let Err(why) = conforms(data, payload, &format!("the data of `{event}`")) {
        panic!("the copy documents no such frame: {why}");
    }
}

/// Sends on `stream` the head of `reply`, with no `Content-Length`, and then what the test sends
/// through `events` as it comes, with `trace_id`, the trace ID of the open that the stream
/// answers, where [`Events::frame`] says, until [`Events::next`] gives nothing or a write fails.
pub(super) fn send(stream: &mut TcpStream, reply: &Reply, events: &Events, trace_id: &str) {
    let mut head = format!("HTTP/1.1 {} Reply\r\nConnection: close\r\n", reply.status);
    for (name, value) in &reply.headers {
        head.push_str(&format!("{name}: {value}\r\n"));
    }
    head.push_str("\r\n");
    if stream.write_all(head.as_bytes()).is_err() {
        events.leave();
        return;
    }
    while let Some(chunk) = events.next(stream) {
        let bytes = match chunk {
            Chunk::Frame { event, id, data } => {
                text(&event, id.as_deref(), &payload(&event, &data, trace_id)).into_bytes()
            }
            Chunk::Raw(bytes) => bytes,
        };
        // A client that is gone takes no more.
        if stream
            .write_all(&bytes)
            .and_then(|()| stream.flush())
            .is_err()
        {
            events.leave();
            return;
        }
    }
}

impl StandInApi {
    /// Each open of the stream that the stand-in took, in the order in which they came, which
    /// [`StandInApi::requests`] doesn't give.
    ///
    /// # Panics
    ///
    /// Panics as [`StandInApi::requests`] does.
    #[must_use]
    pub fn opens(&self) -> Vec<Received> {
        drop(self.requests());
        super::locked(&self.state).opens.clone()
    }

    /// Waits until the stand-in took `count` opens of the stream, and gives them.
    ///
    /// # Panics
    ///
    /// Panics where that doesn't happen within 20 seconds, and as [`StandInApi::opens`] does.
    #[must_use]
    pub fn wait_for_opens(&self, count: usize) -> Vec<Received> {
        wait_for(
            &format!("the stand-in API took {count} opens of the stream"),
            Duration::from_secs(20),
            || (super::locked(&self.state).opens.len() >= count).then_some(()),
        );
        self.opens()
    }
}
