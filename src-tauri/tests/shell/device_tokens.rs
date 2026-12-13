//! The device tokens: what the shell keeps of an answer, beside what, what the sign-ins carry, and
//! what the system's store of secrets holds.

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    PROVIDER, SIGN_IN, SecretCall, Started, USER, app, provider_sign_in, register, session_with,
    sign_in, started, wait_for,
};

/// The name under which the store of secrets holds the device tokens.
const DEVICE_TOKENS: &str = "device_tokens";

const SECOND_FACTOR: &str = "POST /v1/sessions/second-factor";

/// Grace's ID, beside Ada's, which is the support's [`USER`].
const GRACE: &str = "1b2c3d4e-5f60-4b7c-8d9e-0f1a2b3c4d5e";

/// SHA-256's hashes of `ada@example.com` and `grace@example.com`, as `hashlib` gives them.
const ADA_HASH: &str = "b5fc85e55755f9e0d030a10ab4429b6b2944855f9a0d60077fe832becbc41d72";
const GRACE_HASH: &str = "b533d4547eaa5a0fa955965a1ca393ccd2ea013032a105726f232eb41bddc4fa";

/// The user's ID of the `n`th account of a test that needs many.
fn user(n: usize) -> String {
    format!("00000000-0000-4000-8000-{n:012}")
}

/// A session of the account `user_id`, as `SessionResponse` holds one, with `device_token`.
fn session_of(user_id: &str, device_token: &str) -> Value {
    session_with(&json!({ "user_id": user_id, "device_token": device_token }))
}

/// Sends `request`, a sign-in, where the API answers it with a session of the account `user_id`
/// with `device_token`.
fn signed_in(started: &Started, request: Value, user_id: &str, device_token: &str) {
    let operation = request["operation"]
        .as_str()
        .expect("a request names its operation")
        .to_owned();
    let answer = session_of(user_id, device_token);
    started.api.reply(&operation, Reply::json(201, &answer));
    started.send(request).expect("the sign-in succeeds");
}

/// The answer of a sign-in with the password that asks for the second factor of `challenge`.
fn challenge(challenge: &str) -> Value {
    json!({ "challenge": challenge, "expires_at": "2026-12-11T10:05:00Z" })
}

/// The window's request of [`SECOND_FACTOR`], which completes the sign-in of `challenge`.
fn complete(challenge: &str) -> Value {
    json!({ "operation": SECOND_FACTOR, "body": { "challenge": challenge, "code": "123456" } })
}

/// An entry of the store's device tokens: of `user_id`, beside `email_hash` where it is some.
fn entry(user_id: &str, email_hash: Option<&str>, device_token: &str) -> Value {
    let mut entry = json!({ "user_id": user_id, "device_token": device_token });
    if let Some(hash) = email_hash {
        entry["email_hash"] = json!(hash);
    }
    entry
}

/// The device tokens of 19 accounts, the newest first, as the store holds them: Ada's of 64
/// characters, beside her address's hash, 17 others of 64 characters, and the oldest, of `oldest`
/// characters.
fn filled(oldest: usize) -> Value {
    let mut entries = vec![entry(USER, Some(ADA_HASH), &"d".repeat(64))];
    entries.extend((1..=17).map(|n| entry(&user(n), None, &"t".repeat(64))));
    entries.push(entry(&user(18), None, &"o".repeat(oldest)));
    json!(entries)
}

/// Puts `entries` into the store as the device tokens, as an earlier start of the app would have.
fn held(started: &Started, entries: &Value) {
    started
        .device
        .keep_secret(&app(started), DEVICE_TOKENS, &entries.to_string());
}

/// Waits until the store holds `entries` as the device tokens, and gives the text that it holds.
fn wait_until_stored(started: &Started, entries: &Value) -> String {
    let app = app(started);
    wait_for(
        "the store holds the device tokens that the test expects",
        || {
            started
                .device
                .secret(&app, DEVICE_TOKENS)
                .filter(|text| serde_json::from_str::<Value>(text).ok().as_ref() == Some(entries))
        },
    )
}

/// The body of the last request that the API took.
fn last_body(started: &Started) -> Value {
    started
        .api
        .requests()
        .last()
        .expect("the API took a request")
        .json()
}

