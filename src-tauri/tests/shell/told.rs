//! When the shell tells `startup` of a refusal of a step that the account owes or of a feature
//! that is off, and ends the request as answered (SHELL-055).

use serde_json::json;
use test_support::{Reply, problem_body};

use crate::support::{
    CREATE, REFRESH, RESET, answered, create, expired, joined, plain, refreshes, refusal, refused,
    renewed, reset, send_aside, signed_in, signed_in_again, started, wait_for, workspace,
};

/// The request of the proof of the email address, which documents `request.feature_disabled`
/// and `request.access_token_expired`.
const VERIFICATION: &str = "POST /v1/users/me/email/verification";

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
    let problem = problem_body(503, "request.feature_disabled");
    started.api.reply(
        CREATE,
        Reply::undocumented(
            503,
            "application/problem+json",
            problem.to_string().into_bytes(),
        ),
    );

    let ended = started.send(create("Acme"));

    assert_eq!(ended, refusal(503, "request.feature_disabled", &json!({})));
    assert!(told.try_recv().is_err());
}

#[test]
fn shell_055_the_request_sent_again_after_a_refresh_ends_as_answered_where_it_is_refused_so() {
    let started = started();
    signed_in(&started, "A1", "R1");
    started.api.replies(
        VERIFICATION,
        vec![expired(), refused(503, "request.feature_disabled")],
    );
    started.api.reply(REFRESH, renewed("A2", "R2"));

    let ended = started.send(plain(VERIFICATION));

    assert_eq!(ended, answered("request.feature_disabled"));
    assert_eq!(refreshes(&started).len(), 1);
}
