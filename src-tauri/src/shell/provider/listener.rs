//! The listener on the loopback address to which a provider sends the person's browser back: it takes the
//! one request whose path and `state` are those of the attempt, and no other (SHELL-143, SHELL-144,
//! SEC-08).

use std::future::{Future, poll_fn};
use std::io::{self, ErrorKind};
use std::pin::pin;
use std::sync::Arc;
use std::task::Poll;

use html_escape::{encode_double_quoted_attribute, encode_text};
use httparse::{EMPTY_HEADER, Request, Status};
use subtle::ConstantTimeEq as _;
use tokio::io::{AsyncReadExt as _, AsyncWriteExt as _};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::mpsc::{self, Sender};
use tokio::task::JoinSet;
use url::form_urlencoded;

use super::BackPage;
use crate::shell::failure::FailureKind;

/// The most bytes of the head of a request that the listener reads, and the most headers.
const HEAD_BOUND: usize = 16 * 1024;
const HEADERS_BOUND: usize = 100;

/// The most connections that the listener holds at once: a browser opens some for which it has no
/// request yet, and every program on the device can open more.
const CONNECTIONS_BOUND: usize = 32;

/// The longest code that the API takes, in characters, as the copy's `ProviderSignInRequest` bounds
/// its `code`.
const LONGEST_CODE: usize = 2048;

/// What the provider answered.
#[derive(Debug, PartialEq)]
pub enum Answered {
    /// The code that the API takes.
    Code(String),
    /// The person said no there, the error `access_denied`.
    Cancelled,
    /// Another error, or neither one code nor one error.
    Refused,
}

/// What tells the answer of an attempt from every other request: its path and its `state`.
pub struct Expected {
    path: String,
    state: String,
}

impl Expected {
    /// The answer that comes on `path` with `state`.
    pub fn new(path: &str, state: String) -> Self {
        Self {
            path: path.to_owned(),
            state,
        }
    }

    /// What the request of `target` answers, or `None` where it is not the attempt's: where its path is
    /// another, and where it holds no `state`, more than one or another, which is compared in a time
    /// that doesn't say where it differs (SEC-13).
    fn read(&self, target: &str) -> Option<Answered> {
        // The path is held against the attempt's by its text: `Url` wrote that as the browser's request has it.
        let (path, query) = target.split_once('?').unwrap_or((target, ""));
        let values = |name: &str| -> Vec<String> {
            let pairs = form_urlencoded::parse(query.as_bytes()).filter(|(key, _)| key == name);
            pairs.map(|(_, value)| value.into_owned()).collect()
        };
        let states = values("state");
        let [state] = states.as_slice() else {
            return None;
        };
        let is_own: bool = state.as_bytes().ct_eq(self.state.as_bytes()).into();
        if path != self.path || !is_own {
            return None;
        }
        Some(
            match (values("code").as_slice(), values("error").as_slice()) {
                ([code], []) if (1..=LONGEST_CODE).contains(&code.chars().count()) => {
                    Answered::Code(code.clone())
                }
                ([], [error]) if error == "access_denied" => Answered::Cancelled,
                _ => Answered::Refused,
            },
        )
    }
}

/// The page that the browser shows in answer, of the words that the window gave, under the product's name
/// `product`, in the browser's own look, light or dark as the person has it.
pub fn written(product: &str, page: &BackPage) -> String {
    format!(
        "<!doctype html>\n<html lang=\"{}\">\n<meta charset=\"utf-8\">\n\
         <meta name=\"viewport\" content=\"width=device-width\">\n\
         <meta name=\"color-scheme\" content=\"light dark\">\n<title>{}</title>\n\
         <style>body {{ max-width: 28rem; margin: 20vh auto; padding: 0 1rem; text-align: center; \
         font-family: system-ui, sans-serif }}</style>\n<h1>{}</h1>\n<p>{}</p>\n</html>\n",
        encode_double_quoted_attribute(&page.language),
        encode_text(product),
        encode_text(&page.title),
        encode_text(&page.line),
    )
}

