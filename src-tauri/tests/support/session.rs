//! What the tests of the session's tokens share, the shell's and `startup`'s, with the name under
//! which the store of secrets holds the device tokens, which their tests share too (TEST-07).

use std::sync::mpsc::Receiver;
use std::thread::{self, JoinHandle};
use std::time::Duration;

use serde_json::{Value, json};
use test_support::Reply;

use super::app::{Started, joined, next_message, wait_for};
use super::command::send_in;
use super::device::seconds;
use super::lines::lines_so_far;
use super::quiet::started;
use super::requests::{
    REFRESH, SIGN_IN, SIGN_OUT, answer, app, operation_of, plain, refused, session, session_with,
    sign_in,
};

/// The name under which the store of secrets holds the session's tokens.
pub const SESSION: &str = "session";

/// The name under which the store of secrets holds the device tokens.
pub const DEVICE_TOKENS: &str = "device_tokens";

/// An operation whose `x-access` is `user`, which takes no parameter and no body, and answers 204.
pub const SIGN_OUT_OTHERS: &str = "DELETE /v1/users/me/sessions/others";

/// The path of [`SIGN_OUT_OTHERS`].
pub const OTHERS_PATH: &str = "/v1/users/me/sessions/others";

/// The read of the session that authenticated the request.
pub const CURRENT: &str = "GET /v1/users/me/sessions/current";

/// The path of the refresh of the session's tokens.
pub const REFRESH_PATH: &str = "/v1/sessions/refresh";

/// The longest wait of `startup`'s refresh of the session's tokens before their access token
/// expires, and its wait once each such refresh has ended (STARTUP-011, STARTUP-012).
pub const REFRESH_WAIT: Duration = Duration::from_secs(20);

/// How long `startup`'s stream waits for a frame before its `stream.opened` has come, which the
/// stand-in API's stream of an app that holds a session's tokens sends none of where the test sets
/// no reply of the stream (STARTUP-015).
pub const STREAM_FIRST_FRAME_WAIT: Duration = Duration::from_secs(45);

/// The session's tokens as the store of secrets holds them.
pub fn kept(access_token: &str, refresh_token: &str) -> String {
    json!({ "access_token": access_token, "refresh_token": refresh_token }).to_string()
}

/// An app that has started, whose store of secrets holds the session's tokens `A0` and `R0`.
pub fn started_with_a_session() -> Started {
    let started = started();
    started
        .device
        .keep_secret(&app(&started), SESSION, &kept("A0", "R0"));
    started
}

/// An app whose store of secrets holds the session's tokens `A0` and `R0`, which a read of
/// [`CURRENT`] that the window sent took up (SHELL-030), and which the API answered with an access
/// token that has `seconds` left at the stand-in API's `Date` (SHELL-053).
pub fn session_read_from_the_store(seconds: u64) -> Started {
    let started = started_with_a_session();
    read_session(&started, current_for(seconds));
    started
}

/// Sends the window's read of the current session, which the stand-in API answers with `answer`,
/// an answer of 200.
pub fn read_session(started: &Started, answer: Reply) {
    started.api.reply(CURRENT, answer);
    started.send(current()).expect("the session is read");
}

/// Waits until the store of secrets holds `secret` as the session's, or none where it is `None`.
pub fn wait_until_kept(started: &Started, secret: Option<&str>) {
    let app = app(started);
    wait_for(
        "the store of secrets holds the session that the test expects",
        || (started.device.secret(&app, SESSION).as_deref() == secret).then_some(()),
    );
}

/// Waits until the store of secrets holds the tokens `A2` and `R2` as the session's, and fails
/// where `told`, which takes the messages `session_ended` that the shell sends, holds one, or where
/// the log holds a line `session.ended`, as [`lines_so_far`] reads it: the session didn't end
/// (STARTUP-007).
pub fn kept_with_no_end(started: &Started, told: &Receiver<Value>) {
    wait_until_kept(started, Some(&kept("A2", "R2")));
    assert!(told.try_recv().is_err());
    assert_eq!(lines_so_far(started, "session.ended").len(), 0);
}

/// Waits until the store of secrets holds no session's tokens, `told`, which takes the messages
/// `session_ended` that the shell sends, holds one, and the log holds a line `session.ended`, and
/// gives that line: the session ended (STARTUP-007).
pub fn the_session_ended(started: &Started, told: &Receiver<Value>) -> Value {
    wait_until_kept(started, None);
    next_message(told, "session_ended");
    started.wait_for_line("session.ended")
}

