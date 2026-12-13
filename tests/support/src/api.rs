//! The stand-in API: it answers on a loopback address what a test tells it to, keeps each request
//! that it took, and checks both against the copy of the contract (TEST-03, TEST-04). A reply that
//! a test sets is checked when it is set, and a request when it comes: [`StandInApi::requests`],
//! and the stand-in's end with its test, fail the test where a request is none that the copy
//! takes, or none that the stand-in can read. It keeps the opens of the stream, which the shell
//! sends by itself while it keeps a session's tokens, apart from the other requests
//! ([`StandInApi::opens`]).

mod copy;
mod events;
mod formats;
mod request;
#[cfg(test)]
mod tests;
mod trace;

use std::collections::BTreeMap;
use std::io::{Read, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

use serde_json::{Value, json};

pub use events::{Events, OPEN};
pub use request::Received;

use crate::{try_for, wait_for};
use trace::traced;
pub use trace::{SPAN_ID, TRACE_ID};

/// What the stand-in answers a request of an operation.
#[derive(Clone)]
pub struct Reply {
    status: u16,
    headers: Vec<(String, String)>,
    body: Vec<u8>,
    silent: bool,
    closed: bool,
    /// Where the stand-in sends only the head and the first half of the body, what it does after
    /// them.
    cut: Option<Cut>,
    /// Whether the stand-in checks the reply against the copy when a test sets it.
    checked: bool,
    /// Whether the stand-in holds the reply until a release lets it go ([`StandInApi::release`]).
    held: bool,
    /// The stream whose frames the stand-in sends after the reply's head, where the reply is the
    /// stream's ([`Reply::events`]).
    events: Option<Events>,
    /// Whether the reply continues the trace of the request's `traceparent` ([`TRACE_ID`]), which
    /// each reply does but one that [`Reply::untraced`] gives.
    continues: bool,
    /// The problem of a reply of [`Reply::problem`] to which the test gives no `trace_id`, whose
    /// `trace_id` the stand-in makes the request's trace ID ([`TRACE_ID`]) as it answers.
    problem: Option<Value>,
}

/// What the stand-in does after the first half of a reply's body, where it sends no more of it.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Cut {
    /// It keeps the connection open until the client closes it.
    Stalls,
    /// It closes the connection.
    Closes,
}

impl Reply {
    /// An answer of `status` whose body is `body`, of `application/json`, which the copy must
    /// document for the operation that it answers.
    #[must_use]
    pub fn json(status: u16, body: &Value) -> Self {
        Self::of(status, "application/json", body.to_string().into_bytes())
    }

    /// An answer of `status` with no body, which the copy must document for the operation.
    #[must_use]
    pub fn empty(status: u16) -> Self {
        Self {
            headers: traced(),
            ..Self::of(status, "", Vec::new())
        }
    }

    /// An answer of `status` whose body is `body`, of `application/json`, with spaces after it to
    /// `length` bytes, which the copy must document for the operation that it answers.
    #[must_use]
    pub fn padded(status: u16, body: &Value, length: usize) -> Self {
        let mut bytes = body.to_string().into_bytes();
        bytes.resize(length.max(bytes.len()), b' ');
        Self::of(status, "application/json", bytes)
    }

    /// A problem of `status` and `code`, [`problem_body`] with `more` among its fields, where a
    /// field of `more` takes the place of the problem's own of its name, which the copy must
    /// document for the operation. Where `more` holds no `trace_id`, the problem's is the trace ID
    /// of the request that it answers ([`TRACE_ID`]).
    #[must_use]
    pub fn problem(status: u16, code: &str, more: &Value) -> Self {
        let mut problem = problem_body(status, code);
        if let (Some(problem), Some(more)) = (problem.as_object_mut(), more.as_object()) {
            problem.extend(more.clone());
        }
        let body = problem.to_string().into_bytes();
        Self {
            problem: more.get("trace_id").is_none().then_some(problem),
            ..Self::of(status, "application/problem+json", body)
        }
    }

    /// An answer of `status` whose body is `body`, of the media type `media`, which the copy need
    /// not document: only a test of what the client does with an answer that the contract doesn't
    /// document gives one, and its name says so (TEST-04).
    #[must_use]
    pub fn undocumented(status: u16, media: &str, body: Vec<u8>) -> Self {
        Self {
            checked: false,
            ..Self::of(status, media, body)
        }
    }

