//! What the shell tests of the telemetry share: its operations and the answers that the stand-in
//! gives them, the apps that the tests start from, the steps that bring the telemetry to a state,
//! such as the lines that it holds, the reads of the session, the sets of the measures and a batch
//! that the stand-in refuses, the waits for what the shell did, and, in [`otlp`], what the batches
//! that the stand-in took hold.

mod otlp;

use std::sync::mpsc::Receiver;
use std::time::Duration;

use serde_json::{Map, Value, json};
use test_support::{Events, Received, Reply};

pub use otlp::{
    attributes, events, integer, is_hex, metric, names, points, points_of, records, resource,
    spans, text,
};

use super::{
    ANSWER_WAIT, CURRENT, FIRST, REFRESH_WAIT, STREAM_FIRST_FRAME_WAIT, Started, current, joined,
    next_message, overloaded, plain, refused, renew, send_aside, send_line, session,
    started_with_a_session, wait_for, with_a_stream,
};

/// The read of the deployment's capabilities.
pub const CAPABILITIES: &str = "GET /v1/capabilities";

/// The read of the person's consent.
pub const CONSENT: &str = "GET /v1/users/me/telemetry-consent";

/// The operation that takes the spans.
pub const TRACES: &str = "POST /v1/users/me/telemetry/traces";

/// The operation that takes the measures.
pub const METRICS: &str = "POST /v1/users/me/telemetry/metrics";

/// The operation that takes the lines of the log.
pub const LOGS: &str = "POST /v1/users/me/telemetry/logs";

/// How long the shell waits before it sends what it holds (SHELL-048).
pub const SEND_EVERY: Duration = Duration::from_secs(60);

/// The capabilities of a deployment whose `features` hold `client_telemetry` as `offered`, or
/// lack it where `offered` is `None`, and whose `terms_of_service` is `terms`.
pub fn capabilities(offered: Option<bool>, terms: &Value) -> Value {
    let mut features = json!({ "email": true });
    if let Some(offered) = offered {
        features["client_telemetry"] = json!(offered);
    }
    json!({ "features": features, "sign_in_providers": [], "terms_of_service": terms })
}

/// The answer of the person's consent, `consented`.
pub fn consent(consented: bool) -> Reply {
    Reply::json(200, &json!({ "consented": consented }))
}

/// Has the stand-in take each batch, as the protocol's full success.
pub fn taking(started: &Started) {
    for operation in [TRACES, METRICS, LOGS] {
        started.api.reply(operation, Reply::json(200, &json!({})));
    }
}

/// Sends the read of the capabilities, as the window's start does, which the stand-in answers
/// with the capabilities of `offered` and `terms` ([`capabilities`]).
pub fn read_capabilities(started: &Started, offered: Option<bool>, terms: &Value) {
    started.api.reply(
        CAPABILITIES,
        Reply::json(200, &capabilities(offered, terms)),
    );
    started
        .send(json!({ "operation": CAPABILITIES }))
        .expect("the capabilities are read");
}

/// Sends the read of the capabilities, which the stand-in refuses with `request.internal_error`,
/// a refusal that the copy documents for the read, so that the read ends with a failure.
pub fn fail_to_read_capabilities(started: &Started) {
    started
        .api
        .reply(CAPABILITIES, refused(500, "request.internal_error"));
    assert!(started.send(plain(CAPABILITIES)).is_err());
}

/// An app that sends what it holds once its wait passes: its store of secrets held a session's
/// tokens, the capabilities that it read offer the telemetry, and the person consents. It is in
/// the wait of [`SEND_EVERY`]. The stream opens as the shell takes up the store's tokens, at the
/// read of the capabilities, whose answer the stand-in holds until the stream's open has ended
/// ([`wait_for_the_open`]), so that the open's span is the oldest span that the shell holds, and
/// its line the oldest line of a try (STARTUP-013).
pub fn sending() -> Started {
    sending_from(started_with_a_session())
}

