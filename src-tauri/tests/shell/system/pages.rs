//! The system's opener: the browser that it gives an address to.

use std::io::{Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::time::Duration;

use client::{Device, SystemDevice};
use test_support::wait_for;

/// How long the system's browser has to start and to ask for the page. On CI's runners Safari took
/// up to 15.5 seconds.
const BROWSER_START: Duration = Duration::from_secs(60);

/// The path of the page.
const PATH: &str = "/client-device-test";

/// What the person at the device reads in the browser that the test opened.
const PAGE: &str = "A test of the app opened this page, and it can be closed.\n";

/// A connection of the browser's, and what it sent so far.
struct Connection {
    stream: TcpStream,
    sent: Vec<u8>,
}

impl Connection {
    /// The first line of the request, once the connection sent it whole.
    fn request_line(&mut self) -> Option<String> {
        let mut part = [0; 1_024];
        while let Ok(read @ 1..) = self.stream.read(&mut part) {
            self.sent.extend_from_slice(&part[..read]);
        }
        let end = self.sent.iter().position(|byte| *byte == b'\r')?;
        Some(String::from_utf8_lossy(&self.sent[..end]).into_owned())
    }
}

#[test]
#[ignore = "it opens a page in the system's browser: `just device-test` runs it"]
fn shell_072_the_systems_browser_asks_for_the_page_whose_address_the_opener_took() {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).expect("a loopback port is free");
    listener
        .set_nonblocking(true)
        .expect("the listener takes the setting");
    let address = listener.local_addr().expect("the listener has an address");
    let page = format!("http://{address}{PATH}")
        .parse()
        .expect("the address is one");

    let opened = SystemDevice::default().open_page(&page);

    assert_eq!(opened, Ok(()));
    // A browser may open a connection before it has a request for it, and may ask for more than
    // the page, such as its icon.
    let mut connections: Vec<Connection> = Vec::new();
    let asked_for = format!("GET {PATH} HTTP/1.1");
    let mut page = wait_for("the browser asks for the page", BROWSER_START, || {
        while let Ok((stream, _)) = listener.accept() {
            stream
                .set_nonblocking(true)
                .expect("the connection takes the setting");
            connections.push(Connection {
                stream,
                sent: Vec::new(),
            });
        }
        let asking = connections
            .iter_mut()
            .position(|connection| connection.request_line().as_ref() == Some(&asked_for))?;
        Some(connections.swap_remove(asking).stream)
    });
    write!(
        page,
        "HTTP/1.1 200 OK\r\ncontent-type: text/plain\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{PAGE}",
        PAGE.len()
    )
    .expect("the browser takes the page");
}
