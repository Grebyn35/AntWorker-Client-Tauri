//! What a provider's answer gives the window, and what the browser shows of it.

use serde_json::{Value, json};

use crate::support::providers::{
    asks, back_on, begun_on_a_port, begun_with, got, wait_until_nothing_listens,
};
use crate::support::{Started, started};

/// How an attempt ends whose answer holds `parameters`, beside its `state`.
fn ended_by(started: &Started, parameters: &str) -> Result<Value, Value> {
    let (port, attempt) = begun_on_a_port(started);
    let page = got(
        port,
        &format!("/callback?{parameters}&state={}", attempt.state()),
    );
    assert!(
        page.starts_with("HTTP/1.1 200 OK\r\n"),
        "{parameters}: {page}"
    );
    let ended = attempt.ended();
    wait_until_nothing_listens(port);
    ended
}

#[test]
fn shell_144_the_code_goes_to_the_window_with_what_the_api_takes_beside_it() {
    let started = started();
    let (port, attempt) = begun_on_a_port(&started);

    got(
        port,
        &format!("/callback?state={}&code=a%2Fb+c&scope=x", attempt.state()),
    );

    let answer = attempt.ended().expect("the attempt succeeds");
    let fields: Vec<&String> = answer.as_object().expect("an object").keys().collect();
    assert_eq!(
        fields,
        ["code", "code_verifier", "provider", "redirect_uri"]
    );
    assert_eq!(answer["provider"], "github");
    assert_eq!(answer["code"], "a/b c");
    assert_eq!(answer["redirect_uri"], back_on(port));
}

#[test]
fn shell_144_a_person_who_says_no_at_the_provider_cancels_the_attempt() {
    let started = started();

    let ended = ended_by(&started, "error=access_denied&error_description=No");

    assert_eq!(ended, Err(json!("cancelled")));
    assert_eq!(started.wait_for_line("provider.ended")["how"], "cancelled");
}

#[test]
fn shell_144_any_other_answer_of_the_provider_is_refused() {
    let started = started();
    let long = format!("code={}", "c".repeat(2_049));
    let long_of_two_bytes_each = format!("code={}", "%C3%A9".repeat(2_049));

    for parameters in [
        "error=server_error",
        "error=Access_Denied",
        "error=access_denied&error=access_denied",
        "code=C1&error=access_denied",
        "code=C1&code=C1",
        "code=",
        "Code=C1",
        "scope=x",
        &long,
        &long_of_two_bytes_each,
    ] {
        assert_eq!(
            ended_by(&started, parameters),
            Err(json!("refused")),
            "{parameters}"
        );
    }

    assert_eq!(started.wait_for_line("provider.ended")["how"], "refused");
    for code in ["c", &"c".repeat(2_048), &"%C3%A9".repeat(2_048)] {
        assert!(
            ended_by(&started, &format!("code={code}")).is_ok(),
            "{code}"
        );
    }
}

#[test]
fn shell_144_the_browser_shows_the_words_that_the_window_gave_as_text_under_the_products_name() {
    let started = started();
    let (port, first) = begun_on_a_port(&started);
    let attempt = begun_with(
        &started,
        json!({
            "provider": "github",
            "page": {
                "language": "en\" onload=\"alert(1)",
                "title": "Back <b>to</b> the app",
                "line": "You & I can close this.",
            },
        }),
    );
    assert_eq!(first.ended(), Err(json!("given_up")));

    let page = got(
        port,
        &format!("/callback?code=C1&state={}", attempt.state()),
    );

    let (head, body) = page.split_once("\r\n\r\n").expect("an answer has a head");
    for header in [
        "Content-Type: text/html; charset=utf-8",
        "Cache-Control: no-store",
        "Referrer-Policy: no-referrer",
        "Connection: close",
        &format!("Content-Length: {}", body.len()),
    ] {
        assert!(head.lines().any(|line| line == header), "{header}: {head}");
    }
    let product = &started.app.package_info().name;
    for written in [
        "<html lang=\"en&quot; onload=&quot;alert(1)\">",
        &format!("<title>{product}</title>"),
        "<h1>Back &lt;b&gt;to&lt;/b&gt; the app</h1>",
        "<p>You &amp; I can close this.</p>",
    ] {
        assert!(body.contains(written), "{written}: {body}");
    }
    assert!(attempt.ended().is_ok());
}

#[test]
fn shell_144_words_of_another_form_begin_no_attempt() {
    let started = started();
    let (port, attempt) = begun_on_a_port(&started);

    for input in [
        json!({ "provider": "github" }),
        json!({ "provider": "github", "page": { "language": "en", "title": "Back" } }),
        json!({ "provider": 1, "page": asks("Back", "Close")["page"] }),
        json!({ "provider": "github", "page": { "language": "en", "title": "B", "line": "C", "url": "x" } }),
    ] {
        let refused = started.command("continue_with", input.clone());
        assert!(
            refused.is_err_and(|why| why.as_str().is_some_and(|why| why.contains("invalid args"))),
            "{input}"
        );
    }

    assert_eq!(started.device.opened().len(), 1);
    assert!(!attempt.has_ended());
    got(
        port,
        &format!("/callback?code=C1&state={}", attempt.state()),
    );
    assert!(attempt.ended().is_ok());
}
