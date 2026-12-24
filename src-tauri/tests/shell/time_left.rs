//! The time that the access token of the session's tokens has left, which the shell keeps
//! (SHELL-053). `startup`'s first wait for the tokens shows it: three quarters of it, where that is
//! less than [`REFRESH_WAIT`] (STARTUP-011).

use serde_json::json;
use test_support::Reply;

use crate::support::{
    CURRENT, REFRESH, REFRESH_WAIT, SIGN_IN, answer, authorization_of_a_users_request, current_for,
    expiring_in, joined, plain, refreshes, renewed, seconds, send_aside,
    session_read_from_the_store, session_with, sign_in, signed_in_with, started,
    started_with_a_session, timed, wait_for,
};

/// The confirmation of the account's address, whose answer of 200 is the session.
const CONFIRM_EMAIL: &str = "POST /v1/users/me/email/verification/confirm";

#[test]
fn shell_053_the_answer_that_gives_the_tokens_gives_their_time_left_by_its_date_in_each_form() {
    let dates = [
        "Fri, 11 Dec 2026 10:00:00 GMT",
        "Friday, 11-Dec-26 10:00:00 GMT",
        "Fri Dec 11 10:00:00 2026",
    ];
    for date in dates {
        let started = started();
        let answer = timed(201, "A1", "R1", 16).without("Date");
        signed_in_with(&started, answer.header("Date", date));
        // Three quarters of the 16 seconds.
        started.device.wait_until_shell_waits_for(seconds(12));
    }
}

#[test]
fn shell_053_a_date_of_1970_reads() {
    let started = started();
    let answer = timed(201, "A1", "R1", 16).without("Date");

    signed_in_with(
        &started,
        answer.header("Date", "Thu, 01 Jan 1970 00:00:00 GMT"),
    );

    // Far more time is left than the loop's longest wait.
    started.device.wait_until_shell_waits_for(REFRESH_WAIT);
}

#[test]
fn shell_053_the_time_left_is_counted_from_the_answers_date() {
    let started = started();
    // 12 of the 16 seconds are left at the answer's `Date`.
    let answer = timed(201, "A1", "R1", 16).without("Date");
    signed_in_with(
        &started,
        answer.header("Date", "Fri, 11 Dec 2026 10:00:04 GMT"),
    );

    started.device.wait_until_shell_waits_for(seconds(9));
}

#[test]
fn shell_053_the_read_of_the_current_session_gives_the_time_left_of_the_tokens_its_try_carried() {
    let started = session_read_from_the_store(16);

    started.device.wait_until_shell_waits_for(seconds(12));
    // The tokens that the store of secrets held had no time left before the read's answer.
    assert_eq!(started.device.waits_begun(REFRESH_WAIT), 0);
    assert!(refreshes(&started).is_empty());
}

#[test]
fn shell_053_another_answer_that_gives_a_session_leaves_the_time_left_as_it_was() {
    let started = started();
    signed_in_with(&started, timed(201, "A1", "R1", 900).without("Date"));
    // The answer gives its session 16 seconds, and the read after it gives the tokens' own 8.
    started.api.reply(CONFIRM_EMAIL, current_for(16));
    let confirm = json!({ "operation": CONFIRM_EMAIL, "body": { "code": "123456" } });
    started.send(confirm).expect("the address is confirmed");

    started.api.reply(CURRENT, current_for(8));
    started.send(plain(CURRENT)).expect("the session is read");

    started.device.wait_until_shell_waits_for(seconds(6));
    assert_eq!(started.device.waits_begun(seconds(12)), 0);
}

#[test]
fn shell_053_a_read_of_the_current_session_without_a_date_leaves_the_time_left_as_it_was() {
    let started = started();
    started.api.reply(REFRESH, renewed("A2", "R2"));
    signed_in_with(&started, timed(201, "A1", "R1", 16));
    started.device.wait_until_shell_waits_for(seconds(12));

    started.api.reply(CURRENT, current_for(8).without("Date"));
    started.send(plain(CURRENT)).expect("the session is read");

    // The shell still refreshes the tokens once three quarters of the 16 seconds have passed.
    started.device.pass_the_wait_of(seconds(12));
    wait_for("the shell refreshes the tokens", || {
        (refreshes(&started).len() == 1).then_some(())
    });
}

#[test]
fn shell_053_a_read_of_the_current_session_for_tokens_kept_no_more_gives_no_time_left() {
    let started = started_with_a_session();
    started.api.reply(CURRENT, current_for(16).held());
    let read = send_aside(&started, plain(CURRENT));
    assert_eq!(started.api.wait_for_requests(1).len(), 1);
    // A sign-in whose answer gives no time left replaces the tokens while the read is on its way.
    signed_in_with(&started, timed(201, "A1", "R1", 900).without("Date"));
    started.api.release();
    joined("the read ends", read).expect("the session is read");

    started.api.reply(CURRENT, current_for(8));
    started.send(plain(CURRENT)).expect("the session is read");

    started.device.wait_until_shell_waits_for(seconds(6));
    assert_eq!(started.device.waits_begun(seconds(12)), 0);
}

#[test]
fn shell_053_an_answer_whose_date_doesnt_read_keeps_its_tokens_and_gives_no_time_left() {
    let fine = "Fri, 11 Dec 2026 10:00:00 GMT";
    let dates: [&[&str]; 6] = [
        &[],
        &[fine, fine],
        // The 11th of December 2026 is a Friday.
        &["Mon, 11 Dec 2026 10:00:00 GMT"],
        // A leap second, and a year before 1970.
        &["Fri, 11 Dec 2026 10:00:60 GMT"],
        &["Wed, 31 Dec 1969 23:59:59 GMT"],
        &["Fri, 11 Dec 2026 10:00:00 GMT\u{e9}"],
    ];
    for date in dates {
        let started = started();
        let mut reply = timed(201, "A1", "R1", 16).without("Date");
        for value in date {
            reply = reply.header("Date", value);
        }
        started.api.reply(SIGN_IN, reply);

        let signed_in = started.send(sign_in("ada@example.com"));

        // The window's answer holds the session without its tokens (SHELL-027).
        let body = session_with(&json!({ "access_token_expires_at": expiring_in(16) }));
        assert_eq!(signed_in, answer(SIGN_IN, 201, &body));
        assert_eq!(
            authorization_of_a_users_request(&started).as_deref(),
            Some("Bearer A1")
        );
        started.api.reply(CURRENT, current_for(8));
        started.send(plain(CURRENT)).expect("the session is read");
        started.device.wait_until_shell_waits_for(seconds(6));
        assert_eq!(started.device.waits_begun(seconds(12)), 0, "{date:?}");
    }
}

#[test]
fn shell_053_a_date_that_is_not_before_the_expiry_leaves_no_time() {
    for expires_at in ["2026-12-11T10:00:00Z", "2026-12-11T09:59:00Z"] {
        let started = started();
        started.api.reply(REFRESH, timed(200, "A2", "R2", 900));
        let answer = session_with(&json!({
            "access_token": "A1",
            "refresh_token": "R1",
            "access_token_expires_at": expires_at,
        }));

        signed_in_with(&started, Reply::json(201, &answer));

        // The refresh comes with no wait passed.
        let refreshed = wait_for("the tokens are refreshed", || {
            let refreshes = refreshes(&started);
            (!refreshes.is_empty()).then_some(refreshes)
        });
        assert_eq!(refreshed, [json!({ "refresh_token": "R1" })]);
    }
}