    /// No answer: the stand-in keeps the connection open until the client closes it.
    #[must_use]
    pub fn silent() -> Self {
        Self {
            silent: true,
            ..Self::empty(200)
        }
    }

    /// No answer: the stand-in takes the request, and closes the connection.
    #[must_use]
    pub fn closed() -> Self {
        Self {
            closed: true,
            ..Self::empty(200)
        }
    }

    /// The reply's head, with the `Content-Length` of its whole body, and the first half of its
    /// body, after which the stand-in sends no more of it and keeps the connection open until the
    /// client closes it.
    #[must_use]
    pub fn stalled_in_body(self) -> Self {
        Self {
            cut: Some(Cut::Stalls),
            ..self
        }
    }

    /// The reply's head, with the `Content-Length` of its whole body, and the first half of its
    /// body, after which the stand-in closes the connection.
    #[must_use]
    pub fn closed_in_body(self) -> Self {
        Self {
            cut: Some(Cut::Closes),
            ..self
        }
    }

    /// The reply, which the stand-in sends once a release lets it go ([`StandInApi::release`]), and
    /// not before: it takes the request when it comes, as it takes any.
    #[must_use]
    pub fn held(self) -> Self {
        Self { held: true, ..self }
    }

    /// The reply without its `Server-Timing`, and continuing no trace of the request's: the
    /// `trace_id` of its problem, where it is one of [`Reply::problem`] to which the test gives
    /// none, and of each frame of the stream's own, is [`TRACE_ID`]. A `Server-Timing` that the
    /// test gives it is the reply's.
    #[must_use]
    pub fn untraced(mut self) -> Self {
        self.headers.retain(|(name, _)| name != "Server-Timing");
        self.continues = false;
        self
    }

    /// The answer of 200 of the stream, `text/event-stream`, after whose head the stand-in sends
    /// the frames that the test sends through `events`, and keeps the connection open until the
    /// test ends `events` ([`Events::end`]) and the stand-in has sent what came through it, or
    /// until the stand-in has had nothing to send for 30 seconds.
    #[must_use]
    pub fn events(events: &Events) -> Self {
        let mut reply = Self::of(200, "text/event-stream", Vec::new());
        reply.events = Some(events.clone());
        reply
    }

    /// The reply with the header `name` of the value `value` beside its own.
    #[must_use]
    pub fn header(mut self, name: &str, value: &str) -> Self {
        self.headers.push((name.to_owned(), value.to_owned()));
        self
    }

    /// The reply without its headers named `name`, such as its `Date`.
    #[must_use]
    pub fn without(mut self, name: &str) -> Self {
        self.headers
            .retain(|(header, _)| !header.eq_ignore_ascii_case(name));
        self
    }

    fn of(status: u16, media: &str, body: Vec<u8>) -> Self {
        let mut headers = traced();
        headers.push(("Content-Type".to_owned(), media.to_owned()));
        Self {
            status,
            headers,
            body,
            silent: false,
            closed: false,
            cut: None,
            checked: true,
            held: false,
            events: None,
            continues: true,
            problem: None,
        }
    }
}

/// A problem of `status` and `code`, with [`TRACE_ID`], as the copy's `Problem` describes one: the
/// body of [`Reply::problem`], which gives the trace ID of the request that it answers in its
/// place, as [`Reply::problem`] says, and of a reply of [`Reply::undocumented`] that a test gives
/// as a problem, which the stand-in sends as the test gives it.
#[must_use]
pub fn problem_body(status: u16, code: &str) -> Value {
    json!({
        "type": format!("/problems/{code}"),
        "title": "A title.",
        "status": status,
        "code": code,
        "detail": "A detail.",
        "trace_id": TRACE_ID,
    })
}

/// How long the stand-in holds a reply that no release lets go ([`Reply::held`]).
const HELD: Duration = Duration::from_secs(20);

/// The stand-in API, on a loopback address, until it is dropped.
pub struct StandInApi {
    address: SocketAddr,
    state: Arc<Mutex<State>>,
}

