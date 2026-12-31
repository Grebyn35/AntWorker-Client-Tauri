//! What the app tells the API of itself on each request (SHELL-153).

use std::env::consts::OS;

use test_support::Received;

use crate::support::telemetry::{sending, sent};
use crate::support::{
    AVATAR_PATH, FILE, Start, Started, change_role, download, picture_at, quiet, started_taking,
    started_with, started_with_a_place, started_with_an_avatar, upload, whole,
};

/// The `User-Agent` of the product `name`, as the header holds it, of the running version of `started`
/// on this system.
fn user_agent(name: &str, started: &Started) -> String {
    let system = match OS {
        "windows" => "Windows",
        "macos" => "macOS",
        "linux" => "Linux",
        other => panic!("the app is built for no {other}"),
    };
    format!("{name}/{} (Desktop; {system})", started.version())
}

/// Fails unless `requests` are `count` at least, each of which names the build's own product.
fn expect_named(started: &Started, requests: &[Received], count: usize) {
    assert!(requests.len() >= count, "{} requests", requests.len());
    let name = started.app.package_info().name.replace(' ', "-");
    let expected = user_agent(&name, started);
    for request in requests {
        let held = request.header("user-agent");
        assert_eq!(held, Some(expected.as_str()), "{}", request.path);
    }
}

#[test]
fn shell_153_each_request_names_the_app_its_version_and_its_system() {
    let started = sending();

    let batches = sent(&started, 3);

    expect_named(&started, &batches, 3);
    expect_named(&started, &started.api.requests(), 5);
    expect_named(&started, &started.api.wait_for_opens(1), 1);
}

#[test]
fn shell_153_a_picture_names_the_app_too() {
    let (started, _) = started_with_an_avatar();

    picture_at(&started, AVATAR_PATH).expect("the picture comes");

    expect_named(&started, &started.api.requests(), 1);
}

#[test]
fn shell_153_an_upload_names_the_app_too() {
    let (started, file) = started_taking("logo.png");

    upload(&started, file).expect("the file is uploaded");

    expect_named(&started, &started.api.requests(), 1);
}

#[test]
fn shell_153_a_download_names_the_app_too() {
    let (started, place) = started_with_a_place(vec![whole(FILE)]);

    download(&started, place).expect("the file is downloaded");

    expect_named(&started, &started.api.requests(), 1);
}

#[test]
fn shell_153_what_a_products_name_holds_beside_letters_and_digits_is_a_dash() {
    let started = started_with(Start {
        product: Some("Café Notes-2 (β)"),
        ..quiet()
    });

    let _refused = started.send(change_role("admin"));

    let requests = started.api.requests();
    let expected = user_agent("Caf--Notes-2----", &started);
    assert_eq!(requests[0].header("user-agent"), Some(expected.as_str()));
}