/// Signs in, where the API's answer gives `access_token` and `refresh_token`.
pub fn signed_in(started: &Started, access_token: &str, refresh_token: &str) {
    started.api.reply(
        SIGN_IN,
        Reply::json(
            201,
            &session_with(&json!({
                "access_token": access_token,
                "refresh_token": refresh_token,
                "device_token": "D1",
            })),
        ),
    );
    started
        .send(sign_in("ada@example.com"))
        .expect("the sign-in succeeds");
}

/// An app that has started, and signed in with the tokens `A1` and `R1`.
pub fn started_and_signed_in() -> Started {
    let started = started();
    signed_in(&started, "A1", "R1");
    started
}

/// An app that [`started_and_signed_in`] gives, and the messages of `name` that its shell sends from
/// here on.
pub fn signed_in_and_told(name: &str) -> (Started, Receiver<Value>) {
    let started = started_and_signed_in();
    let told = started.messages(name);
    (started, told)
}

/// Signs in as [`signed_in`] does, where the API's answer gives `access_token` and
/// `refresh_token`, and waits until the store of secrets holds them as the session's.
pub fn signed_in_again(started: &Started, access_token: &str, refresh_token: &str) {
    signed_in(started, access_token, refresh_token);
    wait_until_kept(started, Some(&kept(access_token, refresh_token)));
}

/// The window's read of the current session.
pub fn current() -> Value {
    json!({ "operation": CURRENT })
}

/// Renews the session's tokens of `started` to `A1` and `R1`, by a read of the session that the
/// API refuses with `request.access_token_expired`, and a refresh.
pub fn renew(started: &Started) {
    refused_as_expired_once(
        started,
        CURRENT,
        renewed("A1", "R1"),
        Reply::json(200, &session()),
    );
    started.send(current()).expect("the session is read");
}

/// Signs the person of `started` out, which the API takes.
pub fn signed_out(started: &Started) {
    started.api.reply(SIGN_OUT, Reply::empty(204));
    started.send(plain(SIGN_OUT)).expect("the person signs out");
}

/// Signs the person of `started` out, as [`signed_out`] does, and waits until the store of secrets
/// holds no session's tokens.
pub fn signed_out_of_the_store(started: &Started) {
    signed_out(started);
    wait_until_kept(started, None);
}

/// Signs the person of `started` out ([`signed_out_of_the_store`]), and in again, where the API's
/// answer gives `access_token` and `refresh_token`: tokens that came after a time with none.
pub fn signed_out_and_in(started: &Started, access_token: &str, refresh_token: &str) {
    signed_out_of_the_store(started);
    signed_in(started, access_token, refresh_token);
}

/// A refusal of `request.access_token_expired`.
pub fn expired() -> Reply {
    refused(401, "request.access_token_expired")
}

/// A refusal of `request.unauthenticated`.
pub fn unauthenticated() -> Reply {
    refused(401, "request.unauthenticated")
}

/// The answer of 200 of a refresh that gives `access_token` and `refresh_token`.
pub fn renewed(access_token: &str, refresh_token: &str) -> Reply {
    Reply::json(
        200,
        &session_with(&json!({ "access_token": access_token, "refresh_token": refresh_token })),
    )
}

/// The `Authorization` that the API got with the last request.
pub fn authorization(started: &Started) -> Option<String> {
    let requests = started.api.requests();
    let last = requests.last().expect("a request reached the API");
    last.header("authorization").map(str::to_owned)
}

/// Sends a request of [`SIGN_OUT_OTHERS`], whose `x-access` is `user`, and gives its
/// `Authorization`.
pub fn authorization_of_a_users_request(started: &Started) -> Option<String> {
    started.api.reply(SIGN_OUT_OTHERS, Reply::empty(204));
    started
        .send(json!({ "operation": SIGN_OUT_OTHERS }))
        .expect("the request succeeds");
    authorization(started)
}

/// Each request that the API took, other than an open of the stream, as its path and its
/// `Authorization`, in their order.
pub fn sent(started: &Started) -> Vec<(String, Option<String>)> {
    started
        .api
        .requests()
        .iter()
        .map(|request| {
            let authorization = request.header("authorization").map(str::to_owned);
            (request.path.clone(), authorization)
        })
        .collect()
}

/// The body of each refresh that the API took, in their order.
pub fn refreshes(started: &Started) -> Vec<Value> {
    started
        .api
        .requests()
        .iter()
        .filter(|request| request.path == REFRESH_PATH)
        .map(test_support::Received::json)
        .collect()
}

