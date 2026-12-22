//! The tests of the stand-in API's checks against the copy of the contract (TEST-04).

mod trace;

use std::io::Write;
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::sync::Mutex;

use serde_json::{Value, json};

use super::answer::answer;
use super::copy::{self, conforms};
use super::formats::{check_format, pattern};
use super::request::{self, Received};
use super::{StandInApi, State, locked};
use crate::UpdatePlace;

/// Whether `schema` describes `value`.
fn holds(schema: &Value, value: &Value) -> bool {
    conforms(schema, value, "").is_ok()
}

/// The schema of the copy that `pointer` points at.
fn of_the_copy(pointer: &str) -> &'static Value {
    copy::resolved(pointer).expect("the copy holds the schema")
}

#[test]
fn test_04_a_list_of_fewer_or_more_items_than_its_schema_takes_is_refused() {
    let schema = json!({ "type": "array", "minItems": 1, "maxItems": 2 });
    let tokens = of_the_copy("#/components/schemas/ProviderSignInRequest/properties/device_tokens");
    let of = |count: usize| json!((1..=count).map(|n| format!("T{n}")).collect::<Vec<_>>());

    let held: Vec<bool> = [0, 1, 2, 3]
        .into_iter()
        .map(|count| holds(&schema, &of(count)))
        .collect();

    assert_eq!(held, [false, true, true, false]);
    assert!(holds(tokens, &of(20)));
    assert!(!holds(tokens, &of(21)));
}

#[test]
fn test_04_a_name_of_a_field_that_breaks_its_schema_of_names_is_refused() {
    let schema = json!({ "type": "object", "propertyNames": { "type": "string", "maxLength": 2 } });

    assert!(holds(&schema, &json!({ "ab": 1 })));
    assert!(!holds(&schema, &json!({ "ab": 1, "abc": 2 })));
}

#[test]
fn test_04_a_schema_that_holds_a_keyword_that_the_stand_in_doesnt_read_is_refused() {
    let refused = conforms(
        &json!({ "type": "array", "uniqueItems": true }),
        &json!([1]),
        "",
    );

    assert!(
        refused
            .as_ref()
            .is_err_and(|why| why.contains("`uniqueItems`, which the stand-in doesn't read")),
        "{refused:?}"
    );
}

#[test]
fn test_04_a_text_that_breaks_its_pattern_is_refused() {
    let device_id = of_the_copy("#/components/schemas/DeviceId");
    let anywhere = json!({ "type": "string", "pattern": "b" });

    assert!(holds(device_id, &json!("kept_ID-1")));
    assert!(!holds(device_id, &json!("kept ID")));
    assert!(holds(&anywhere, &json!("abc")));
    assert!(!holds(&anywhere, &json!("ac")));
}

#[test]
fn test_04_a_pattern_is_read_as_ecma_262_reads_it() {
    let space = json!({ "type": "string", "pattern": r"^\s$" });
    let no_space = json!({ "type": "string", "pattern": r"^[^\s]$" });
    let any = json!({ "type": "string", "pattern": "^.$" });
    let alike = json!({ "type": "string", "pattern": r"^\x41\.\t$" });

    for (schema, taken, refused) in [
        (
            &space,
            vec![" ", "\t", "\u{FEFF}", "\u{2028}"],
            vec!["\u{85}", "x"],
        ),
        (&no_space, vec!["x", "\u{85}"], vec!["\u{FEFF}", " "]),
        (&alike, vec!["A.\t"], vec!["Ab\t", "a.\t"]),
        (
            &any,
            vec!["a", "\u{85}"],
            vec!["\n", "\r", "\u{2028}", "\u{2029}"],
        ),
    ] {
        for text in taken {
            assert!(holds(schema, &json!(text)), "{schema}: {text:?}");
        }
        for text in refused {
            assert!(!holds(schema, &json!(text)), "{schema}: {text:?}");
        }
    }
}

#[test]
fn test_04_a_pattern_that_ecma_262_and_the_stand_in_read_differently_is_refused() {
    for written in [
        r"\d",
        r"\D",
        r"\w",
        r"\W",
        r"\b",
        r"\B",
        r"\S",
        r"\p{L}",
        r"\P{L}",
        "[[]",
        "[]a]",
        "[^]",
        "[a--b]",
        "[a&&b]",
        "[a~~b]",
        r"a\",
        r"\a",
        r"\A",
        r"\z",
        r"\<",
        r"\>",
        r"\U00000041",
        r"\x{41}",
        r"\u{41}",
    ] {
        let schema = json!({ "type": "string", "pattern": written });

        let refused = conforms(&schema, &json!("a"), "");

        assert!(
            refused
                .as_ref()
                .is_err_and(|why| why.contains("differently") || why.contains("ends in")),
            "{written}: {refused:?}"
        );
    }
}