/// Takes connections on `listener` until one brings the request that is `expected`, which it answers with
/// the page `shows`, and gives what that answers. It answers another request of the method `GET` with
/// 404 and nothing else, and closes a connection that brings none.
///
/// # Errors
///
/// Fails, with the kind of the failure, where the system lets the listener take no more connections.
pub async fn answer(
    listener: TcpListener,
    expected: Expected,
    shows: String,
) -> Result<Answered, FailureKind> {
    let expected = Arc::new((expected, shows));
    let (tell, mut told) = mpsc::channel(1);
    // The connections end with this set, once the answer has come or nobody waits for it.
    let mut connections = JoinSet::new();
    loop {
        match either(listener.accept(), told.recv()).await {
            Came::Told(answered) => return Ok(answered),
            Came::Connection(Ok(stream)) => {
                while connections.try_join_next().is_some() {}
                if connections.len() < CONNECTIONS_BOUND {
                    connections.spawn(take(stream, Arc::clone(&expected), tell.clone()));
                }
            }
            // Another program can end its connection before the listener takes it, which ends no other.
            Came::Connection(Err(
                ErrorKind::ConnectionAborted | ErrorKind::ConnectionReset | ErrorKind::Interrupted,
            )) => {}
            Came::Connection(Err(kind)) => return Err(FailureKind::of(&kind)),
        }
    }
}

/// What comes next of a listener and of its connections.
enum Came {
    Connection(Result<TcpStream, ErrorKind>),
    Told(Answered),
}

/// What comes first of `accepted` and `told`, the second where both have.
async fn either(
    accepted: impl Future<Output = io::Result<(TcpStream, std::net::SocketAddr)>>,
    told: impl Future<Output = Option<Answered>>,
) -> Came {
    let (mut accepted, mut told) = (pin!(accepted), pin!(told));
    poll_fn(|context| {
        // The channel stays open while the listener holds its other end.
        if let Poll::Ready(Some(answered)) = told.as_mut().poll(context) {
            return Poll::Ready(Came::Told(answered));
        }
        let accepted = accepted.as_mut().poll(context);
        accepted.map(|accepted| {
            Came::Connection(
                accepted
                    .map(|(stream, _)| stream)
                    .map_err(|error| error.kind()),
            )
        })
    })
    .await
}

/// Reads the request that `stream` brings, answers it, and tells `tell` where it is the one that is
/// expected, once the browser has the page.
async fn take(mut stream: TcpStream, expected: Arc<(Expected, String)>, tell: Sender<Answered>) {
    let Some(target) = target(&mut stream).await else {
        return;
    };
    let (expected, shows) = expected.as_ref();
    let answered = expected.read(&target);
    let (status, body) = match answered {
        Some(_) => ("200 OK", shows.as_str()),
        None => ("404 Not Found", ""),
    };
    // What the provider answered counts also where the browser has gone, and takes no page.
    let _taken = respond(&mut stream, status, body).await;
    if let Some(answered) = answered {
        // Where another connection brought the same request before, the first counts.
        let _first = tell.try_send(answered);
    }
}

/// The target of the request that `stream` brings, its path and its query, once its head has come whole,
/// or `None` where it is no request of `GET`, where its head is longer than [`HEAD_BOUND`], and where
/// the connection ends before.
async fn target(stream: &mut TcpStream) -> Option<String> {
    let mut head = Vec::new();
    let mut part = [0; 4096];
    while head.len() < HEAD_BOUND {
        let room = part.len().min(HEAD_BOUND - head.len());
        let read = stream.read(part.get_mut(..room)?).await.ok()?;
        if read == 0 {
            return None;
        }
        head.extend_from_slice(part.get(..read)?);
        let mut headers = [EMPTY_HEADER; HEADERS_BOUND];
        let mut request = Request::new(&mut headers);
        if let Status::Complete(_) = request.parse(&head).ok()? {
            let is_get = request.method == Some("GET");
            return request.path.filter(|_| is_get).map(str::to_owned);
        }
    }
    None
}

/// Writes the answer of `status` whose page is `body` to `stream`, and ends it. No program keeps the page,
/// whose address holds the code, and it names that address to no other.
async fn respond(stream: &mut TcpStream, status: &str, body: &str) -> io::Result<()> {
    let answer = format!(
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\n\
         Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    stream.write_all(answer.as_bytes()).await?;
    stream.shutdown().await
}
