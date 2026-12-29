//! The listener that takes a provider's answer: which request it takes, and until when it listens.

use std::io::Write as _;

use serde_json::json;

use crate::support::providers::{
    ANSWERED_WITHIN, ENDPOINT, begun, begun_on_a_port, connected, exchanged, free_port, got,
    list_providers, provider, wait_until_nothing_listens,
};
use crate::support::{started, wait_for};

#[test]
fn shell_143_a_request_of_another_path_or_state_or_method_is_not_the_attempts_whose_answer_is_taken_after_it()
 {
    let started = started();
    let (port, attempt) = begun_on_a_port(&started);
    let state = attempt.state();
    let mut other = state.clone().into_bytes();
    other[0] = if other[0] == b'A' { b'B' } else { b'A' };
    let other = String::from_utf8(other).expect("text");

    for target in [
        "/".to_owned(),
        format!("/callback/?code=C1&state={state}"),
        format!("//callback?code=C1&state={state}"),
        format!("//x/callback?code=C1&state={state}"),
        format!("/x/../callback?code=C1&state={state}"),
        format!("http://127.0.0.1:{port}/callback?code=C1&state={state}"),
        format!("/Callback?code=C1&state={state}"),
        "/callback?code=C1".to_owned(),
        "/callback?code=C1&state=".to_owned(),
        format!("/callback?code=C1&state={other}"),
        format!("/callback?code=C1&state={state}x"),
        format!("/callback?code=C1&state={}", &state[1..]),
        format!("/callback?code=C1&state={state}&state={state}"),
        format!("/callback?code=C1#state={state}"),
    ] {
        let answer = got(port, &target);
        assert!(
            answer.starts_with("HTTP/1.1 404 Not Found\r\n"),
            "{target}: {answer}"
        );
        assert!(answer.ends_with("\r\n\r\n"), "{target}: {answer}");
    }
    let own = format!("/callback?code=C1&state={state}");
    for request in [
        format!("POST {own} HTTP/1.1\r\nHost: x\r\nContent-Length: 0\r\n\r\n"),
        format!("HEAD {own} HTTP/1.1\r\nHost: x\r\n\r\n"),
        format!("GET {own}\r\n\r\n"),
        format!("GET {own} HTTP/1.1\r\nA: {}\r\n\r\n", "a".repeat(16 * 1024)),
        format!("GET {own} HTTP/1.1\r\n{}\r\n", "A: a\r\n".repeat(101)),
        "\u{0}\u{1}\u{2}\r\n\r\n".to_owned(),
    ] {
        let answer = exchanged(connected(port), &request);
        assert_eq!(answer, "", "{}", &request[..20.min(request.len())]);
    }
    assert!(!attempt.has_ended());

    let answer = got(port, &own);
    assert!(answer.starts_with("HTTP/1.1 200 OK\r\n"), "{answer}");
    assert_eq!(attempt.ended().expect("the attempt succeeds")["code"], "C1");
}

#[test]
fn shell_143_a_path_that_starts_with_two_slashes_takes_its_answer_and_no_other_does() {
    let started = started();
    let port = free_port();
    let listed = format!("http://127.0.0.1:{port}//callback");
    list_providers(&started, &[provider(ENDPOINT, &[listed])]);
    let attempt = begun(&started);
    let query = format!("code=C1&state={}", attempt.state());

    assert!(got(port, &format!("/callback?{query}")).starts_with("HTTP/1.1 404 "));
    assert!(got(port, &format!("//callback?{query}")).starts_with("HTTP/1.1 200 "));

    assert_eq!(attempt.ended().expect("the attempt succeeds")["code"], "C1");
}