/// Waits until the API has taken `count` refreshes, and gives their bodies, as [`refreshes`] does.
pub fn wait_for_refreshes(started: &Started, count: usize) -> Vec<Value> {
    wait_for(&format!("the API takes {count} refreshes"), || {
        let refreshes = refreshes(started);
        (refreshes.len() >= count).then_some(refreshes)
    })
}

/// Has the stand-in API refuse the next request of `operation` as expired, after which `startup`
/// refreshes the session's tokens (STARTUP-005), answer each refresh with `refresh`, and each
/// request of `operation` after the first, as the first sent again (SHELL-045), with `again`.
pub fn refused_as_expired_once(started: &Started, operation: &str, refresh: Reply, again: Reply) {
    started.api.replies(operation, vec![expired(), again]);
    started.api.reply(REFRESH, refresh);
}

/// Sends a request of [`SIGN_OUT_OTHERS`] that the API refuses as expired, so that `startup`
/// refreshes the session's tokens with the refresh that `refresh` answers (STARTUP-005), and gives
/// the request's answer, or its failure. Where the refresh succeeds, the request is sent again,
/// which the API answers 204.
pub fn refreshed_by(started: &Started, refresh: Reply) -> Result<Value, Value> {
    refused_as_expired_once(started, SIGN_OUT_OTHERS, refresh, Reply::empty(204));
    started.send(plain(SIGN_OUT_OTHERS))
}

/// Sends `request`, which the API refuses as expired, so that `startup` refreshes the session's
/// tokens to `A2` and `R2` (STARTUP-005), and whose request sent again (SHELL-045) it answers with
/// `again`. Gives the request's answer, or its failure.
pub fn sent_again(started: &Started, request: Value, again: Reply) -> Result<Value, Value> {
    refused_as_expired_once(started, &operation_of(&request), renewed("A2", "R2"), again);
    started.send(request)
}

/// Sends a request of [`SIGN_OUT_OTHERS`] that the API refuses as expired, so that `startup`
/// refreshes the session's tokens to `A2` and `R2` (STARTUP-005), and whose request sent again
/// (SHELL-045) the stand-in API holds, as `again`, while the person signs out: when the stand-in
/// lets `again` go, the sender keeps no session's tokens, and so not the access token that the
/// request sent again carried. Gives the request's answer, or its failure.
pub fn sent_again_after_a_sign_out(started: &Started, again: Reply) -> Result<Value, Value> {
    refused_as_expired_once(started, SIGN_OUT_OTHERS, renewed("A2", "R2"), again.held());
    // The refused request, the refresh, and the request sent again, which is held.
    let ending = send_aside_until(started, plain(SIGN_OUT_OTHERS), 3);
    signed_out(started);
    started.api.release();
    joined("the request ends", ending)
}

/// What the window gets of a request of [`SIGN_OUT_OTHERS`] that succeeds.
pub fn signed_out_others() -> Result<Value, Value> {
    answer(SIGN_OUT_OTHERS, 204, &Value::Null)
}

/// Sends the shell `request` from a thread of its own, as the window's code would, and gives the
/// thread, whose end gives the answer, or the failure.
pub fn send_aside(started: &Started, request: Value) -> JoinHandle<Result<Value, Value>> {
    let window = started.window();
    thread::spawn(move || send_in(&window, request))
}

/// Sends `request` from a thread of its own ([`send_aside`]), and gives the thread once the
/// stand-in API has taken `count` requests since, its first try among them, and fails where it has
/// taken more by then.
pub fn send_aside_until(
    started: &Started,
    request: Value,
    count: usize,
) -> JoinHandle<Result<Value, Value>> {
    let taken = started.api.requests().len() + count;
    let ending = send_aside(started, request);
    assert_eq!(started.api.wait_for_requests(taken).len(), taken);
    ending
}

/// Sends `request` from a thread of its own ([`send_aside`]), whose tries the stand-in API answers
/// with `replies`, one each, in their order, and each after them with the last. Gives the thread
/// once the stand-in has taken the first try, whose reply it may hold.
pub fn send_until_taken(
    started: &Started,
    request: Value,
    replies: Vec<Reply>,
) -> JoinHandle<Result<Value, Value>> {
    started.api.replies(&operation_of(&request), replies);
    send_aside_until(started, request, 1)
}

/// Sends a request of [`SIGN_OUT_OTHERS`] from a thread of its own ([`send_aside`]) that the API
/// refuses as expired, so that `startup` refreshes the session's tokens (STARTUP-005), and whose
/// request sent again (SHELL-045) the stand-in API answers with `again`. Gives the thread once the
/// stand-in has taken the refresh, whose answer, `refresh`, it holds.
pub fn refreshing_aside(
    started: &Started,
    refresh: Reply,
    again: Reply,
) -> JoinHandle<Result<Value, Value>> {
    refused_as_expired_once(started, SIGN_OUT_OTHERS, refresh.held(), again);
    // The refused request, and the refresh.
    send_aside_until(started, plain(SIGN_OUT_OTHERS), 2)
}

