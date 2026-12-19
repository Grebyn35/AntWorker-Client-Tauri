//! What the shell sends of the forms that the copy gives a request, and what it reads of the forms
//! that the copy gives an answer: a list of the query, a field that the copy doesn't take, a field
//! of a request's body that the shell alone holds, the refresh, which the window doesn't send, a
//! UUID, a value of an `enum` given as an object that names it, an answer's `ETag` and
//! `Retry-After`, and a body that is a list where the copy gives an object.

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    CHANGE_ROLE, DEVICE_NAME, MEMBERS, PROVIDER, REFRESH, REGISTER, SIGN_IN, USER, WORKSPACE,
    answer, change_role, empty_page, member, members, page, provider_sign_in, refresh, register,
    sent_refused, session, sign_in, signed_in, started,
};

const AUDIT: &str = "GET /v1/workspaces/{workspace_id}/audit-entries";

#[test]
fn shell_020_a_list_of_the_query_is_its_values_apart_by_commas() {
    let started = started();
    started.api.reply(AUDIT, Reply::json(200, &empty_page()));
    let audit = |action: Value| {
        json!({
            "operation": AUDIT,
            "path": { "workspace_id": WORKSPACE },
            "query": { "action": action },
        })
    };

    for action in [
        json!(["member.removed", "member.role_changed"]),
        json!(["member.removed"]),
    ] {
        started.send(audit(action)).expect("the request succeeds");
    }

    let requests = started.api.requests();
    let lists: Vec<Option<Vec<String>>> = requests.iter().map(|r| r.list("action")).collect();
    let list = |values: &[&str]| Some(values.iter().map(|value| (*value).to_owned()).collect());
    assert_eq!(
        lists,
        [
            list(&["member.removed", "member.role_changed"]),
            list(&["member.removed"]),
        ]
    );
    assert_eq!(
        requests[0].sent_query,
        [(
            "action".to_owned(),
            "member.removed,member.role_changed".to_owned()
        )]
    );
}

#[test]
fn shell_020_an_answer_gives_the_window_its_etag_where_the_copy_documents_one() {
    let started = started();
    let mut answers = Vec::new();

    for etag in [Some("\"8\""), Some("W/\"8\""), Some("\"\""), None] {
        let mut reply = Reply::json(200, &member());
        if let Some(etag) = etag {
            reply = reply.header("ETag", etag);
        }
        started.api.reply(CHANGE_ROLE, reply);
        answers.push(started.send(change_role("admin")));
    }
    started
        .api
        .reply(MEMBERS, Reply::json(200, &page()).header("ETag", "\"8\""));
    let undocumented = started.send(members());

    let with_etag = |etag: Option<&str>| {
        answer(CHANGE_ROLE, 200, &member()).map(|mut answered| {
            if let Some(etag) = etag {
                answered["etag"] = json!(etag);
            }
            answered
        })
    };
    assert_eq!(
        answers,
        [
            with_etag(Some("\"8\"")),
            with_etag(Some("W/\"8\"")),
            with_etag(Some("\"\"")),
            with_etag(None)
        ]
    );
    assert_eq!(undocumented, answer(MEMBERS, 200, &page()));
}

#[test]
fn shell_021_a_field_that_the_operation_doesnt_take_in_its_body_path_or_query_sends_nothing() {
    let started = started();
    started.api.reply(CHANGE_ROLE, Reply::json(200, &member()));
    let mut in_body = change_role("admin");
    in_body["body"]["level"] = json!(2);
    let mut in_path = change_role("admin");
    in_path["path"]["team_id"] = json!(WORKSPACE);
    let mut in_query = members();
    in_query["query"] = json!({ "limit": 2, "sort": "name" });

    for request in [in_body, in_path, in_query] {
        assert!(started.send(request.clone()).is_err(), "{request}");
    }

    assert!(started.api.requests().is_empty());
}

/// The values that the window gives for the fields of a request's body that the shell alone holds
/// (SEC-02): of other types than the copy's, and of the copy's types.
fn given_for_held() -> [Value; 2] {
    [
        json!({
            "device_id": 5,
            "device_name": true,
            "device_token": ["W1"],
            "device_tokens": "W1",
        }),
        json!({
            "device_id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
            "device_name": "Grace's laptop",
            "device_token": "W1",
            "device_tokens": ["W1"],
        }),
    ]
}