#[test]
fn shell_039_a_device_token_is_kept_as_its_accounts_newest_in_place_of_the_one_before() {
    let started = started();

    signed_in(&started, sign_in("ada@example.com"), USER, "D1");
    signed_in(&started, sign_in("grace@example.com"), GRACE, "G1");
    wait_until_stored(
        &started,
        &json!([
            entry(GRACE, Some(GRACE_HASH), "G1"),
            entry(USER, Some(ADA_HASH), "D1")
        ]),
    );
    signed_in(&started, sign_in("ada@example.com"), USER, "D2");

    wait_until_stored(
        &started,
        &json!([
            entry(USER, Some(ADA_HASH), "D2"),
            entry(GRACE, Some(GRACE_HASH), "G1")
        ]),
    );
}

#[test]
fn shell_039_a_device_token_of_1_or_64_characters_is_kept_and_none_of_0_or_of_65_which_the_copy_doesnt_document()
 {
    let started = started();
    let longest = "t".repeat(64);

    signed_in(&started, sign_in("ada@example.com"), USER, "x");
    signed_in(&started, sign_in("grace@example.com"), GRACE, &longest);
    wait_until_stored(
        &started,
        &json!([
            entry(GRACE, Some(GRACE_HASH), &longest),
            entry(USER, Some(ADA_HASH), "x")
        ]),
    );
    let longer = session_of(USER, &"t".repeat(65)).to_string().into_bytes();
    let longer = Reply::undocumented(201, "application/json", longer);
    started.api.reply(SIGN_IN, longer);
    started
        .send(sign_in("ada@example.com"))
        .expect("the sign-in succeeds");
    signed_in(&started, sign_in("ada@example.com"), USER, "");
    started
        .api
        .reply(SIGN_IN, Reply::json(201, &session_of(USER, "D9")));
    started
        .send(sign_in("ada@example.com"))
        .expect("the sign-in succeeds");

    // The last sign-in carries the token of 1 character, which the two before it left.
    assert_eq!(last_body(&started)["device_token"], "x");
}

#[test]
fn shell_039_the_window_gets_no_device_token() {
    let started = started();
    started
        .api
        .reply(PROVIDER, Reply::json(201, &session_of(USER, "D1")));

    let answer = started
        .send(provider_sign_in())
        .expect("the sign-in succeeds");

    assert_eq!(answer["body"].get("device_token"), None);
    wait_until_stored(&started, &json!([entry(USER, None, "D1")]));
}

#[test]
fn shell_040_a_sign_in_and_a_registration_keep_the_hash_of_their_address() {
    let started = started();

    signed_in(&started, sign_in(" \tAda@Example.COM \n"), USER, "D1");
    signed_in(
        &started,
        register("\u{c}\rgrace@example.com\r\u{c}", "Grace"),
        GRACE,
        "G1",
    );

    wait_until_stored(
        &started,
        &json!([
            entry(GRACE, Some(GRACE_HASH), "G1"),
            entry(USER, Some(ADA_HASH), "D1")
        ]),
    );
}

#[test]
fn shell_040_the_second_factor_keeps_the_hash_of_the_last_sign_in_that_answered_its_challenge() {
    let started = started();
    started.api.replies(
        SIGN_IN,
        vec![
            Reply::json(200, &challenge("C1")),
            Reply::json(200, &challenge("C2")),
        ],
    );
    started
        .send(sign_in("ada@example.com"))
        .expect("a challenge");
    started
        .send(sign_in("grace@example.com"))
        .expect("a challenge");

    signed_in(&started, complete("C2"), GRACE, "G1");
    signed_in(&started, complete("C1"), USER, "D1");

    wait_until_stored(
        &started,
        &json!([
            entry(USER, None, "D1"),
            entry(GRACE, Some(GRACE_HASH), "G1")
        ]),
    );
}

#[test]
fn shell_040_a_sign_in_answered_with_a_session_between_a_challenge_and_its_completion_leaves_the_challenges_hash()
 {
    let started = started();
    started.api.replies(
        SIGN_IN,
        vec![
            Reply::json(200, &challenge("C1")),
            Reply::json(201, &session_of(GRACE, "G1")),
        ],
    );
    started
        .send(sign_in("ada@example.com"))
        .expect("a challenge");
    started
        .send(sign_in("grace@example.com"))
        .expect("a session");

    signed_in(&started, complete("C1"), USER, "D1");

    wait_until_stored(
        &started,
        &json!([
            entry(USER, Some(ADA_HASH), "D1"),
            entry(GRACE, Some(GRACE_HASH), "G1")
        ]),
    );
}