/// An app that [`sending`] gives, whose stream the stand-in answers with `events`, which have
/// sent no frame yet, and what the window gets of the frames.
pub fn sending_with_stream(events: &Events) -> (Started, Receiver<Value>) {
    let (started, frames) = with_a_stream(events);
    (sending_from(started), frames)
}

/// `started`, an app whose store of secrets held a session's tokens, brought to what [`sending`]
/// says.
fn sending_from(started: Started) -> Started {
    started.api.reply(CONSENT, consent(true));
    taking(&started);
    let offered = Reply::json(200, &capabilities(Some(true), &Value::Null)).held();
    started.api.reply(CAPABILITIES, offered);
    let read = send_aside(&started, json!({ "operation": CAPABILITIES }));
    wait_for_the_open(&started);
    started.api.release();
    joined("the capabilities are read", read).expect("the capabilities are read");
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    started
}

/// Renews the session's tokens of `started` to `A1` and `R1` ([`renew`]), has the stand-in's stream,
/// which sends `events`, send the frame `telemetry_consent.updated` that tells that their person
/// consents, and waits until the window, which gets the frames in `frames`, has got it: `startup`
/// has told the shell of the consent by then (STARTUP-017).
pub fn renew_and_tell_consent(started: &Started, events: &Events, frames: &Receiver<Value>) {
    renew(started);
    events.frame(
        "telemetry_consent.updated",
        Some(FIRST),
        &json!({ "consented": true }),
    );
    next_message(frames, "frame");
}

/// Waits until the stream's open of `started`, which the stand-in answers with a stream that sends
/// no frame, has ended: `startup` then waits 45 seconds for the stream's `stream.opened`
/// (STARTUP-015), a wait that it begins once the sender has written the line of the open's try and
/// told the telemetry of its span.
pub fn wait_for_the_open(started: &Started) {
    started
        .device
        .wait_until_shell_waits_for(STREAM_FIRST_FRAME_WAIT);
}

/// Has the stand-in of `started` answer the reads of the consent with `replies`, as the stand-in's
/// `replies` answers, and take each batch ([`taking`]), and reads the capabilities, which offer the
/// telemetry where `offered` says ([`read_capabilities`]).
pub fn offered_with_consent(started: &Started, replies: Vec<Reply>, offered: Option<bool>) {
    started.api.replies(CONSENT, replies);
    taking(started);
    read_capabilities(started, offered, &Value::Null);
}

/// Ends the shell's wait to send, and gives the 3 requests of the telemetry that the stand-in takes
/// after it ([`sent`]), once the log holds the line of the try of the batch of the lines, which
/// comes after the line `telemetry.dropped` where the shell writes one as it takes what it holds
/// (SHELL-050).
pub fn sent_and_logged(started: &Started) -> Vec<Received> {
    let batches = sent(started, 3);
    wait_for_try(started, LOGS);
    batches
}

/// Has the shell of `started`, an app that [`sending`] started, hold `lines` lines, and send them
/// as [`sent_and_logged`] says.
pub fn sent_holding_lines(started: &Started, lines: usize) -> Vec<Received> {
    hold_lines(started, lines);
    sent_and_logged(started)
}

/// Has the shell of `started`, an app that [`sending`] started, hold `lines` lines in all, the
/// last of them the window's.
pub fn hold_lines(started: &Started, lines: usize) {
    started.wait_for_line("telemetry.consent");
    let written = started.log_lines().len();
    for _ in written..lines {
        send_line(started, "window.line");
    }
    started.wait_for_lines("window.line", lines - written);
    assert_eq!(started.log_lines().len(), lines);
}

/// Sends `count` reads of the current session, each of which the stand-in answers with the session.
pub fn read_sessions(started: &Started, count: usize) {
    started
        .api
        .replies(CURRENT, vec![Reply::json(200, &session()); count]);
    for _ in 0..count {
        started.send(current()).expect("the session is read");
    }
}