/// Sends a request of [`SIGN_OUT_OTHERS`] that the API refuses with `request.unauthenticated`, and
/// gives its answer, or its failure.
pub fn refused_as_unauthenticated(started: &Started) -> Result<Value, Value> {
    started.api.reply(SIGN_OUT_OTHERS, unauthenticated());
    started.send(plain(SIGN_OUT_OTHERS))
}

/// The failure of the kind `answered` that holds `code`, as the window gets it.
pub fn answered(code: &str) -> Result<Value, Value> {
    Err(json!({ "kind": "answered", "code": code }))
}

/// Asks the shell for the session, as the window's code would (STARTUP-008), and gives its answer,
/// or its failure.
pub fn ask_for_session(started: &Started) -> Result<Value, Value> {
    started.command_of("startup", "session", json!({}))
}

/// Asks the shell for the session ([`ask_for_session`]), which the API answers from here on with one
/// whose account owes no step.
pub fn ask_for_a_session_that_owes_no_step(started: &Started) {
    started.api.reply(CURRENT, Reply::json(200, &session()));
    ask_for_session(started).expect("the session is read");
}

/// The time of the stand-in API's `Date` that `seconds` follow, as the copy writes a timestamp:
/// when an access token that has `seconds` left at that `Date` expires (SHELL-053).
pub fn expiring_in(seconds: u64) -> String {
    format!("2026-12-11T10:{:02}:{:02}Z", seconds / 60, seconds % 60)
}

/// The answer of `status` of a sign-in or a refresh that gives `access_token` and `refresh_token`,
/// whose access token has `seconds` left at the stand-in API's `Date` (SHELL-053).
pub fn timed(status: u16, access_token: &str, refresh_token: &str, seconds: u64) -> Reply {
    Reply::json(
        status,
        &session_with(&json!({
            "access_token": access_token,
            "refresh_token": refresh_token,
            "access_token_expires_at": expiring_in(seconds),
        })),
    )
}

/// Signs in, where the API's answer is `answer`, which gives the session's tokens.
pub fn signed_in_with(started: &Started, answer: Reply) {
    started.api.reply(SIGN_IN, answer);
    started
        .send(sign_in("ada@example.com"))
        .expect("the sign-in succeeds");
}

/// An app that has started, whose refreshes the stand-in answers with the tokens `A2` and `R2`,
/// which have 900 seconds left, and which has signed in, where the API's answer is `answer`.
pub fn signed_in_to_refresh(answer: Reply) -> Started {
    let started = started();
    started.api.reply(REFRESH, timed(200, "A2", "R2", 900));
    signed_in_with(&started, answer);
    started
}

/// An app that [`signed_in_to_refresh`] gives, signed in with the tokens `A1` and `R1`, which have
/// 900 seconds left, once the shell is in the longest wait of `startup` for them, [`REFRESH_WAIT`]
/// (STARTUP-011).
pub fn signed_in_for_900_seconds() -> Started {
    let started = signed_in_to_refresh(timed(201, "A1", "R1", 900));
    started.device.wait_until_shell_waits_for(REFRESH_WAIT);
    started
}

/// Signs `started` in with the tokens `A1` and `R1`, which have 16 seconds left, and waits until
/// the shell is in the wait of `startup` for three quarters of them, 12 seconds (STARTUP-011).
pub fn signed_in_for_16_seconds(started: &Started) {
    signed_in_with(started, timed(201, "A1", "R1", 16));
    started.device.wait_until_shell_waits_for(seconds(12));
}

/// Ends the shell's wait of [`REFRESH_WAIT`], and waits until it is in one of 12 seconds, which
/// `startup` begins where it reads at that wait's end that the tokens which the sender keeps have 16
/// seconds left: three quarters of them (STARTUP-011).
pub fn next_wait_is_for_16_seconds(started: &Started) {
    started.device.pass_the_wait_of(REFRESH_WAIT);
    started.device.wait_until_shell_waits_for(seconds(12));
}

/// The answer of 200 of [`CURRENT`], whose access token has `seconds` left at the stand-in API's
/// `Date` (SHELL-053).
pub fn current_for(seconds: u64) -> Reply {
    Reply::json(
        200,
        &session_with(&json!({ "access_token_expires_at": expiring_in(seconds) })),
    )
}
