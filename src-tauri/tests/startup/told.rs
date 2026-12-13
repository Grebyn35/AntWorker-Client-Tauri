//! What `startup`'s part of the shell tells the window of a refusal of a step that the account
//! owes or of a feature that is off (STARTUP-020).

use crate::support::{CREATE, RESET, create, refused, reset, signed_in, started, wait_for};

#[test]
fn startup_020_a_step_that_the_account_owes_tells_the_window_so() {
    for code in [
        "request.email_unverified",
        "request.second_factor_setup_required",
    ] {
        let started = started();
        signed_in(&started, "A1", "R1");
        let owed = started.messages("step_owed");
        let off = started.messages("feature_disabled");
        started.api.reply(CREATE, refused(403, code));

        started
            .send(create("Acme"))
            .expect_err("the request ends as answered");

        wait_for("the window is told that the account owes a step", || {
            owed.try_recv().ok()
        });
        assert!(off.try_recv().is_err(), "{code}");
    }
}

#[test]
fn startup_020_a_feature_that_is_off_tells_the_window_so() {
    let started = started();
    let owed = started.messages("step_owed");
    let off = started.messages("feature_disabled");
    started
        .api
        .reply(RESET, refused(503, "request.feature_disabled"));

    started
        .send(reset())
        .expect_err("the request ends as answered");

    wait_for("the window is told that a feature is off", || {
        off.try_recv().ok()
    });
    assert!(owed.try_recv().is_err());
}