/// Reads the session of `started`, an app that [`sending`] started, once, and gives the 3 batches
/// that the shell sends after it ([`sent`]).
pub fn sent_after_a_read(started: &Started) -> Vec<Received> {
    read_sessions(started, 1);
    sent(started, 3)
}

/// An app that [`sending`] started, whose generator of random numbers gives no bytes from here on,
/// once it has read the session: in a try for which the generator gives no number (SHELL-047).
pub fn read_with_no_number() -> Started {
    let started = sending();
    started.device.fail_random_bytes();
    read_sessions(&started, 1);
    started
}

/// Reads the session of `started`, an app that [`sending`] started, in two tries: the stand-in
/// turns the first away with `request.overloaded`, and answers the second with the session.
pub fn session_read_in_two_tries(started: &Started) {
    let tries = [(overloaded(), 0), (Reply::json(200, &session()), 0)];
    session_read_in_timed_tries(started, &tries, 0).expect("the second try succeeds");
}

/// Reads the session of `started`, an app that [`sending`] started, in a try for each of `tries`,
/// whose answer, the reply beside it, the stand-in holds while the device's clock moves the
/// milliseconds beside it, and gives what the read ended with. Before each try after the first,
/// the clock moves `between` milliseconds during the shell's wait before it
/// ([`pass_the_wait_before_a_further_try`]).
///
/// # Panics
///
/// Panics where `tries` holds more than 3, the tries of a request at most (SHELL-036), and where
/// the shell doesn't make each try within the bound.
pub fn session_read_in_timed_tries(
    started: &Started,
    tries: &[(Reply, u64)],
    between: u64,
) -> Result<Value, Value> {
    assert!(tries.len() <= 3, "a read in 3 tries at most (SHELL-036)");
    let before = session_reads(started);
    let replies = tries
        .iter()
        .map(|(reply, _)| reply.clone().held())
        .collect();
    started.api.replies(CURRENT, replies);
    let request = send_aside(started, current());
    for (at, (_, milliseconds)) in tries.iter().enumerate() {
        if at > 0 {
            pass_the_wait_before_a_further_try(started, between);
        }
        wait_for("the stand-in holds the try", || {
            (session_reads(started) > before + at).then_some(())
        });
        started.device.move_clock(*milliseconds);
        started.api.release();
    }
    joined("the request ends", request)
}

/// How many reads of the session the stand-in of `started` took.
fn session_reads(started: &Started) -> usize {
    started
        .api
        .requests()
        .iter()
        .filter(|request| request.path == path(CURRENT))
        .count()
}

/// The waits that the shell of an app that [`sending`] started may be in beside its wait before a
/// further try of a request: the stream's for its first frame, the telemetry's to send, the
/// request's 30 seconds, and `startup`'s of [`REFRESH_WAIT`], which a session's time left begins
/// (STARTUP-011).
const BESIDE_A_FURTHER_TRY: [Duration; 4] = [
    STREAM_FIRST_FRAME_WAIT,
    SEND_EVERY,
    ANSWER_WAIT,
    REFRESH_WAIT,
];

/// Waits until the shell of `started`, an app that [`sending`] started, waits before a further try
/// of a request: in a wait that is none of [`BESIDE_A_FURTHER_TRY`].
pub fn wait_before_a_further_try(started: &Started) {
    started
        .device
        .wait_until_shell_is_in_waits_but(1, &BESIDE_A_FURTHER_TRY);
}

/// Waits until the shell of `started`, an app that [`sending`] started, waits before a further
/// try of a request ([`wait_before_a_further_try`]), moves the device's clock `milliseconds`
/// further, and ends that wait.
pub fn pass_the_wait_before_a_further_try(started: &Started, milliseconds: u64) {
    wait_before_a_further_try(started);
    started.device.move_clock(milliseconds);
    started.device.pass_the_last_wait_but(&BESIDE_A_FURTHER_TRY);
}

