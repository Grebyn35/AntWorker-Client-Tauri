//! The stand-in for the place that serves updates: it answers on a loopback address what a test
//! tells it to, and counts what it was asked (TEST-03).

use std::io::{BufRead, BufReader, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream};
use std::sync::{Arc, Condvar, Mutex, MutexGuard, PoisonError};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use crate::{listens, wait_for};

/// The path of the file that names the newest version.
const NEWEST_PATH: &str = "/latest.json";

/// The path of the package that the file names.
const PACKAGE_PATH: &str = "/package";

/// The name by which a release's file names the system and the chip that this test runs on.
fn target() -> String {
    let os = match std::env::consts::OS {
        "macos" => "darwin",
        other => other,
    };
    format!("{os}-{}", std::env::consts::ARCH)
}

/// What the place answers when it is asked for the newest version.
#[derive(Clone)]
pub enum Offer {
    /// A status with no body, such as 204 where nothing is newer, or 500.
    Status(u16),
    /// A release.
    Release {
        /// The version that the place names as the newest.
        version: String,
        /// The bytes that the place serves as the version's package.
        package: Vec<u8>,
        /// The package's signature, as a release's file names it.
        signature: String,
    },
    /// A release that the place names, and whose package it doesn't have.
    Announced {
        /// The version that the place names as the newest.
        version: String,
        /// The signature that the place names for the package.
        signature: String,
    },
    /// A body that is given as it is, with the status 200.
    Body(String),
}

/// A place that serves updates, on a loopback address, until it is dropped, once which its port is
/// free. Its drop fails the test where a connection that came couldn't be taken, unless the test fails already.
pub struct UpdatePlace {
    address: SocketAddr,
    state: Arc<Mutex<State>>,
    gate: Arc<Gate>,
    /// The thread that listens on the port, until the drop has waited for its end.
    listens: Option<JoinHandle<()>>,
}

/// Whether the place holds the package back, and what wakes an answer that waits for it.
#[derive(Default)]
struct Gate {
    held: Mutex<bool>,
    opened: Condvar,
}

impl Gate {
    /// Whether the package is held, also after a test panicked while it held the lock: each
    /// change under the lock is one assignment, so what the lock holds is whole.
    fn held(&self) -> MutexGuard<'_, bool> {
        self.held.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn set(&self, held: bool) {
        *self.held() = held;
        self.opened.notify_all();
    }

    /// Returns once the package is not held, with what the lock holds read as [`Gate::held`]
    /// says.
    fn wait_until_open(&self) {
        let mut held = self.held();
        while *held {
            held = self
                .opened
                .wait(held)
                .unwrap_or_else(PoisonError::into_inner);
        }
    }
}

struct State {
    offer: Offer,
    /// The path of each request that the place read, in the order in which they came, each from
    /// before its answer.
    asked: Vec<String>,
    closed: bool,
    /// Why each connection that came couldn't be taken.
    failed: Vec<String>,
}

/// The place's state, also after a test panicked while it held the lock: each change under the
/// lock is one push or one assignment, so what the lock holds is whole.
fn locked(state: &Mutex<State>) -> MutexGuard<'_, State> {
    state.lock().unwrap_or_else(PoisonError::into_inner)
}

impl UpdatePlace {
    /// Starts a place on a port that the system picks, which answers 204 until it is told
    /// otherwise.
    ///
    /// # Panics
    ///
    /// Panics where the system gives no loopback port.
    #[must_use]
    pub fn start() -> Self {
        Self::start_on(0)
    }

    /// Starts a place on `port`.
    ///
    /// # Panics
    ///
    /// Panics where the port is taken.
    #[must_use]
    pub fn start_on(port: u16) -> Self {
        let listener =
            TcpListener::bind((Ipv4Addr::LOCALHOST, port)).expect("a loopback port is free");
        let address = listener
            .local_addr()
            .expect("a bound listener has an address");
        let state = Arc::new(Mutex::new(State {
            offer: Offer::Status(204),
            asked: Vec::new(),
            closed: false,
            failed: Vec::new(),
        }));
        let gate = Arc::new(Gate::default());
        let listens = thread::spawn({
            let state = Arc::clone(&state);
            let gate = Arc::clone(&gate);
            move || {
                for stream in listener.incoming() {
                    if locked(&state).closed {
                        break;
                    }
                    match stream {
                        Ok(stream) => {
                            let state = Arc::clone(&state);
                            let gate = Arc::clone(&gate);
                            thread::spawn(move || answer(stream, address, &state, &gate));
                        }
                        Err(error) => locked(&state).failed.push(format!(
                            "a connection that the place couldn't take: {}",
                            error.kind()
                        )),
                    }
                }
            }
        });
        Self {
            address,
            state,
            gate,
            listens: Some(listens),
        }
    }

