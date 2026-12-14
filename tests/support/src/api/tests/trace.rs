//! The tests of the trace ID that the stand-in API gives a request in its reply (TEST-04).

use std::io::{Read, Write};
use std::net::TcpStream;

use serde_json::{Value, json};

use crate::api::{Events, OPEN, Reply, SPAN_ID, StandInApi, TRACE_ID};

/// A `traceparent` whose trace a reply continues, of the trace ID [`CONTINUED`].
const TRACEPARENT: &str = "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01";

/// The trace ID of [`TRACEPARENT`].
const CONTINUED: &str = "0af7651916cd43dd8448eb211c80319c";

/// What the stand-in `api` gives back on a connection that sends it a request of the method and
/// the path `method_and_path`, as `GET /v1/capabilities`, with the header `traceparent` where it is
/// given, until it closes the connection: the value of the answer's `Server-Timing`, where it has
/// one, and the answer's body.
fn exchanged(
    api: &StandInApi,
    method_and_path: &str,
    traceparent: Option<&str>,
) -> (Option<String>, String) {
    let mut request = format!("{method_and_path} HTTP/1.1\r\n");
    if let Some(traceparent) = traceparent {
        request.push_str(&format!("traceparent: {traceparent}\r\n"));
    }
    request.push_str("\r\n");
    let mut stream = TcpStream::connect(api.address).expect("the stand-in takes a connection");
    stream
        .write_all(request.as_bytes())
        .expect("the request is written");
    let mut answer = String::new();
    stream
        .read_to_string(&mut answer)
        .expect("the answer is read");
    let (head, body) = answer
        .split_once("\r\n\r\n")
        .expect("the answer has a head");
    let timing = head
        .lines()
        .find_map(|line| line.strip_prefix("Server-Timing: "))
        .map(str::to_owned);
    (timing, body.to_owned())
}

/// The `Server-Timing` of a reply that gives the trace ID `trace_id`.
fn timing(trace_id: &str) -> Option<String> {
    Some(format!("trace;desc=00-{trace_id}-{SPAN_ID}-01"))
}

#[test]
fn test_04_a_problems_trace_id_is_the_trace_id_of_its_request_unless_the_test_gives_one() {
    let api = StandInApi::start();
    let problem = |more: &Value| Reply::problem(500, "request.internal_error", more);
    let given = "0123456789abcdef0123456789abcdef";
    let cases = [
        (
            problem(&json!({})),
            Some(TRACEPARENT),
            timing(CONTINUED),
            CONTINUED,
        ),
        (problem(&json!({})), None, timing(TRACE_ID), TRACE_ID),
        (
            problem(&json!({ "trace_id": given })),
            Some(TRACEPARENT),
            timing(CONTINUED),
            given,
        ),
        (
            problem(&json!({})).untraced(),
            Some(TRACEPARENT),
            None,
            TRACE_ID,
        ),
    ];

    for (reply, traceparent, expected_timing, trace_id) in cases {
        api.reply("GET /v1/capabilities", reply);

        let (timing, body) = exchanged(&api, "GET /v1/capabilities", traceparent);

        let problem: Value = serde_json::from_str(&body).expect("the problem is JSON");
        assert_eq!(timing, expected_timing);
        assert_eq!(problem["trace_id"], trace_id, "{traceparent:?}");
    }
}

#[test]
fn test_04_a_reply_continues_no_trace_of_a_traceparent_that_isnt_valid() {
    let api = StandInApi::start();
    let problem = Reply::problem(500, "request.internal_error", &json!({}));
    api.reply("GET /v1/capabilities", problem);
    let its_own = timing(TRACE_ID);

    for traceparent in [
        // A trace ID of 31 digits, and of 33.
        "00-0af7651916cd43dd8448eb211c80319-b7ad6b7169203331-01",
        "00-0af7651916cd43dd8448eb211c80319c0-b7ad6b7169203331-01",
        // A digit of the trace ID in a capital letter, and a letter that is no digit of
        // hexadecimal.
        "00-0AF7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01",
        "00-0gf7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01",
        // A trace ID of zeros, and a parent's ID of zeros.
        "00-00000000000000000000000000000000-b7ad6b7169203331-01",
        "00-0af7651916cd43dd8448eb211c80319c-0000000000000000-01",
        // A parent's ID of 15 digits, and one with a capital letter.
        "00-0af7651916cd43dd8448eb211c80319c-b7ad6b716920333-01",
        "00-0af7651916cd43dd8448eb211c80319c-B7ad6b7169203331-01",
        // Flags of one digit, and none.
        "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-1",
        "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331",
        // A part after the flags, and the version `ff`.
        "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01-00",
        "ff-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01",
    ] {
        let (served, body) = exchanged(&api, "GET /v1/capabilities", Some(traceparent));

        let problem: Value = serde_json::from_str(&body).expect("the problem is JSON");
        assert_eq!(served, its_own, "{traceparent}");
        assert_eq!(problem["trace_id"], TRACE_ID, "{traceparent}");
    }
}

#[test]
fn test_04_a_frame_of_the_streams_own_gives_the_trace_id_of_its_open_and_an_event_null() {
    for (untraced, traceparent, expected_timing, trace_id) in [
        (false, Some(TRACEPARENT), timing(CONTINUED), CONTINUED),
        (false, None, timing(TRACE_ID), TRACE_ID),
        (true, Some(TRACEPARENT), None, TRACE_ID),
    ] {
        let api = StandInApi::start();
        let events = Events::new();
        let reply = Reply::events(&events);
        api.reply(OPEN, if untraced { reply.untraced() } else { reply });
        let opened = json!({ "truncated": false, "heartbeat_seconds": 25 });
        let consent_id = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
        events.frame("stream.opened", None, &opened);
        events.frame(
            "telemetry_consent.updated",
            Some(consent_id),
            &json!({ "consented": true }),
        );
        events.frame("stream.beat", None, &json!({}));
        events.frame("stream.closed", None, &json!({ "reason": "session_ended" }));
        events.end();

        let (timing, body) = exchanged(&api, OPEN, traceparent);

        let traces: Vec<Value> = body
            .lines()
            .filter_map(|line| line.strip_prefix("data: "))
            .map(|data| {
                let data: Value = serde_json::from_str(data).expect("a frame's data is JSON");
                data["trace_id"].clone()
            })
            .collect();
        assert_eq!(timing, expected_timing);
        assert_eq!(
            traces,
            [
                json!(trace_id),
                Value::Null,
                json!(trace_id),
                json!(trace_id)
            ],
            "{traceparent:?}, untraced: {untraced}"
        );
    }
}
