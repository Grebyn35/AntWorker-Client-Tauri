//! A provider's page: the address that `continue_with` gives the system's browser.

use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use ring::digest::{SHA256, digest};
use serde_json::{Value, json};

use crate::support::providers::{
    ENDPOINT, back_on, begun, begun_on_a_port, exchanged, free_port, got, list_providers, provider,
};
use crate::support::{log_so_far, started};

#[test]
fn shell_142_the_page_is_the_endpoints_with_what_rfc_6749_and_rfc_7636_ask_of_the_request() {
    let started = started();
    let port = free_port();
    let endpoint = "https://provider.example/authorize?tenant=a%20b";
    list_providers(&started, &[provider(endpoint, &[back_on(port)])]);

    let attempt = begun(&started);

    let asked = attempt.asked();
    assert!(attempt.page.as_str().starts_with(&format!("{endpoint}&")));
    let names: Vec<&str> = asked.keys().map(String::as_str).collect();
    assert_eq!(
        names,
        [
            "client_id",
            "code_challenge",
            "code_challenge_method",
            "redirect_uri",
            "response_type",
            "scope",
            "state",
            "tenant"
        ]
    );
    assert_eq!(asked["response_type"], "code");
    assert_eq!(asked["client_id"], "desktop");
    assert_eq!(asked["redirect_uri"], back_on(port));
    assert_eq!(asked["scope"], "read:user user:email");
    assert_eq!(asked["code_challenge_method"], "S256");

    got(port, &format!("/callback?code=C1&state={}", asked["state"]));
    let answer = attempt.ended().expect("the attempt succeeds");
    let verifier = answer["code_verifier"].as_str().expect("a verifier");
    let challenge = URL_SAFE_NO_PAD.encode(digest(&SHA256, verifier.as_bytes()));
    assert_eq!(asked["code_challenge"], challenge);
}

#[test]
fn shell_142_each_attempt_has_a_state_and_a_verifier_of_its_own_of_256_bits() {
    let started = started();
    let mut secrets = Vec::new();

    for _ in 0..2 {
        let (port, attempt) = begun_on_a_port(&started);
        let state = attempt.state();
        got(port, &format!("/callback?code=C1&state={state}"));
        let answer = attempt.ended().expect("the attempt succeeds");
        let verifier = answer["code_verifier"]
            .as_str()
            .expect("a verifier")
            .to_owned();
        secrets.extend([state, verifier]);
    }

    for secret in &secrets {
        let bytes = URL_SAFE_NO_PAD
            .decode(secret)
            .expect("the letters of base64");
        assert_eq!(bytes.len(), 32, "{secret}");
    }
    secrets.sort_unstable();
    secrets.dedup();
    assert_eq!(secrets.len(), 4);
}

#[test]
fn shell_142_no_line_of_the_log_holds_the_page_or_what_came_back() {
    let started = started();
    let (port, attempt) = begun_on_a_port(&started);
    let state = attempt.state();
    let page = attempt.page.to_string();
    got(port, &format!("/callback?code=THE-CODE&state={state}"));
    let answer = attempt.ended().expect("the attempt succeeds");

    let verifier = answer["code_verifier"].as_str().expect("a verifier");
    let line = started.wait_for_line("provider.ended");
    assert_eq!(
        (&line["level"], &line["how"]),
        (&json!("info"), &json!("answered"))
    );
    for line in log_so_far(&started) {
        let line = line.to_string();
        for held in [
            page.as_str(),
            "provider.example",
            &state,
            "THE-CODE",
            verifier,
        ] {
            assert!(!line.contains(held), "{held}: {line}");
        }
    }
}