#[test]
fn shell_021_a_field_that_the_shell_alone_holds_is_passed_over_whatever_the_window_gives() {
    let started = started();
    started
        .device
        .keep_device_store(br#"{"installation_id":"kept_ID-1"}"#);
    let device = json!({ "device_id": "kept_ID-1", "device_name": DEVICE_NAME });
    let mut with_token = device.clone();
    with_token["device_token"] = json!("D1");
    let mut provider = device.clone();
    provider["device_tokens"] = json!(["D1"]);
    // Each request, with what the shell puts in its body while it keeps no token, and once it
    // keeps the session's tokens and a device token beside the hash of the body's address. The
    // window gives a value for each field of the second.
    let requests = [
        (
            SIGN_IN,
            sign_in("ada@example.com"),
            device.clone(),
            with_token,
        ),
        (PROVIDER, provider_sign_in(), device.clone(), provider),
        (
            REGISTER,
            register("ada@example.com", "Ada"),
            device.clone(),
            device,
        ),
    ];

    for kept in [false, true] {
        if kept {
            signed_in(&started, "A1", "R1");
        }
        for (operation, request, none, some) in &requests {
            let put = if kept { some } else { none };
            for given in given_for_held() {
                let mut request = request.clone();
                let mut expected = request["body"].clone();
                for field in some.as_object().into_iter().flat_map(|some| some.keys()) {
                    request["body"][field] = given[field].clone();
                }
                for (field, value) in put.as_object().into_iter().flatten() {
                    expected[field] = value.clone();
                }

                let body = sent_refused(&started, operation, request);

                assert_eq!(body, expected, "{operation}, {given}, kept: {kept}");
            }
        }
    }
}

#[test]
fn shell_021_the_window_sends_no_refresh() {
    let started = started();
    started.api.reply(REFRESH, Reply::json(200, &session()));

    let refused = started
        .send(refresh())
        .expect_err("the window's request of the refresh is refused");

    assert!(refused.is_string(), "{refused}");
    assert!(started.api.requests().is_empty());
}

#[test]
fn shell_021_a_list_where_the_copy_gives_an_object_sends_nothing() {
    let started = started();
    started.api.reply(CHANGE_ROLE, Reply::json(200, &member()));
    started.api.reply(MEMBERS, Reply::json(200, &empty_page()));
    let mut body = change_role("admin");
    body["body"] = json!(["admin"]);
    let mut path = change_role("admin");
    path["path"] = json!([WORKSPACE, USER]);
    let mut query = members();
    query["query"] = json!([2]);
    let whole =
        json!([CHANGE_ROLE, { "workspace_id": WORKSPACE, "user_id": USER }, { "role": "admin" }]);

    let sent: Vec<bool> = [body, path, query, whole]
        .into_iter()
        .map(|request| started.send(request).is_ok())
        .collect();

    assert_eq!(sent, [false; 4]);
    assert!(started.api.requests().is_empty());
}

#[test]
fn shell_021_a_uuid_in_another_form_than_rfc_9562s_text_sends_nothing() {
    let started = started();
    started.api.reply(CHANGE_ROLE, Reply::json(200, &member()));
    let simple = USER.replace('-', "");

    for user in [simple, format!("{{{USER}}}"), format!("urn:uuid:{USER}")] {
        let mut request = change_role("admin");
        request["path"]["user_id"] = json!(user);
        assert!(started.send(request.clone()).is_err(), "{request}");
    }

    assert!(started.api.requests().is_empty());
}

#[test]
fn shell_021_a_value_of_an_enum_given_as_an_object_that_names_it_sends_nothing() {
    let started = started();
    started.api.reply(CHANGE_ROLE, Reply::json(200, &member()));
    started.api.reply(MEMBERS, Reply::json(200, &empty_page()));
    let in_body = |role: Value| {
        let mut request = change_role("admin");
        request["body"]["role"] = role;
        request
    };
    let in_query = |role: Value| {
        let mut request = members();
        request["query"] = json!({ "role": role });
        request
    };
    let named = json!({ "admin": null });

    let sent: Vec<bool> = [
        in_body(named.clone()),
        in_query(named),
        in_body(json!("admin")),
        in_query(json!("admin")),
    ]
    .into_iter()
    .map(|request| started.send(request).is_ok())
    .collect();

    assert_eq!(sent, [false, false, true, true]);
    assert_eq!(started.api.requests().len(), 2);
}

/// The `ETag`s of each answer whose `ETag` is no entity tag of RFC 9110 of the characters `!` to
/// `~`, or one that the answer gives twice.
fn no_entity_tags() -> [&'static [&'static str]; 9] {
    [
        &["8"][..],
        &["\"8"],
        &["W/8"],
        &["w/\"8\""],
        &["\"a b\""],
        &["\"a\"b\""],
        &["\"8\", \"9\""],
        &["\"é\""],
        &["\"8\"", "\"8\""],
    ]
}

