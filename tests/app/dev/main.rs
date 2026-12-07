//! The check that the app runs from the working tree (OPS-02): it starts `just dev`, which
//! builds the shell, serves the window from a development server, and opens the app.

use std::net::TcpStream;

use app_support::{Dev, dev_server_port, wait_for};

#[test]
fn ops_02_just_dev_runs_the_app_from_the_working_tree() {
    let mut dev = Dev::start();

    let started = dev.wait_for_event("app.started");

    assert_eq!(started["half"], "shell");
    assert!(
        TcpStream::connect(("localhost", dev_server_port())).is_ok(),
        "the development server answers while the app runs"
    );
    drop(dev);
    wait_for("the development server has ended with the task", || {
        TcpStream::connect(("localhost", dev_server_port()))
            .is_err()
            .then_some(())
    });
}