#[derive(Default)]
struct State {
    /// What each operation is answered, by its name: the next request with the first reply, and
    /// each after it with the next, but for the last, which answers each request from then on.
    replies: BTreeMap<String, Vec<Reply>>,
    /// Each request that came, other than an open of the stream, in the order in which they came.
    received: Vec<Received>,
    /// Each open of the stream that came, in the order in which they came.
    opens: Vec<Received>,
    /// How many releases ([`StandInApi::release`]) no held reply has taken yet.
    released: usize,
    /// Why each request that the copy doesn't take is none that it takes, or that the stand-in
    /// can't read is none that it reads.
    refused: Vec<String>,
}

/// The stand-in's state, also after a thread panicked while it held the lock, as
/// [`StandInApi::requests`] does where a request was refused: each change under the lock is one
/// insert into `replies`, one removal of the first reply of a list of `replies`, one push onto
/// `received`, `opens` or `refused`, or one step of `released` up or down, and no field's value
/// depends on another's, so what the lock holds is whole.
fn locked(state: &Mutex<State>) -> MutexGuard<'_, State> {
    state.lock().unwrap_or_else(PoisonError::into_inner)
}

impl StandInApi {
    /// Starts a stand-in on a port that the system picks, which answers no operation until a test
    /// sets what it answers.
    ///
    /// # Panics
    ///
    /// Panics where the system gives no loopback port.
    #[must_use]
    pub fn start() -> Self {
        let listener =
            TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).expect("a loopback port is free");
        let address = listener
            .local_addr()
            .expect("a bound listener has an address");
        let state = Arc::new(Mutex::new(State::default()));
        thread::spawn({
            let state = Arc::clone(&state);
            move || {
                for stream in listener.incoming().flatten() {
                    let state = Arc::clone(&state);
                    thread::spawn(move || answer(stream, &state));
                }
            }
        });
        Self { address, state }
    }

    /// The address of the stand-in, which a build's settings name as the API's.
    #[must_use]
    pub fn address(&self) -> String {
        format!("http://{}", self.address)
    }

    /// Answers each request of `operation`, by its method and its path as the copy names it, with
    /// `reply`, from here on.
    ///
    /// # Panics
    ///
    /// Panics where the copy names no such operation, and where it documents no such answer of
    /// it, but for a reply of [`Reply::undocumented`], [`Reply::silent`] or [`Reply::closed`],
    /// and one that [`Reply::stalled_in_body`] or [`Reply::closed_in_body`] gives.
    pub fn reply(&self, operation: &str, reply: Reply) {
        self.replies(operation, vec![reply]);
    }

    /// Answers the next requests of `operation` with `replies`, one each, in their order, and
    /// each request after them with the last, from here on.
    ///
    /// # Panics
    ///
    /// Panics where `replies` is empty, and where [`StandInApi::reply`] would panic for one of
    /// them.
    pub fn replies(&self, operation: &str, replies: Vec<Reply>) {
        assert!(!replies.is_empty(), "the stand-in answers with a reply");
        for reply in &replies {
            request::check_reply(operation, reply);
        }
        locked(&self.state)
            .replies
            .insert(operation.to_owned(), replies);
    }

    /// Each request that the stand-in took, other than an open of the stream
    /// ([`StandInApi::opens`]), in the order in which they came.
    ///
    /// # Panics
    ///
    /// Panics where a request is none that the copy takes, or none that the stand-in can read,
    /// with why (TEST-04).
    #[must_use]
    pub fn requests(&self) -> Vec<Received> {
        let state = locked(&self.state);
        assert!(
            state.refused.is_empty(),
            "the copy of the contract takes no such request: {:?}",
            state.refused
        );
        state.received.clone()
    }

    /// Lets the stand-in send one reply that it holds ([`Reply::held`]): any one of them where it
    /// holds several, and the next that it holds where it holds none.
    pub fn release(&self) {
        locked(&self.state).released += 1;
    }

    /// Waits until the stand-in took `count` requests other than opens of the stream, and gives
    /// them, as [`StandInApi::requests`] does.
    ///
    /// # Panics
    ///
    /// Panics where that doesn't happen within 20 seconds.
    #[must_use]
    pub fn wait_for_requests(&self, count: usize) -> Vec<Received> {
        wait_for(
            &format!("the stand-in API took {count} requests other than opens of the stream"),
            Duration::from_secs(20),
            || (locked(&self.state).received.len() >= count).then_some(()),
        );
        self.requests()
    }
}