#[test]
fn shell_023_an_etag_that_is_no_entity_tag_is_undocumented() {
    let started = started();
    let mut answers = Vec::new();

    for etags in no_entity_tags() {
        let mut reply = Reply::json(200, &member());
        for etag in etags {
            reply = reply.header("ETag", etag);
        }
        started.api.reply(CHANGE_ROLE, reply);
        answers.push(started.send(change_role("admin")));
    }

    assert_eq!(answers, vec![Err(json!({ "kind": "undocumented" })); 9]);
}

#[test]
fn shell_023_an_etag_which_the_copy_doesnt_document_for_the_status_is_passed_over_however_it_is_written()
 {
    let started = started();
    let mut answers = Vec::new();

    for etags in no_entity_tags() {
        let mut reply = Reply::json(200, &page());
        for etag in etags {
            reply = reply.header("ETag", etag);
        }
        started.api.reply(MEMBERS, reply);
        answers.push(started.send(members()));
    }

    let passed_over = answer(MEMBERS, 200, &page());
    assert_eq!(answers, vec![passed_over; 9]);
}

#[test]
fn shell_023_a_retry_after_that_is_no_number_of_seconds_is_undocumented() {
    let started = started();
    let mut answers = Vec::new();

    for waits in [&["+30"][..], &["30", "30"], &["30s"], &[""]] {
        let mut reply = Reply::problem(429, "request.rate_limited", &json!({}));
        for wait in waits {
            reply = reply.header("Retry-After", wait);
        }
        started.api.reply(CHANGE_ROLE, reply);
        answers.push(started.send(change_role("admin")));
    }

    assert_eq!(answers, vec![Err(json!({ "kind": "undocumented" })); 4]);
}

#[test]
fn shell_023_a_body_that_is_a_list_where_the_copy_gives_an_object_is_undocumented() {
    let started = started();
    let listed = json!([
        "https://example.com/ada.png",
        "ada@example.com",
        "2026-12-01T10:00:00Z",
        "Ada",
        "admin",
        USER
    ]);
    started.api.reply(
        CHANGE_ROLE,
        Reply::undocumented(200, "application/json", listed.to_string().into_bytes()),
    );
    let whole = started.send(change_role("admin"));
    let page = json!({ "items": [listed], "next_cursor": null });
    started.api.reply(
        MEMBERS,
        Reply::undocumented(200, "application/json", page.to_string().into_bytes()),
    );
    let inside = started.send(members());

    assert_eq!(whole, Err(json!({ "kind": "undocumented" })));
    assert_eq!(inside, Err(json!({ "kind": "undocumented" })));
}

#[test]
fn shell_023_a_value_of_an_enum_given_as_an_object_that_names_it_is_undocumented() {
    let started = started();
    let mut named = member();
    named["role"] = json!({ "admin": null });
    started.api.reply(
        CHANGE_ROLE,
        Reply::undocumented(200, "application/json", named.to_string().into_bytes()),
    );
    let whole = started.send(change_role("admin"));
    let page = json!({ "items": [named], "next_cursor": null });
    started.api.reply(
        MEMBERS,
        Reply::undocumented(200, "application/json", page.to_string().into_bytes()),
    );
    let inside = started.send(members());

    assert_eq!(whole, Err(json!({ "kind": "undocumented" })));
    assert_eq!(inside, Err(json!({ "kind": "undocumented" })));
}

#[test]
fn shell_023_a_uuid_in_another_form_than_rfc_9562s_text_is_undocumented() {
    let started = started();
    let mut answers = Vec::new();

    for user in [USER.replace('-', ""), format!("{{{USER}}}")] {
        let mut body = member();
        body["user_id"] = json!(user);
        started.api.reply(
            CHANGE_ROLE,
            Reply::undocumented(200, "application/json", body.to_string().into_bytes()),
        );
        answers.push(started.send(change_role("admin")));
    }

    assert_eq!(answers, vec![Err(json!({ "kind": "undocumented" })); 2]);
}
