//! What the shell reads of the system's store of secrets before its first request after its start,
//! where that request is a picture, which takes no token (SHELL-030, SHELL-043).

use test_support::Reply;

use crate::support::{
    AVATAR, AVATAR_PATH, DEVICE_TOKENS, SESSION, Started, app, joined, lines_so_far, picture_aside,
    picture_of, started,
};

/// Asks for the avatar's picture, the first request after the start of `started`, whose answer the
/// stand-in API holds, and fails unless the log holds the line `secrets.failed` of `secret` once
/// the request came, before its answer, which the read of the store gives where it holds the
/// secret in a form that the shell doesn't write (SHELL-032), and unless the picture comes once the
/// stand-in lets its answer go.
fn read_before_the_picture(started: &Started, secret: &str) {
    let bytes = picture_of("image/png");
    started
        .api
        .reply(AVATAR, Reply::bytes(200, "image/png", bytes.clone()).held());
    let asked = picture_aside(started, AVATAR_PATH);
    assert_eq!(started.api.wait_for_requests(1).len(), 1);

    let read: Vec<_> = lines_so_far(started, "secrets.failed")
        .into_iter()
        .filter(|line| line["secret"] == secret)
        .collect();
    assert_eq!(read.len(), 1);

    started.api.release();
    assert_eq!(joined("the picture comes", asked), Ok(bytes));
}

#[test]
fn shell_030_a_picture_that_is_the_first_request_after_the_start_reads_the_store_first() {
    let started = started();
    started
        .device
        .keep_secret(&app(&started), SESSION, r#"["A0","R0"]"#);

    read_before_the_picture(&started, SESSION);
}

#[test]
fn shell_043_a_picture_that_is_the_first_request_after_the_start_reads_the_store_first() {
    let started = started();
    started
        .device
        .keep_secret(&app(&started), DEVICE_TOKENS, "[");

    read_before_the_picture(&started, DEVICE_TOKENS);
}