#[test]
fn shell_143_a_head_of_16_kib_and_one_of_100_headers_are_read_and_no_longer_one() {
    let started = started();
    let (port, attempt) = begun_on_a_port(&started);
    let of_bytes = |bytes: usize| {
        let (start, end) = ("GET / HTTP/1.1\r\nA: ", "\r\n\r\n");
        format!(
            "{start}{}{end}",
            "a".repeat(bytes - start.len() - end.len())
        )
    };
    let of_headers = |count: usize| format!("GET / HTTP/1.1\r\n{}\r\n", "A: a\r\n".repeat(count));

    for read in [of_bytes(16 * 1024), of_headers(100)] {
        let answer = exchanged(connected(port), &read);
        assert!(answer.starts_with("HTTP/1.1 404 "), "{answer}");
    }
    for closed in [of_bytes(16 * 1024 + 1), of_headers(101)] {
        assert_eq!(exchanged(connected(port), &closed), "");
    }
    // One byte by itself first, so that the rest comes in other parts.
    let long = of_bytes(16 * 1024 + 1);
    let mut in_parts = connected(port);
    in_parts
        .write_all(&long.as_bytes()[..1])
        .expect("the shell takes it");
    assert!(got(port, "/").starts_with("HTTP/1.1 404 "));
    assert_eq!(exchanged(in_parts, &long[1..]), "");
    got(
        port,
        &format!("/callback?code=C1&state={}", attempt.state()),
    );
    assert!(attempt.ended().is_ok());
}

#[test]
fn shell_143_a_request_that_comes_in_parts_beside_connections_that_bring_none_is_taken() {
    let started = started();
    let (port, attempt) = begun_on_a_port(&started);
    let idle: Vec<_> = (0..31).map(|_| connected(port)).collect();
    let mut slow = connected(port);
    let request = format!(
        "GET /callback?code=C1&state={} HTTP/1.1\r\nHost: x\r\n\r\n",
        attempt.state()
    );
    let (first, second) = request.split_at(30);
    slow.write_all(first.as_bytes())
        .expect("the shell takes it");
    slow.flush().expect("the first part goes");

    // The connection past the 32 that the shell holds at once is closed.
    assert_eq!(got(port, "/"), "");
    let answer = exchanged(slow, second);

    assert!(answer.starts_with("HTTP/1.1 200 OK\r\n"), "{answer}");
    assert_eq!(attempt.ended().expect("the attempt succeeds")["code"], "C1");
    drop(idle);
}

#[test]
fn shell_143_a_connection_that_ends_gives_its_place_to_another() {
    let started = started();
    let (port, attempt) = begun_on_a_port(&started);
    let idle: Vec<_> = (0..32).map(|_| connected(port)).collect();
    assert_eq!(got(port, "/"), "");

    drop(idle);
    let own = format!("/callback?code=C1&state={}", attempt.state());
    wait_for("the shell takes a connection again", || {
        got(port, &own).starts_with("HTTP/1.1 200 OK").then_some(())
    });

    assert!(attempt.ended().is_ok());
}

#[test]
fn shell_143_the_shell_stops_listening_once_the_window_gives_the_attempt_up() {
    let started = started();
    let (port, attempt) = begun_on_a_port(&started);

    assert_eq!(
        started.command("give_up_provider", json!({})),
        Ok(json!(null))
    );

    assert_eq!(attempt.ended(), Err(json!("given_up")));
    assert_eq!(started.wait_for_line("provider.ended")["how"], "given_up");
    wait_until_nothing_listens(port);
    assert_eq!(
        started.command("give_up_provider", json!({})),
        Ok(json!(null))
    );
}

#[test]
fn shell_143_the_shell_stops_listening_after_ten_minutes() {
    let started = started();
    let (port, attempt) = begun_on_a_port(&started);

    started.device.pass_the_wait_of(ANSWERED_WITHIN);

    assert_eq!(attempt.ended(), Err(json!("unanswered")));
    assert_eq!(started.wait_for_line("provider.ended")["how"], "unanswered");
    wait_until_nothing_listens(port);
}

#[test]
fn shell_143_another_attempt_ends_the_one_before_and_listens_on_the_same_address() {
    let started = started();
    let (port, first) = begun_on_a_port(&started);
    let of_the_first = format!("/callback?code=C1&state={}", first.state());

    let second = begun(&started);

    assert_eq!(first.ended(), Err(json!("given_up")));
    assert!(got(port, &of_the_first).starts_with("HTTP/1.1 404 "));
    let own = format!("/callback?code=C2&state={}", second.state());
    assert!(got(port, &own).starts_with("HTTP/1.1 200 "));
    assert_eq!(second.ended().expect("the attempt succeeds")["code"], "C2");
}
