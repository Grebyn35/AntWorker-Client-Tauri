//! What the shell reads of the system's store of secrets before its first request after its start,
//! where that request is a picture, which takes no token (SHELL-030, SHELL-043).

use test_support::Reply;

use crate::support::{
    AVATAR, AVATAR_PATH, DEVICE_TOKENS, SESSION, Started, app, log_so_far, picture_at, picture_of,
    place_of, started,
};

/// Asks for the avatar's picture, which the stand-in API gives, and fails unless it comes.
fn picture_first(started: &Started) {
    let bytes = picture_of("image/png");
    started
        .api
        .reply(AVATAR, Reply::bytes(200, "image/png", bytes.clone()));
    assert_eq!(picture_at(started, AVATAR_PATH), Ok(bytes));
}

/// Fails unless the log of `started` got the line `secrets.failed` of `secret`, which the read of
/// the store gives where it holds the secret in a form that the shell doesn't write (SHELL-032),
/// before the line `request.answered` of `operation`, the request that it read the store for.
fn read_before(started: &Started, secret: &str, operation: &str) {
    let lines = log_so_far(started);
    assert!(
        place_of(&lines, "secrets.failed", "secret", secret)
            < place_of(&lines, "request.answered", "operation", operation)
    );
}

#[test]
fn shell_030_a_picture_that_is_the_first_request_after_the_start_reads_the_store_first() {
    let started = started();
    started
        .device
        .keep_secret(&app(&started), SESSION, r#"["A0","R0"]"#);

    picture_first(&started);

    read_before(&started, SESSION, AVATAR);
}

#[test]
fn shell_043_a_picture_that_is_the_first_request_after_the_start_reads_the_store_first() {
    let started = started();
    started
        .device
        .keep_secret(&app(&started), DEVICE_TOKENS, "[");

    picture_first(&started);

    read_before(&started, DEVICE_TOKENS, AVATAR);
}