    /// The place's address, with no path.
    #[must_use]
    pub fn address(&self) -> String {
        format!("http://{}", self.address)
    }

    /// The loopback port that the place answers on.
    #[must_use]
    pub const fn port(&self) -> u16 {
        self.address.port()
    }

    /// The address that a build asks for the newest version.
    #[must_use]
    pub fn endpoint(&self) -> String {
        format!("{}{NEWEST_PATH}", self.address())
    }

    /// Sets what the place answers from here on.
    pub fn offer(&self, offer: Offer) {
        locked(&self.state).offer = offer;
    }

    /// Holds back the answer to each request for the package, from here on, until
    /// [`UpdatePlace::let_package_go`]: the request is counted, and its download doesn't end.
    pub fn hold_package(&self) {
        self.gate.set(true);
    }

    /// Answers each request for the package that waits, and each one after it.
    pub fn let_package_go(&self) {
        self.gate.set(false);
    }

    /// How many times the place was asked for the newest version.
    #[must_use]
    pub fn asked_for_newest(&self) -> usize {
        self.asked(NEWEST_PATH)
    }

    /// How many times the place was asked for the package.
    #[must_use]
    pub fn asked_for_package(&self) -> usize {
        self.asked(PACKAGE_PATH)
    }

    /// Waits until the place was asked for the newest version `times` times.
    ///
    /// # Panics
    ///
    /// Panics where that doesn't happen within 20 seconds.
    pub fn wait_until_asked_for_newest(&self, times: usize) {
        wait_for(
            &format!("the place was asked for the newest version {times} times"),
            Duration::from_secs(20),
            || (self.asked_for_newest() >= times).then_some(()),
        );
    }

    /// How many requests came to the place, whatever they asked for, each counted before its answer.
    #[must_use]
    pub fn asked_at_all(&self) -> usize {
        locked(&self.state).asked.len()
    }

    fn asked(&self, path: &str) -> usize {
        locked(&self.state)
            .asked
            .iter()
            .filter(|asked| asked.as_str() == path)
            .count()
    }
}

impl Drop for UpdatePlace {
    fn drop(&mut self) {
        let failed = {
            let mut state = locked(&self.state);
            state.closed = true;
            state.failed.clone()
        };
        self.gate.set(false);
        listens::wake_and_wait(self.address, self.listens.take());
        if !thread::panicking() {
            assert!(
                failed.is_empty(),
                "the place that serves updates failed: {failed:?}"
            );
        }
    }
}

/// Reads one request from `stream`, and answers it.
fn answer(stream: TcpStream, address: SocketAddr, state: &Mutex<State>, gate: &Gate) {
    let mut reader = BufReader::new(stream);
    let mut first = String::new();
    if reader.read_line(&mut first).is_err() {
        return;
    }
    let Some(path) = first.split(' ').nth(1).map(str::to_owned) else {
        return;
    };
    // The headers end at an empty line. A request for an update has no body.
    loop {
        let mut header = String::new();
        match reader.read_line(&mut header) {
            Ok(read) if read > 2 => {}
            _ => break,
        }
    }
    let offer = {
        let mut state = locked(state);
        state.asked.push(path.clone());
        state.offer.clone()
    };
    let (status, kind, body) = match (path.as_str(), offer) {
        (NEWEST_PATH, Offer::Status(status)) => (status, "text/plain", Vec::new()),
        (NEWEST_PATH, Offer::Body(body)) => (200, "application/json", body.into_bytes()),
        (
            NEWEST_PATH,
            Offer::Release {
                version, signature, ..
            }
            | Offer::Announced { version, signature },
        ) => {
            let release = serde_json::json!({
                "version": version,
                "platforms": {
                    target(): { "url": format!("http://{address}{PACKAGE_PATH}"), "signature": signature },
                },
            });
            (200, "application/json", release.to_string().into_bytes())
        }
        (PACKAGE_PATH, Offer::Release { package, .. }) => {
            gate.wait_until_open();
            (200, "application/octet-stream", package)
        }
        _ => (404, "text/plain", Vec::new()),
    };
    let head = format!(
        "HTTP/1.1 {status} Answer\r\nContent-Type: {kind}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let mut stream = reader.into_inner();
    // A client that has gone takes no answer, and the test that waits for it says so.
    if stream.write_all(head.as_bytes()).is_ok() && stream.write_all(&body).is_ok() {
        drop(stream.flush());
    }
}
