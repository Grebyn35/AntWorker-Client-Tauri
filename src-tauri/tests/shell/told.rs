//! When the shell tells `startup` of a refusal of a step that the account owes or of a feature
//! that is off, and ends the request as answered (SHELL-055).

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    CREATE, REFRESH, RESET, answered, create, expired, joined, plain, refreshes, refusal, refused,
    refused_undocumented, renewed, reset, send_aside, signed_in, signed_in_again, started,
    wait_for, workspace,
};

/// The request of the proof of the email address, which documents `request.feature_disabled`
/// and `request.access_token_expired`.
const VERIFICATION: &str = "POST /v1/users/me/email/verification";

/// A code of SHELL-055 and a request whose operation the copy documents it for: `status`, with
/// which the copy documents the code for the operation, `other`, with which it documents another
/// code for the operation and not this one, and the message that tells the window of a refusal of
/// the code (STARTUP-020).
struct Case {
    operation: &'static str,
    request: Value,
    code: &'static str,
    status: u16,
    other: u16,
    message: &'static str,
}

/// The code of a step that the account owes, and the code of a feature that is off.
fn cases() -> [Case; 2] {
    [
        Case {
            operation: CREATE,
            request: create("Acme"),
            code: "request.email_unverified",
            status: 403,
            other: 409,
            message: "step_owed",
        },
        Case {
            operation: VERIFICATION,
            request: plain(VERIFICATION),
            code: "request.feature_disabled",
            status: 503,
            other: 500,
            message: "feature_disabled",
        },
    ]
}

#[test]
fn shell_055_a_step_that_the_account_owes_ends_the_request_as_answered() {
    for code in [
        "request.email_unverified",
        "request.second_factor_setup_required",
    ] {
        let started = started();
        signed_in(&started, "A1", "R1");
        started.api.reply(CREATE, refused(403, code));

        assert_eq!(started.send(create("Acme")), answered(code), "{code}");
    }
}

#[test]
fn shell_055_a_feature_that_is_off_ends_the_request_as_answered_also_where_it_carried_no_token() {
    let started = started();
    started
        .api
        .reply(RESET, refused(503, "request.feature_disabled"));

    assert_eq!(started.send(reset()), answered("request.feature_disabled"));
}

#[test]
fn shell_055_a_try_that_carried_another_access_token_than_the_one_kept_ends_as_answered() {
    let started = started();
    signed_in(&started, "A1", "R1");
    let owed = started.messages("step_owed");
    started.api.replies(
        CREATE,
        vec![
            refused(403, "request.email_unverified").held(),
            Reply::json(201, &workspace("Acme")),
        ],
    );
    let ending = send_aside(&started, create("Acme"));
    assert_eq!(started.api.wait_for_requests(2).len(), 2);

    signed_in_again(&started, "A2", "R2");
    started.api.release();

    assert_eq!(
        joined("the request ends", ending),
        answered("request.email_unverified")
    );
    wait_for("the window is told that the account owes a step", || {
        owed.try_recv().ok()
    });
    // The two sign-ins and the one try of the request, which isn't sent again.
    assert_eq!(started.api.requests().len(), 3);
}

#[test]
fn shell_055_a_try_that_carried_none_while_a_token_is_kept_ends_as_answered() {
    let started = started();
    let off = started.messages("feature_disabled");
    started.api.replies(
        VERIFICATION,
        vec![
            refused(503, "request.feature_disabled").held(),
            refused(500, "request.internal_error"),
        ],
    );
    let ending = send_aside(&started, plain(VERIFICATION));
    assert_eq!(started.api.wait_for_requests(1).len(), 1);

    signed_in_again(&started, "A1", "R1");
    started.api.release();

    assert_eq!(
        joined("the request ends", ending),
        answered("request.feature_disabled")
    );
    wait_for("the window is told that a feature is off", || {
        off.try_recv().ok()
    });
    // The one try of the request, which isn't sent again, and the sign-in.
    assert_eq!(started.api.requests().len(), 2);
}

#[test]
fn shell_055_a_code_that_the_copy_doesnt_document_for_the_operation_ends_as_the_refusal() {
    let started = started();
    signed_in(&started, "A1", "R1");
    let told = started.messages("feature_disabled");
    started.api.reply(
        CREATE,
        refused_undocumented(503, "request.feature_disabled"),
    );

    let ended = started.send(create("Acme"));

    assert_eq!(ended, refusal(503, "request.feature_disabled", &json!({})));
    assert!(told.try_recv().is_err());
}

#[test]
fn shell_055_the_request_sent_again_after_a_refresh_tells_startup_and_ends_as_answered_where_it_is_refused_so()
 {
    for case in cases() {
        let started = started();
        signed_in(&started, "A1", "R1");
        let messages = started.messages(case.message);
        started.api.replies(
            case.operation,
            vec![expired(), refused(case.status, case.code)],
        );
        started.api.reply(REFRESH, renewed("A2", "R2"));

        let ended = started.send(case.request);

        assert_eq!(ended, answered(case.code), "{}", case.code);
        assert_eq!(refreshes(&started).len(), 1, "{}", case.code);
        wait_for("the window is told of the refusal", || {
            messages.try_recv().ok()
        });
    }
}

#[test]
fn shell_055_a_refusal_with_a_status_that_the_copy_doesnt_document_for_its_code_ends_as_the_refusal()
 {
    for case in cases() {
        let started = started();
        signed_in(&started, "A1", "R1");
        let messages = started.messages(case.message);
        started
            .api
            .reply(case.operation, refused_undocumented(case.other, case.code));

        let ended = started.send(case.request);

        assert_eq!(
            ended,
            refusal(case.other, case.code, &json!({})),
            "{}",
            case.code
        );
        assert!(messages.try_recv().is_err(), "{}", case.code);
    }
}

#[test]
fn shell_055_a_refusal_of_the_request_sent_again_with_a_status_that_the_copy_doesnt_document_for_its_code_ends_as_the_refusal()
 {
    for case in cases() {
        let started = started();
        signed_in(&started, "A1", "R1");
        let messages = started.messages(case.message);
        started.api.replies(
            case.operation,
            vec![expired(), refused_undocumented(case.other, case.code)],
        );
        started.api.reply(REFRESH, renewed("A2", "R2"));

        let ended = started.send(case.request);

        assert_eq!(
            ended,
            refusal(case.other, case.code, &json!({})),
            "{}",
            case.code
        );
        assert_eq!(refreshes(&started).len(), 1, "{}", case.code);
        assert!(messages.try_recv().is_err(), "{}", case.code);
    }
}