#[test]
fn test_04_each_pattern_and_each_format_of_the_copy_is_read() {
    let mut patterns = Vec::new();
    let mut formats = Vec::new();
    let mut values = vec![copy::copy()];
    while let Some(value) = values.pop() {
        match value {
            Value::Object(fields) => {
                for (key, field) in fields {
                    match (key.as_str(), field.as_str()) {
                        ("pattern", Some(written)) => patterns.push(written),
                        ("format", Some(named)) => formats.push(named),
                        _ => values.push(field),
                    }
                }
            }
            Value::Array(items) => values.extend(items),
            _ => {}
        }
    }

    assert!(!patterns.is_empty());
    assert!(!formats.is_empty());
    for written in patterns {
        assert!(
            pattern(written).is_ok(),
            "{written}: {:?}",
            pattern(written).err()
        );
    }
    for named in formats {
        assert_eq!(check_format(named, &Value::Null), Ok(()), "{named}");
    }
}

#[test]
fn test_04_a_text_that_is_no_uuid_is_refused_where_the_format_is_uuid() {
    let schema = json!({ "type": "string", "format": "uuid" });
    let uuid = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

    for text in [uuid.to_owned(), uuid.to_uppercase()] {
        assert!(holds(&schema, &json!(text)), "{text}");
    }
    for text in [
        uuid.replace('-', ""),
        format!("{{{uuid}}}"),
        format!("urn:uuid:{uuid}"),
        uuid[..35].to_owned(),
        format!("{}g", &uuid[..35]),
        "0a1b2c3d4-e5f-4a6b-8c7d-9e0f1a2b3c4d".to_owned(),
        String::new(),
    ] {
        assert!(!holds(&schema, &json!(text)), "{text}");
    }
}

#[test]
fn test_04_a_date_time_is_a_time_of_rfc_3339() {
    let schema = json!({ "type": "string", "format": "date-time" });
    let taken = [
        "2026-12-11T10:00:00Z",
        "2026-12-11t10:00:00z",
        "2026-12-11T10:00:00.123456789+05:30",
        "2026-12-11T10:00:00-00:00",
        "2024-02-29T00:00:00Z",
        "2000-02-29T00:00:00Z",
        "2026-04-30T23:59:59Z",
        "1998-12-31T23:59:60Z",
        "1998-12-31T15:59:60-08:00",
    ];
    let refused = [
        "2026-12-11T10:00:00",
        "2026-12-11 10:00:00Z",
        "2026-12-11Tzzzzzzzzz",
        "2026-12-11T10:00:00.Z",
        "2026-12-11T10:00:00ZZ",
        "2026-12-11T10:00:00+0530",
        "2026-12-11T10:00:00+24:00",
        "2026-12-11T10:00:00+05:60",
        "2026-13-01T00:00:00Z",
        "2026-00-01T00:00:00Z",
        "2026-12-00T00:00:00Z",
        "2026-04-31T00:00:00Z",
        "2025-02-29T00:00:00Z",
        "1900-02-29T00:00:00Z",
        "2026-12-11T24:00:00Z",
        "2026-12-11T10:60:00Z",
        "2026-12-11T10:00:61Z",
        "1998-12-31T23:58:60Z",
        "1998-12-31T23:59:60+01:00",
    ];

    for text in taken {
        assert!(holds(&schema, &json!(text)), "{text}");
    }
    for text in refused {
        assert!(!holds(&schema, &json!(text)), "{text}");
    }
}

#[test]
fn test_04_a_number_of_int32_or_int64_is_one_that_its_bits_hold() {
    let int32 = json!({ "type": "integer", "format": "int32" });
    let int64 = json!({ "type": "integer", "format": "int64" });
    let past_int64 = u64::try_from(i64::MAX).expect("a positive number") + 1;

    assert!(holds(&int32, &json!(i32::MAX)));
    assert!(holds(&int32, &json!(i32::MIN)));
    assert!(!holds(&int32, &json!(i64::from(i32::MAX) + 1)));
    assert!(!holds(&int32, &json!(i64::from(i32::MIN) - 1)));
    assert!(holds(&int64, &json!(i64::MAX)));
    assert!(holds(&int64, &json!(i64::MIN)));
    assert!(!holds(&int64, &json!(past_int64)));
}

#[test]
fn test_04_a_format_that_the_stand_in_doesnt_read_is_refused_and_binary_and_password_say_nothing() {
    let refused = conforms(
        &json!({ "type": "string", "format": "email" }),
        &json!("a"),
        "",
    );

    assert!(
        refused
            .as_ref()
            .is_err_and(|why| why.contains("doesn't read")),
        "{refused:?}"
    );
    for named in ["binary", "password"] {
        assert!(holds(
            &json!({ "type": "string", "format": named }),
            &json!("any text")
        ));
    }
}