#[test]
fn shell_040_another_request_keeps_the_hash_that_its_account_had_and_none_where_it_had_none() {
    let started = started();
    signed_in(&started, sign_in("ada@example.com"), USER, "D1");

    signed_in(&started, provider_sign_in(), USER, "D2");
    signed_in(&started, provider_sign_in(), GRACE, "G1");

    wait_until_stored(
        &started,
        &json!([entry(GRACE, None, "G1"), entry(USER, Some(ADA_HASH), "D2")]),
    );
}

#[test]
fn shell_041_a_sign_in_carries_the_newest_token_of_its_address_and_none_where_none_is_kept() {
    let started = started();
    held(
        &started,
        &json!([
            entry(GRACE, Some(GRACE_HASH), "G1"),
            entry(&user(1), Some(ADA_HASH), "D2"),
            entry(USER, Some(ADA_HASH), "D1"),
        ]),
    );
    started
        .api
        .reply(SIGN_IN, Reply::json(201, &session_with(&json!({}))));

    started
        .send(sign_in("ADA@example.com "))
        .expect("the sign-in succeeds");
    let ada = last_body(&started);
    started
        .send(sign_in("bob@example.com"))
        .expect("the sign-in succeeds");
    let bob = last_body(&started);

    assert_eq!(ada["device_token"], "D2");
    assert_eq!(bob.get("device_token"), None);
}

#[test]
fn shell_041_a_providers_sign_in_carries_each_token_the_newest_first_and_none_where_none_is_kept() {
    let empty = started();
    empty
        .api
        .reply(PROVIDER, Reply::json(201, &session_with(&json!({}))));

    empty
        .send(provider_sign_in())
        .expect("the sign-in succeeds");

    assert_eq!(last_body(&empty).get("device_tokens"), None);
    drop(empty);
    let started = started();
    held(
        &started,
        &json!([entry(GRACE, None, "G1"), entry(USER, Some(ADA_HASH), "D1")]),
    );
    started
        .api
        .reply(PROVIDER, Reply::json(201, &session_with(&json!({}))));

    started
        .send(provider_sign_in())
        .expect("the sign-in succeeds");

    assert_eq!(last_body(&started)["device_tokens"], json!(["G1", "D1"]));
}

#[test]
fn shell_042_the_store_keeps_20_device_tokens_the_newest() {
    let started = started();
    let kept: Vec<Value> = (1..=20)
        .map(|n| entry(&user(n), None, &format!("T{n}")))
        .collect();
    held(&started, &json!(kept));

    signed_in(&started, provider_sign_in(), USER, "D1");

    let mut expected = vec![entry(USER, None, "D1")];
    expected.extend(kept[..19].iter().cloned());
    wait_until_stored(&started, &json!(expected));
}

#[test]
fn shell_042_the_store_keeps_the_newest_device_tokens_that_fit_in_2560_bytes() {
    for (oldest, expected_count) in [(16, 19), (17, 18)] {
        let started = started();
        let mut kept: Vec<Value> = (1..=17)
            .map(|n| entry(&user(n), None, &"t".repeat(64)))
            .collect();
        kept.push(entry(&user(18), None, &"o".repeat(oldest)));
        held(&started, &json!(kept));
        let token = "d".repeat(64);

        signed_in(&started, sign_in("ada@example.com"), USER, &token);

        let mut expected = vec![entry(USER, Some(ADA_HASH), &token)];
        expected.extend(kept.iter().take(expected_count - 1).cloned());
        let text = wait_until_stored(&started, &json!(expected));
        assert!(text.len() <= 2560, "{}", text.len());
        if oldest == 16 {
            assert_eq!(text.len(), 2560);
        }
    }
}

#[test]
fn shell_043_the_first_request_carries_the_device_tokens_that_the_store_held() {
    let started = started();
    let stored = filled(16);
    assert_eq!(stored.to_string().len(), 2560);
    held(&started, &stored);
    started
        .api
        .reply(SIGN_IN, Reply::json(201, &session_with(&json!({}))));

    started
        .send(sign_in("ada@example.com"))
        .expect("the sign-in succeeds");

    assert_eq!(last_body(&started)["device_token"], "d".repeat(64));
}

