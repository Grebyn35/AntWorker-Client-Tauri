//! The end of a stand-in that listens on a loopback port.

use std::net::{SocketAddr, TcpStream};
use std::thread::JoinHandle;

/// Wakes the thread `listens`, which takes the connections of `address` and ends at the first that
/// comes once its stand-in is closed, and waits until it has ended, so that the port is free for the
/// next stand-in that a test starts on it (TEST-05).
pub fn wake_and_wait(address: SocketAddr, listens: Option<JoinHandle<()>>) {
    // Where no connection is taken, the thread has ended already, and its port is free.
    if TcpStream::connect(address).is_ok()
        && let Some(listens) = listens
    {
        // What the thread panicked with, where it did, the test has said as its own.
        drop(listens.join());
    }
}