/// Sends the shell of `started` the window's line `window.long`, whose values hold as many
/// characters as `lengths` gives, in its order.
pub fn send_long_line(started: &Started, lengths: &[usize]) {
    let values: Map<String, Value> = lengths
        .iter()
        .enumerate()
        .map(|(at, length)| (format!("value_{at}"), json!("x".repeat(*length))))
        .collect();
    let line = json!({ "line": { "level": "info", "event": "window.long", "values": values } });
    assert_eq!(started.command("log", line), Ok(Value::Null));
}

/// Has the stand-in of `started`, an app that [`sending`] started, refuse the shell's batch of
/// `operation` with `refusal`, a refusal that ends the sending (SHELL-050), ends the shell's wait
/// to send, and waits until the shell has dealt with the refusal ([`wait_until_sending_ends`]).
pub fn refuse_batch(started: &Started, operation: &str, refusal: Reply) {
    started.api.reply(operation, refusal);
    started.device.pass_the_wait_of(SEND_EVERY);
    wait_until_sending_ends(started);
}

/// Has the stand-in of `started`, an app that [`sending`] started, hold its answer to the shell's
/// batch of `operation`, `refusal`, ends the shell's wait to send, and waits until the stand-in
/// has taken the batch, whose answer the stand-in's release sends.
pub fn hold_refusal_of_batch(started: &Started, operation: &str, refusal: Reply) {
    started.api.reply(operation, refusal.held());
    started.device.pass_the_wait_of(SEND_EVERY);
    wait_for(
        &format!("the stand-in takes the batch of {operation}"),
        || {
            batches(started)
                .iter()
                .any(|batch| batch.path == path(operation))
                .then_some(())
        },
    );
}

/// An app that [`sending`] started, whose stand-in holds its answer to the shell's batch of the
/// spans, `refusal`, which the stand-in's release sends ([`hold_refusal_of_batch`]), and takes each
/// batch after it ([`taking`]), while the shell's tokens change to `A1` and `R1` ([`renew`]).
pub fn refusal_held_through_a_renewal(refusal: Reply) -> Started {
    let started = sending();
    hold_refusal_of_batch(&started, TRACES, refusal);
    taking(&started);
    renew(&started);
    started
}

/// Reads the session of `started` until a read carries no `traceparent`, which a try carries while
/// the shell may send what it holds (SHELL-056): once the shell has dealt with a refusal of a
/// batch that ends the sending (SHELL-050). The stand-in answers each read with the session.
pub fn wait_until_sending_ends(started: &Started) {
    started.api.reply(CURRENT, Reply::json(200, &session()));
    wait_for("a read of the session that carries no traceparent", || {
        started.send(current()).expect("the session is read");
        let reads: Vec<Received> = started
            .api
            .requests()
            .into_iter()
            .filter(|request| request.path == path(CURRENT))
            .collect();
        reads
            .last()
            .is_some_and(|read| read.header("traceparent").is_none())
            .then_some(())
    });
}

