//! What the stand-in API does with a connection that it took: it reads the request, keeps it, and
//! sends the reply that the test set, as the stand-in's state says.

use std::io::{Read, Write};
use std::net::TcpStream;
use std::sync::Mutex;

use super::{Cut, Events, HELD, Received, Reply, State, copy, events, locked, request, trace};
use crate::try_for;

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

/// Whether the next reply to the operation of `received` is one of [`Reply::before_the_body`].
fn is_answered_early(received: &Received, state: &Mutex<State>) -> bool {
    let sent = copy::operation(&received.method, &received.path);
    sent.is_some_and(|(operation, _)| {
        let state = locked(state);
        let next = state
            .replies
            .get(&operation.name)
            .and_then(|replies| replies.first());
        next.is_some_and(|reply| reply.before_the_body)
    })
}

/// Takes the request on `stream`, keeps it, and answers it as the stand-in's state says, with the
/// reply that [`reply_to`] gives, which gives the request's trace ID as [`TRACE_ID`](super::TRACE_ID) says. Of a
/// reply that [`Reply::stalled_in_body`] or [`Reply::closed_in_body`] gives, it sends the head and
/// the first half of the body. A connection that ends or fails before its first byte holds no
/// request, and one whose bytes are no whole request of HTTP/1.1 that [`request::read`] reads is
/// refused, and answered with nothing.
pub fn answer(mut stream: TcpStream, state: &Mutex<State>) {
    if !stream.peek(&mut [0]).is_ok_and(|read| read > 0) {
        return;
    }
    let read = request::read(&mut stream, |head| is_answered_early(head, state));
    let Some(received) = read else {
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
