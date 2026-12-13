//! When the shell tells `startup` of a refusal of a step that the account owes or of a feature
//! that is off, and ends the request as answered (SHELL-055).

use serde_json::json;
use test_support::{Reply, problem_body};

use crate::support::{
    CREATE, REFRESH, RESET, answered, create, expired, plain, refreshes, refusal, refused, renewed,
    reset, signed_in, started,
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