/// Sends `count` requests, each of a set of the values of the attributes of its measure of its
/// own: reads of the person, of the session and of the workspaces, each answered with a status of
/// [`undocumented`] and the body `[]`, of `application/json`, which the copy documents for none of
/// them, so that each ends with a failure of the kind `undocumented` (SHELL-023). They bring the
/// shell to SHELL-046's bound on the sets of its measures, or past it, which TEST-04 allows of
/// answers that the copy doesn't document (ADR-0038). It gives the operation and the status of
/// each request, in the order in which it sent them.
///
/// # Panics
///
/// Panics where `count` is more than those operations and statuses make sets of, and where a
/// request ends otherwise.
pub fn sets_of_their_own(started: &Started, count: usize) -> Vec<(&'static str, u16)> {
    let operations = ["GET /v1/users/me", CURRENT, "GET /v1/workspaces"];
    let sets: Vec<(&'static str, u16)> = operations
        .iter()
        .flat_map(|operation| undocumented().map(move |status| (*operation, status)))
        .take(count)
        .collect();
    assert_eq!(sets.len(), count, "enough sets");
    for (operation, status) in &sets {
        let reply = Reply::undocumented(*status, "application/json", b"[]".to_vec());
        started.api.reply(operation, reply);
        assert_eq!(
            started.send(plain(operation)),
            Err(json!({ "kind": "undocumented" })),
            "{operation} {status}"
        );
    }
    sets
}

/// The statuses that [`sets_of_their_own`] answers with: 200 to 599, but those of an answer that
/// holds no body.
fn undocumented() -> impl Iterator<Item = u16> {
    (200..=599).filter(|status| ![204, 205, 304].contains(status))
}

/// The reads of the consent that the stand-in took.
pub fn consent_reads(started: &Started) -> Vec<Received> {
    started
        .api
        .requests()
        .into_iter()
        .filter(|request| request.path == path(CONSENT))
        .collect()
}

/// The values of the lines `telemetry.consent` of `started`'s log, once it holds `count`.
pub fn consent_lines(started: &Started, count: usize) -> Vec<Value> {
    of_consent_lines(started, count, "consent")
}

/// The level of each line `telemetry.consent` of `started`'s log, once it holds `count`.
pub fn consent_levels(started: &Started, count: usize) -> Vec<Value> {
    of_consent_lines(started, count, "level")
}

/// What each line `telemetry.consent` of `started`'s log holds under `key`, once it holds `count`.
fn of_consent_lines(started: &Started, count: usize, key: &str) -> Vec<Value> {
    started
        .wait_for_lines("telemetry.consent", count)
        .into_iter()
        .map(|line| line[key].clone())
        .collect()
}

/// The requests of the telemetry's operations that the stand-in took, in their order.
pub fn batches(started: &Started) -> Vec<Received> {
    started
        .api
        .requests()
        .into_iter()
        .filter(|request| request.path.starts_with("/v1/users/me/telemetry/"))
        .collect()
}

/// Ends the shell's wait to send, and gives the requests of the telemetry that the stand-in takes
/// after it, once it has taken `count` of them.
pub fn sent(started: &Started, count: usize) -> Vec<Received> {
    let before = batches(started).len();
    started.device.wait_until_shell_waits_for(SEND_EVERY);
    started.device.pass_the_wait_of(SEND_EVERY);
    wait_for(&format!("the stand-in took {count} batches"), || {
        let taken = batches(started);
        (taken.len() >= before + count).then(|| taken[before..].to_vec())
    })
}

/// Waits until the shell of `started` has begun `count` waits of [`SEND_EVERY`] in all.
pub fn wait_for_waits(started: &Started, count: usize) {
    wait_for(&format!("the shell began {count} waits to send"), || {
        (started.device.waits_begun(SEND_EVERY) >= count).then_some(())
    });
}

/// Waits until the shell of `started` is in no wait of [`SEND_EVERY`].
pub fn wait_for_no_wait(started: &Started) {
    wait_for("the shell is in no wait to send", || {
        (started.device.waits_of(SEND_EVERY) == 0).then_some(())
    });
}

/// Waits until the log of `started` holds the line of a try of a batch of `operation`.
pub fn wait_for_try(started: &Started, operation: &str) {
    wait_for_tries(started, operation, 1);
}

/// Waits until the log of `started` holds the lines of `count` tries of batches of `operation`, or
/// more.
pub fn wait_for_tries(started: &Started, operation: &str, count: usize) {
    wait_for(&format!("{count} tries of {operation}"), || {
        let tries = started
            .log_lines()
            .into_iter()
            .filter(|line| line["operation"] == operation)
            .count();
        (tries >= count).then_some(())
    });
}

/// The path of `operation`.
pub fn path(operation: &str) -> &str {
    operation
        .split_once(' ')
        .map_or(operation, |(_, path)| path)
}