#[test]
fn shell_043_the_first_request_carries_each_of_20_device_tokens_that_the_store_held() {
    let started = started();
    let kept: Vec<Value> = (1..=20)
        .map(|n| entry(&user(n), None, &format!("T{n}")))
        .collect();
    held(&started, &json!(kept));
    started
        .api
        .reply(PROVIDER, Reply::json(201, &session_with(&json!({}))));

    started
        .send(provider_sign_in())
        .expect("the sign-in succeeds");

    let tokens: Vec<String> = (1..=20).map(|n| format!("T{n}")).collect();
    assert_eq!(last_body(&started)["device_tokens"], json!(tokens));
}

#[test]
fn shell_043_what_the_store_held_in_another_form_is_no_device_tokens() {
    let one = entry(USER, Some(ADA_HASH), "D1").to_string();
    let many: Vec<Value> = (1..=21)
        .map(|n| entry(&user(n), None, &format!("T{n}")))
        .collect();
    let long = filled(17).to_string();
    assert_eq!(long.len(), 2561);
    for text in [
        format!(r#"[{{"user_id":"{USER}","device_token":"D1","device_token":"D2"}}]"#),
        format!(r#"[{{"user_id":"{USER}","device_token":"D1","email":"ada@example.com"}}]"#),
        format!(r#"[{{"user_id":"{USER}"}}]"#),
        r#"[{"user_id":"ada","device_token":"D1"}]"#.to_owned(),
        format!(r#"[{{"user_id":"{{{USER}}}","device_token":"D1"}}]"#),
        format!(r#"[{{"user_id":"{USER}","device_token":7}}]"#),
        format!(
            r#"[{{"user_id":"{USER}","device_token":"{}"}}]"#,
            "t".repeat(65)
        ),
        format!(
            r#"[{{"user_id":"{USER}","email_hash":"{}","device_token":"D1"}}]"#,
            ADA_HASH.to_uppercase()
        ),
        format!("[{one},{one}]"),
        json!(many).to_string(),
        long,
        one.clone(),
        format!("[{one}"),
    ] {
        let started = started();
        started
            .device
            .keep_secret(&app(&started), DEVICE_TOKENS, &text);
        started
            .api
            .reply(PROVIDER, Reply::json(201, &session_with(&json!({}))));

        started
            .send(provider_sign_in())
            .expect("the sign-in succeeds");

        assert_eq!(last_body(&started).get("device_tokens"), None, "{text}");
        let line = started.wait_for_line("secrets.failed");
        assert_eq!(line["secret"], DEVICE_TOKENS, "{text}");
        assert_eq!(line["what"], "read", "{text}");
        assert_eq!(line["kind"], "Unreadable", "{text}");
    }
}

#[test]
fn shell_032_a_failed_read_of_the_device_tokens_is_a_line_and_none_is_sent() {
    let started = started();
    held(&started, &json!([entry(USER, Some(ADA_HASH), "D1")]));
    started.device.fail_secrets(SecretCall::Read);
    started
        .api
        .reply(SIGN_IN, Reply::json(201, &session_with(&json!({}))));

    started
        .send(sign_in("ada@example.com"))
        .expect("the sign-in succeeds");

    assert_eq!(last_body(&started).get("device_token"), None);
    let lines = started.wait_for_lines("secrets.failed", 2);
    let line = lines
        .iter()
        .find(|line| line["secret"] == DEVICE_TOKENS)
        .expect("a line of the device tokens");
    assert_eq!(line["what"], "read");
    assert_eq!(line["kind"], "TestFailure");
}

#[test]
fn shell_032_a_failed_write_of_the_device_tokens_is_a_line_and_leaves_what_the_store_held() {
    let started = started();
    let before = json!([entry(GRACE, Some(GRACE_HASH), "G1")]);
    held(&started, &before);
    started.device.fail_secrets(SecretCall::Write);

    signed_in(&started, provider_sign_in(), USER, "D1");
    started
        .api
        .reply(PROVIDER, Reply::json(201, &session_with(&json!({}))));
    started
        .send(provider_sign_in())
        .expect("the sign-in succeeds");

    let line = started.wait_for_line("secrets.failed");
    assert_eq!(line["secret"], DEVICE_TOKENS);
    assert_eq!(line["what"], "write");
    assert_eq!(line["kind"], "TestFailure");
    assert_eq!(wait_until_stored(&started, &before), before.to_string());
    assert_eq!(last_body(&started)["device_tokens"], json!(["D1", "G1"]));
}
