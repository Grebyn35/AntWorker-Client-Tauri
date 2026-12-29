//! What the shell tests of a provider's page share: a provider as the capabilities list one, the attempt
//! to sign in through it, whose command a thread waits for, and the browser that the provider sends back,
//! in whose place the test asks the listener.

use std::collections::BTreeMap;
use std::io::{Read, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use serde_json::{Value, json};
use tauri::Url;
use test_support::Reply;

use super::app::{Started, joined, wait_for};
use super::command::command_in;
use super::telemetry::{CAPABILITIES, capabilities};

/// How long the shell waits for a provider's answer.
pub const ANSWERED_WITHIN: Duration = Duration::from_secs(600);

/// The endpoint of [`provider`], and the path at which its answer comes back.
pub const ENDPOINT: &str = "https://provider.example/authorize";
pub const BACK_AT: &str = "/callback";

/// A loopback port that nothing listens on: the system gave it to a listener, which is gone.
pub fn free_port() -> u16 {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).expect("a loopback port is free");
    let address = listener.local_addr().expect("a listener has an address");
    address.port()
}

/// The address at which the answer comes back on `port`.
pub fn back_on(port: u16) -> String {
    format!("http://127.0.0.1:{port}{BACK_AT}")
}

/// The provider `github`, as the capabilities list one, whose endpoint is `endpoint`, and whose client
/// `desktop` lists `uris`.
pub fn provider(endpoint: &str, uris: &[String]) -> Value {
    json!({
        "provider": "github",
        "name": "GitHub",
        "authorization_endpoint": endpoint,
        "scopes": ["read:user", "user:email"],
        "clients": [{ "client_id": "desktop", "redirect_uris": uris }],
    })
}

/// Has the app of `started` read the capabilities of a deployment that lists `providers`.
pub fn list_providers(started: &Started, providers: &[Value]) {
    let mut listed = capabilities(None, &Value::Null);
    listed["sign_in_providers"] = json!(providers);
    started.api.reply(CAPABILITIES, Reply::json(200, &listed));
    started
        .send(json!({ "operation": CAPABILITIES }))
        .expect("the capabilities are read");
}

/// The input of `continue_with` for the provider `github`, with the page's words `title` and `line`.
pub fn asks(title: &str, line: &str) -> Value {
    json!({
        "provider": "github",
        "page": { "language": "en", "title": title, "line": line },
    })
}

/// An attempt that is under way: the address that the shell gave the browser, and the thread that waits
/// for the end of its command.
///
/// A test that begins one waits for its end, by [`Attempt::ended`]: the thread that waits for a command
/// that doesn't end panics at its bound, and a panic is a line of the log of each app that then runs,
/// other tests' among them (SHELL-008).
#[must_use = "the thread that waits for an attempt panics where nothing ends the attempt"]
pub struct Attempt {
    pub page: Url,
    ends: JoinHandle<Result<Value, Value>>,
}

impl Attempt {
    /// The values of the parameters of the page's query, by their names.
    pub fn asked(&self) -> BTreeMap<String, String> {
        self.page.query_pairs().into_owned().collect()
    }

    /// The `state` of the attempt.
    pub fn state(&self) -> String {
        self.asked()["state"].clone()
    }

    /// What the command gave the window, once it has ended.
    pub fn ended(self) -> Result<Value, Value> {
        joined("the attempt ends", self.ends)
    }

    /// Whether the command has ended.
    pub fn has_ended(&self) -> bool {
        self.ends.is_finished()
    }
}

/// Sends `continue_with` on a thread of its own, and gives the thread.
pub fn continue_aside(started: &Started, input: Value) -> JoinHandle<Result<Value, Value>> {
    let window = started.window();
    thread::spawn(move || command_in(&window, "plugin:shell|continue_with", input))
}

/// Begins an attempt with `input`, and waits until the shell has opened its page, and waits for its
/// answer.
pub fn begun_with(started: &Started, input: Value) -> Attempt {
    let before = started.device.opened().len();
    let ends = continue_aside(started, input);
    let page = wait_for("the provider's page opens", || {
        started.device.opened().get(before).cloned()
    });
    started.device.wait_until_shell_waits_for(ANSWERED_WITHIN);
    Attempt {
        page: page.parse().expect("the page has an address"),
        ends,
    }
}

/// Begins an attempt, as [`begun_with`] does.
pub fn begun(started: &Started) -> Attempt {
    begun_with(
        started,
        asks("Go back to the app", "You can close this page."),
    )
}

/// Begins an attempt whose answer comes back on a free port, which it gives.
pub fn begun_on_a_port(started: &Started) -> (u16, Attempt) {
    let port = free_port();
    list_providers(started, &[provider(ENDPOINT, &[back_on(port)])]);
    (port, begun(started))
}

/// A connection to the listener on `port`, on which nothing came yet.
pub fn connected(port: u16) -> TcpStream {
    let stream = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).expect("the shell listens");
    stream
        .set_read_timeout(Some(Duration::from_secs(20)))
        .expect("the connection takes the setting");
    stream
}

/// Sends `request` on `stream`, and gives what came back until its end, which is nothing where the shell
/// closed the connection.
pub fn exchanged(mut stream: TcpStream, request: &str) -> String {
    // The shell may close a connection before it has read all that came on it.
    drop(stream.write_all(request.as_bytes()));
    let mut answer = Vec::new();
    drop(stream.read_to_end(&mut answer));
    String::from_utf8(answer).expect("the answer is text")
}

/// The answer to a request of `GET` for `target` on `port`, as a browser sends one.
pub fn got(port: u16, target: &str) -> String {
    let request = format!(
        "GET {target} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nAccept: text/html\r\nConnection: keep-alive\r\n\r\n"
    );
    exchanged(connected(port), &request)
}

/// Waits until nothing listens on `port`.
pub fn wait_until_nothing_listens(port: u16) {
    let address = SocketAddr::from((Ipv4Addr::LOCALHOST, port));
    wait_for("the shell stops listening", || {
        TcpStream::connect(address).is_err().then_some(())
    });
}