#[test]
fn shell_142_the_first_address_on_which_the_shell_can_listen_takes_the_answer_as_the_client_lists_it()
 {
    let started = started();
    let (taken, free, after) = (free_port(), free_port(), free_port());
    let _holds = std::net::TcpListener::bind(("127.0.0.1", taken)).expect("the port is free");
    let as_listed = format!("http://127.0.0.1:{free}/Back%20here/?from=app");
    let mut listed = provider(
        ENDPOINT,
        &[
            "https://app.example/callback".to_owned(),
            "app.example:/callback".to_owned(),
            "http://localhost:4001/callback".to_owned(),
            "http://127.0.0.1:0/callback".to_owned(),
            "http://192.168.0.1:4001/callback".to_owned(),
            format!("https://127.0.0.1:{free}/callback"),
            format!("http://me@127.0.0.1:{free}/callback"),
            format!("http://me:secret@127.0.0.1:{free}/callback"),
            format!("http://127.0.0.1:{free}/callback#here"),
            format!("http://127.0.0.1:{free}/callback#"),
            format!("http:127.0.0.1:{free}/callback"),
            format!("http:///127.0.0.1:{free}/callback"),
            format!("http://127.0.0.01:{free}/callback"),
            format!("http://127.1:{free}/callback"),
            "http://127.0.0.1:65536/callback".to_owned(),
            "http://127.0.0.1\\callback".to_owned(),
            back_on(taken),
        ],
    );
    let clients = listed["clients"].as_array_mut().expect("a list");
    clients.insert(0, json!({ "client_id": "web", "redirect_uris": [] }));
    clients.push(json!({ "client_id": "second", "redirect_uris": [as_listed, back_on(after)] }));
    list_providers(&started, &[other(), listed]);

    let attempt = begun(&started);

    let asked = attempt.asked();
    assert_eq!(attempt.page.host_str(), Some("provider.example"));
    assert_eq!(
        (&asked["client_id"], &asked["redirect_uri"]),
        (&"second".to_owned(), &as_listed)
    );
    let page = got(
        free,
        &format!("/Back%20here/?from=app&code=C1&state={}", asked["state"]),
    );
    assert!(page.starts_with("HTTP/1.1 200 OK\r\n"), "{page}");
    let answer = attempt.ended().expect("the attempt succeeds");
    assert_eq!(answer["redirect_uri"], as_listed);
}

#[test]
fn shell_142_a_loopback_address_of_ipv6_takes_the_answer_too() {
    let started = started();
    let port = free_port();
    let uri = format!("http://[::1]:{port}/callback");
    list_providers(&started, &[provider(ENDPOINT, std::slice::from_ref(&uri))]);

    let attempt = begun(&started);

    assert_eq!(attempt.asked()["redirect_uri"], uri);
    let stream = std::net::TcpStream::connect(("::1", port)).expect("the shell listens");
    let own = format!(
        "GET /callback?code=C1&state={} HTTP/1.1\r\n\r\n",
        attempt.state()
    );
    assert!(exchanged(stream, &own).starts_with("HTTP/1.1 200 OK"));
    assert!(attempt.ended().is_ok());
}

#[test]
fn shell_142_an_address_that_names_no_port_takes_the_answer_on_one_that_the_system_gives() {
    // The address as the client lists it, its text on both sides of the port, and the path at which the
    // answer comes.
    let cases = [
        ("http://127.0.0.1/callback", "http://127.0.0.1", "/callback"),
        ("http://127.0.0.1", "http://127.0.0.1", ""),
        ("http://127.0.0.1?a=b", "http://127.0.0.1", "?a=b"),
        (
            "http://127.0.0.1:/a?b=c:80",
            "http://127.0.0.1",
            "/a?b=c:80",
        ),
    ];
    for (listed, before, after) in cases {
        let started = started();
        list_providers(&started, &[provider(ENDPOINT, &[listed.to_owned()])]);

        let attempt = begun(&started);

        let asked = attempt.asked()["redirect_uri"].clone();
        let port: u16 = asked
            .strip_prefix(&format!("{before}:"))
            .and_then(|rest| rest.strip_suffix(after))
            .and_then(|port| port.parse().ok())
            .unwrap_or_else(|| panic!("{asked}"));
        let path = after.split('?').next().filter(|path| !path.is_empty());
        let target = format!("{}?code=C1&state={}", path.unwrap_or("/"), attempt.state());
        assert!(got(port, &target).starts_with("HTTP/1.1 200 OK\r\n"));
        let answer = attempt.ended().expect("the attempt succeeds");
        assert_eq!(answer["redirect_uri"], asked);
    }
}

#[test]
fn shell_142_an_address_that_names_no_port_takes_the_answer_where_those_before_it_are_held() {
    let started = started();
    let taken = free_port();
    let _holds = std::net::TcpListener::bind(("127.0.0.1", taken)).expect("the port is free");
    let any = "http://[::1]/callback".to_owned();
    list_providers(&started, &[provider(ENDPOINT, &[back_on(taken), any])]);

    let attempt = begun(&started);

    let asked = attempt.asked()["redirect_uri"].clone();
    let port: u16 = asked
        .strip_prefix("http://[::1]:")
        .and_then(|rest| rest.strip_suffix("/callback"))
        .and_then(|port| port.parse().ok())
        .unwrap_or_else(|| panic!("{asked}"));
    let stream = std::net::TcpStream::connect(("::1", port)).expect("the shell listens");
    let own = format!(
        "GET /callback?code=C1&state={} HTTP/1.1\r\n\r\n",
        attempt.state()
    );
    assert!(exchanged(stream, &own).starts_with("HTTP/1.1 200 OK"));
    assert_eq!(attempt.ended().expect("it succeeds")["redirect_uri"], asked);
}

/// A provider of another key than the one that the attempts name.
fn other() -> Value {
    let mut other = provider("https://other.example/", &[back_on(free_port())]);
    other["provider"] = json!("google");
    other
}