impl Drop for StandInApi {
    /// Fails the test where a request that the stand-in took is none that the copy takes, or none
    /// that the stand-in can read, unless the test fails already.
    fn drop(&mut self) {
        if !thread::panicking() {
            let refused = locked(&self.state).refused.clone();
            assert!(
                refused.is_empty(),
                "the copy of the contract takes no such request: {refused:?}"
            );
        }
    }
}

/// Keeps `received`, an open of the stream apart from the other requests, and gives its reply: of a
/// request that the copy takes, the reply that the test set for its operation, or where it set
/// none, a stream that sends nothing for an open of the stream and 501 with no body otherwise, and
/// 501 with no body of a request that the copy doesn't take, whose refusal it keeps.
fn reply_to(received: Received, state: &Mutex<State>) -> Reply {
    let checked = request::check(&received);
    let is_open = checked.as_deref() == Ok(events::OPEN);
    let mut state = locked(state);
    if is_open {
        state.opens.push(received);
    } else {
        state.received.push(received);
    }
    let reply = match checked {
        Ok(operation) => state.replies.get_mut(&operation).and_then(|replies| {
            if replies.len() > 1 {
                Some(replies.remove(0))
            } else {
                replies.first().cloned()
            }
        }),
        Err(why) => {
            state.refused.push(why);
            None
        }
    };
    reply.unwrap_or_else(|| {
        if is_open {
            Reply::events(&Events::new())
        } else {
            Reply::empty(501)
        }
    })
}

/// Takes the request on `stream`, keeps it, and answers it as the stand-in's state says, with the
/// reply that [`reply_to`] gives, which gives the request's trace ID as [`TRACE_ID`] says. Of a
/// reply that [`Reply::stalled_in_body`] or [`Reply::closed_in_body`] gives, it sends the head and
/// the first half of the body. A connection that ends or fails before its first byte holds no
/// request, and one whose bytes are no whole request of HTTP/1.1 that [`request::read`] reads is
/// refused, and answered with nothing.
fn answer(mut stream: TcpStream, state: &Mutex<State>) {
    if !stream.peek(&mut [0]).is_ok_and(|read| read > 0) {
        return;
    }
    let Some(received) = request::read(&mut stream) else {
        locked(state)
            .refused
            .push("bytes that are no whole request of HTTP/1.1".to_owned());
        return;
    };
    let traceparent = received.header("traceparent").map(str::to_owned);
    let mut reply = reply_to(received, state);
    let trace_id = trace::trace(&mut reply, traceparent.as_deref());
    if reply.held {
        // A held reply that no release lets go within the bound is never sent, and the stand-in
        // closes the connection.
        let released = try_for(HELD, || {
            let mut state = locked(state);
            (state.released > 0).then(|| state.released -= 1)
        });
        if released.is_none() {
            return;
        }
    }
    if reply.closed {
        return;
    }
    if let Some(events) = &reply.events {
        events::send(&mut stream, &reply, events, trace_id);
        return;
    }
    if reply.silent {
        // The connection stays open while the stand-in keeps the stream, which it reads until
        // the client closes it.
        let mut rest = Vec::new();
        drop(stream.read_to_end(&mut rest));
        return;
    }
    let mut head = format!(
        "HTTP/1.1 {} Reply\r\nContent-Length: {}\r\nConnection: close\r\n",
        reply.status,
        reply.body.len()
    );
    for (name, value) in &reply.headers {
        head.push_str(&format!("{name}: {value}\r\n"));
    }
    head.push_str("\r\n");
    let body = match reply.cut {
        Some(_) => &reply.body[..reply.body.len() / 2],
        None => &reply.body[..],
    };
    // A client that is gone takes no answer.
    drop(
        stream
            .write_all(head.as_bytes())
            .and_then(|()| stream.write_all(body)),
    );
    if reply.cut == Some(Cut::Stalls) {
        // The connection stays open while the stand-in keeps the stream, which it reads until
        // the client closes it.
        let mut rest = Vec::new();
        drop(stream.read_to_end(&mut rest));
    }
}