/// A request of `method` to `path`, with `headers`, each by its name in small letters, and the
/// body `body`.
fn received(method: &str, path: &str, headers: &[(&str, &str)], body: &[u8]) -> Received {
    Received {
        method: method.to_owned(),
        path: path.to_owned(),
        query: Vec::new(),
        sent_query: Vec::new(),
        headers: headers
            .iter()
            .map(|(name, value)| ((*name).to_owned(), (*value).to_owned()))
            .collect(),
        body: body.to_vec(),
    }
}

#[test]
fn test_04_a_header_that_the_operation_doesnt_take_lacks_or_whose_value_breaks_its_schema_is_refused()
 {
    let json = ("content-type", "application/json");
    let key = (
        "idempotency-key",
        "\"5f0c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b\"",
    );
    let create = |headers: &[(&str, &str)]| {
        request::check(&received(
            "POST",
            "/v1/workspaces",
            headers,
            br#"{"name":"Acme"}"#,
        ))
    };
    let reset = |header: (&str, &str)| {
        request::check(&received(
            "POST",
            "/v1/password-resets",
            &[json, header],
            br#"{"email":"ada@example.com"}"#,
        ))
    };

    let keyed = create(&[json, key]);
    let unquoted = create(&[json, ("idempotency-key", "5f0c2a8e")]);
    let reset_keyed = reset(key);
    let reset_matched = reset(("if-match", "\"7\""));
    let unnamed = request::check(&received(
        "POST",
        "/v1/users/me/files",
        &[("content-type", "application/octet-stream")],
        b"bytes",
    ));

    assert_eq!(keyed, Ok("POST /v1/workspaces".to_owned()));
    assert!(
        unquoted
            .as_ref()
            .is_err_and(|why| why.contains("idempotency-key")),
        "{unquoted:?}"
    );
    assert!(
        reset_keyed
            .as_ref()
            .is_err_and(|why| why.contains("doesn't take")),
        "{reset_keyed:?}"
    );
    assert!(
        reset_matched
            .as_ref()
            .is_err_and(|why| why.contains("doesn't take")),
        "{reset_matched:?}"
    );
    assert!(
        unnamed
            .as_ref()
            .is_err_and(|why| why.contains("lacks the header `Content-Disposition`")),
        "{unnamed:?}"
    );
}

/// The stand-in's end of a connection whose other end wrote `written`, and closed.
fn connection(written: &[u8]) -> TcpStream {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).expect("a loopback port is free");
    let mut other = TcpStream::connect(listener.local_addr().expect("an address"))
        .expect("the listener takes a connection");
    other.write_all(written).expect("the bytes are written");
    drop(other);
    listener.accept().expect("a connection comes").0
}

#[test]
fn test_04_bytes_that_are_no_whole_request_are_refused() {
    for written in [
        &b"GARBAGE\r\n\r\n"[..],
        b"GET /v1/capabilities HTTP/1.1\r\nno colon\r\n\r\n",
        b"GET /v1/capabilities?a=%zz HTTP/1.1\r\n\r\n",
        b"GET /v1/capabilities?a=%ff HTTP/1.1\r\n\r\n",
        b"POST /v1/password-resets HTTP/1.1\r\nContent-Length: many\r\n\r\n",
        b"POST /v1/password-resets HTTP/1.1\r\nContent-Length: 10\r\n\r\n{}",
        b"GET /v1/capabilities HTTP/1.1\r\n",
        b"GET /v1/capabilities HTTP/1.1\r\nHost: x\r\n",
        b"GET /v1/capabilities HTTP/1.1\r\nHost: x",
        b"GET /v1/capabilities HTTP/1.1\r\nHost: x\r\n\r",
        b"GET /v1/capabilities HTTP/1.1\r\nHost: \xff\r\n\r\n",
    ] {
        let state = Mutex::new(State::default());

        answer(connection(written), &state);

        let state = locked(&state);
        assert_eq!(
            state.refused,
            ["bytes that are no whole request of HTTP/1.1"],
            "{}",
            String::from_utf8_lossy(written)
        );
        assert!(state.received.is_empty());
    }
}

#[test]
fn test_04_a_connection_that_ends_before_its_first_byte_holds_no_request() {
    let state = Mutex::new(State::default());

    answer(connection(b""), &state);

    let state = locked(&state);
    assert!(state.refused.is_empty());
    assert!(state.received.is_empty());
}

#[test]
fn test_05_a_stand_in_that_was_dropped_has_let_its_port_go() {
    let first = StandInApi::start();
    let port = first.address.port();
    drop(first);
    // Each start on the port fails where the one before it still listens.
    for _ in 0..200 {
        drop(StandInApi::start_on(port));
        drop(UpdatePlace::start_on(port));
    }
}
