//! `startup`'s refresh of the session's tokens before their access token expires (STARTUP-011,
//! STARTUP-012).

use std::sync::mpsc::Receiver;

use serde_json::{Value, json};
use test_support::Reply;

use crate::support::{
    REFRESH, REFRESH_WAIT, SIGN_OUT_OTHERS, Started, answered, authorization_of_a_users_request,
    current_for, joined, kept, kept_with_no_end, next_wait_is_for_16_seconds, plain, read_session,
    refreshes, refused, refused_as_expired_once, seconds, send_aside_until, sent,
    session_read_from_the_store, signed_in_for_16_seconds, signed_in_for_900_seconds,
    signed_in_to_refresh, signed_in_with, signed_out_others, started, the_session_ended, timed,
    wait_for, wait_for_refreshes, wait_until_kept,
};

/// Signs `started` in with the tokens `A1` and `R1`, which have 16 seconds left, and ends the
/// loop's wait for three quarters of them, 12 seconds, at whose end it refreshes them
/// (STARTUP-011).
fn refreshed_after_12_seconds(started: &Started) {
    signed_in_for_16_seconds(started);
    started.device.pass_the_wait_of(seconds(12));
}

/// An app whose loop refreshes the tokens `A1` and `R1` ([`refreshed_after_12_seconds`]), which the
/// stand-in answers with `refusal`, and the messages `session_ended` that its shell sends.
fn refused_after_12_seconds(refusal: Reply) -> (Started, Receiver<Value>) {
    let started = started();
    started.api.reply(REFRESH, refusal);
    let told = started.messages("session_ended");
    refreshed_after_12_seconds(&started);
    (started, told)
}

/// An app whose loop refreshed the tokens `A1` and `R1` ([`refreshed_after_12_seconds`]) to the
/// tokens `A2` and `R2`, which have `seconds` left, and whose refreshes after that one the
/// stand-in answers with the tokens `A3` and `R3`, which have 900 seconds left. Gives it once the
/// store of secrets holds the tokens `A2` and `R2`, and the shell is in a wait of 20 seconds: the
/// loop's after the refresh (STARTUP-012).
fn refreshed_to_tokens_for(seconds: u64) -> Started {
    let started = started();
    started.api.replies(
        REFRESH,
        vec![timed(200, "A2", "R2", seconds), timed(200, "A3", "R3", 900)],
    );
    refreshed_after_12_seconds(&started);
    wait_until_kept(&started, Some(&kept("A2", "R2")));
    started.device.wait_until_shell_waits_for(REFRESH_WAIT);
    started
}

/// An app whose request of [`SIGN_OUT_OTHERS`] the stand-in refuses as expired once and then
/// takes, and whose refresh it answers with `refresh`, which it holds: signed in with the tokens
/// `A1` and `R1`, which have 16 seconds left, once the loop waits for three quarters of them, 12
/// seconds (STARTUP-011).
fn refreshing_beside_a_refused_request(refresh: Reply) -> Started {
    let started = started();
    refused_as_expired_once(&started, SIGN_OUT_OTHERS, refresh.held(), Reply::empty(204));
    signed_in_for_16_seconds(&started);
    started
}

/// Ends the loop's wait once its refresh has ended (STARTUP-012), after which it waits for the 16
/// seconds that the tokens which the sender keeps have left ([`next_wait_is_for_16_seconds`]), and
/// fails unless the API has taken one refresh.
fn counts_16_seconds_after_the_wait(started: &Started) {
    next_wait_is_for_16_seconds(started);
    assert_eq!(refreshes(started).len(), 1);
}

#[test]
fn startup_011_the_tokens_are_refreshed_once_three_quarters_of_their_time_has_passed_by_the_waits()
{
    // Three quarters of 60 seconds are 45: two waits of 20 seconds, and one of 5.
    let started = signed_in_to_refresh(timed(201, "A1", "R1", 60));

    for _ in 0..2 {
        started.device.pass_the_next_wait_of(REFRESH_WAIT);
    }
    started.device.wait_until_shell_waits_for(seconds(5));
    assert!(refreshes(&started).is_empty());
    started.device.pass_the_wait_of(seconds(5));

    assert_eq!(
        wait_for_refreshes(&started, 1),
        [json!({ "refresh_token": "R1" })]
    );
    wait_until_kept(&started, Some(&kept("A2", "R2")));
}

#[test]
fn startup_011_the_tokens_are_refreshed_once_three_quarters_of_their_time_has_passed_by_the_clock()
{
    // Three quarters of 900 seconds are 675, of which the clock moves 674 as the device sleeps.
    let started = signed_in_for_900_seconds();
    started.device.move_clock(674_000);
    started.device.pass_the_wait_of(REFRESH_WAIT);

    // The longer count is the clock's, so the loop waits for the one second left.
    started.device.wait_until_shell_waits_for(seconds(1));
    assert!(refreshes(&started).is_empty());
    started.device.move_clock(1_000);
    started.device.pass_the_wait_of(seconds(1));

    assert_eq!(
        wait_for_refreshes(&started, 1),
        [json!({ "refresh_token": "R1" })]
    );
}

#[test]
fn startup_011_a_wait_ends_no_later_than_20_seconds_and_reads_the_clock_again() {
    let started = signed_in_for_900_seconds();
    // The device slept for an hour, which its waits needn't count.
    started.device.move_clock(3_600_000);
    assert!(refreshes(&started).is_empty());

    started.device.pass_the_wait_of(REFRESH_WAIT);

    assert_eq!(
        wait_for_refreshes(&started, 1),
        [json!({ "refresh_token": "R1" })]
    );
}

#[test]
fn startup_011_the_end_of_each_wait_reads_the_time_left_of_the_tokens_that_are_kept_by_then() {
    let started = signed_in_for_900_seconds();

    signed_in_with(&started, timed(201, "A2", "R2", 16));

    next_wait_is_for_16_seconds(&started);
    assert!(refreshes(&started).is_empty());
}

#[test]
fn startup_011_tokens_with_no_time_left_are_refreshed_only_once_a_read_gives_them_their_time_left()
{
    // The tokens that the store of secrets held have no time left until the read's answer gives
    // them 16 seconds (SHELL-053).
    let started = session_read_from_the_store(16);

    // Whichever wait the loop begins first: for three quarters of the 16 seconds, or the one after
    // a refresh.
    wait_for("the loop waits", || {
        let begun =
            started.device.waits_begun(seconds(12)) + started.device.waits_begun(REFRESH_WAIT);
        (begun > 0).then_some(())
    });
    assert_eq!(started.device.waits_begun(REFRESH_WAIT), 0);
    assert!(refreshes(&started).is_empty());
    started.api.reply(REFRESH, timed(200, "A1", "R1", 900));
    started.device.pass_the_wait_of(seconds(12));

    assert_eq!(
        wait_for_refreshes(&started, 1),
        [json!({ "refresh_token": "R0" })]
    );
}

#[test]
fn startup_011_the_loop_counts_the_clock_from_the_answer_that_gave_the_time_left_and_its_waits_from_its_read_of_it()
 {
    // Three quarters of the 32 seconds of the refreshed tokens are 24. The clock moves 8 seconds
    // during the loop's wait of 20 seconds after the refresh, which begins once the refresh's
    // answer has come, and ends before the loop reads the time left that the answer gave.
    let started = refreshed_to_tokens_for(32);
    started.device.move_clock(8_000);

    started.device.pass_the_wait_of(REFRESH_WAIT);

    // Whichever wait the loop begins first: one of the 16 seconds left, which are the 24 less the 8
    // that the clock moved since the refresh's answer, as the loop counts none of its wait that
    // began before its read of the time left, one of the 4 that that wait's 20 seconds would leave,
    // or a second one of 20 seconds.
    wait_for("the loop waits after its read of the time left", || {
        let left = started.device.waits_begun(seconds(16)) + started.device.waits_begun(seconds(4));
        (left == 1 || started.device.waits_begun(REFRESH_WAIT) == 2).then_some(())
    });
    assert_eq!(refreshes(&started).len(), 1);
    assert_eq!(started.device.waits_begun(seconds(16)), 1);
}

/// Signs an app in with tokens that have 900 seconds left, and moves the clock 674 of the 675
/// seconds that are three quarters of them. Fails unless the loop counts the clock from the answer
/// that `answered` then has the API give, whose tokens have 900 seconds left too.
fn counts_the_clock_from(answered: impl FnOnce(&Started)) {
    let started = signed_in_for_900_seconds();
    started.device.move_clock(674_000);
    answered(&started);

    started.device.pass_the_wait_of(REFRESH_WAIT);

    // Counted from the sign-in's answer, one second would be left.
    started.device.wait_until_shell_waits_for(REFRESH_WAIT);
    assert!(refreshes(&started).is_empty());
}

#[test]
fn startup_011_the_loop_counts_the_clock_from_the_last_answer_that_gave_a_time_left() {
    counts_the_clock_from(|started| signed_in_with(started, timed(201, "A2", "R2", 900)));
    counts_the_clock_from(|started| {
        read_session(started, current_for(900));
    });
}

#[test]
fn startup_011_a_refresh_of_the_loop_beside_an_answer_to_an_expired_token_is_one_refresh() {
    let started = refreshing_beside_a_refused_request(timed(200, "A2", "R2", 900));
    started.device.pass_the_wait_of(seconds(12));
    // The sign-in and the loop's refresh, which the stand-in holds.
    assert_eq!(started.api.wait_for_requests(2).len(), 2);

    // The refused request, whose answer waits for the loop's refresh.
    let request = send_aside_until(&started, plain(SIGN_OUT_OTHERS), 1);
    started.api.release();

    assert_eq!(joined("the request ends", request), signed_out_others());
    assert_eq!(refreshes(&started), [json!({ "refresh_token": "R1" })]);
    let sent = sent(&started);
    let last = sent.last().expect("the request was sent again");
    assert_eq!(last.1.as_deref(), Some("Bearer A2"));
}

#[test]
fn startup_012_a_refresh_that_succeeds_keeps_its_tokens_whose_time_left_the_loop_counts() {
    let started = refreshed_to_tokens_for(16);

    // The wait once the refresh has ended, then three quarters of the 16 seconds of the new
    // tokens.
    counts_16_seconds_after_the_wait(&started);
    started.device.pass_the_wait_of(seconds(12));

    assert_eq!(
        wait_for_refreshes(&started, 2),
        [
            json!({ "refresh_token": "R1" }),
            json!({ "refresh_token": "R2" })
        ]
    );
}

#[test]
fn startup_012_a_refusal_of_the_refresh_that_ends_the_session_ends_it() {
    for code in ["auth.session_expired", "auth.invalid_refresh_token"] {
        let (started, told) = refused_after_12_seconds(refused(401, code));

        let line = the_session_ended(&started, &told);
        assert_eq!(line["code"], code);
        // Once its wait has passed, the loop has no tokens to refresh: the next that it counts
        // are those of the next sign-in.
        started.device.pass_the_next_wait_of(REFRESH_WAIT);
        signed_in_with(&started, timed(201, "A4", "R4", 8));
        started.device.wait_until_shell_waits_for(seconds(6));
        assert_eq!(refreshes(&started).len(), 1);
    }
}

#[test]
fn startup_012_a_refresh_that_fails_otherwise_keeps_the_tokens_and_is_sent_again_after_20_seconds()
{
    let failures = [
        (
            "a refusal of another code",
            refused(500, "request.internal_error"),
        ),
        ("no answer", Reply::closed()),
    ];
    for (failure, reply) in failures {
        let started = started();
        started.api.replies(
            REFRESH,
            vec![reply.clone(), reply, timed(200, "A2", "R2", 900)],
        );
        refreshed_after_12_seconds(&started);

        for failed in [1, 2] {
            assert_eq!(
                wait_for_refreshes(&started, failed).len(),
                failed,
                "{failure}"
            );
            started.device.wait_until_shell_waits_for(REFRESH_WAIT);
            assert_eq!(refreshes(&started).len(), failed, "{failure}");
            wait_until_kept(&started, Some(&kept("A1", "R1")));
            started.device.pass_the_wait_of(REFRESH_WAIT);
        }

        assert_eq!(
            wait_for_refreshes(&started, 3),
            vec![json!({ "refresh_token": "R1" }); 3],
            "{failure}"
        );
        wait_until_kept(&started, Some(&kept("A2", "R2")));
    }
}

#[test]
fn startup_012_a_session_whose_refreshed_tokens_a_sign_in_replaced_meanwhile_doesnt_end() {
    let refusal = refused(401, "auth.invalid_refresh_token");
    let (started, told) = refused_after_12_seconds(refusal.held());
    // The sign-in, and the loop's refresh, which the stand-in holds.
    assert_eq!(started.api.wait_for_requests(2).len(), 2);

    signed_in_with(&started, timed(201, "A2", "R2", 900));
    started.api.release();

    // The loop's wait once its refresh has ended.
    started.device.wait_until_shell_waits_for(REFRESH_WAIT);
    assert_eq!(
        authorization_of_a_users_request(&started).as_deref(),
        Some("Bearer A2")
    );
    kept_with_no_end(&started, &told);
}

#[test]
fn startup_012_the_loop_waits_20_seconds_after_each_refresh_that_it_asked_for() {
    let started = started();
    // Tokens whose answer's `Date` is not before their expiry have no time at all left, and the
    // refresh gives the same again.
    started.api.replies(
        REFRESH,
        vec![timed(200, "A2", "R2", 0), timed(200, "A3", "R3", 0)],
    );
    signed_in_with(&started, timed(201, "A1", "R1", 0));

    for (count, access_token, refresh_token) in [(1, "A2", "R2"), (2, "A3", "R3")] {
        wait_until_kept(&started, Some(&kept(access_token, refresh_token)));
        started.device.wait_until_shell_waits_for(REFRESH_WAIT);
        assert_eq!(refreshes(&started).len(), count);
        started.device.pass_the_wait_of(REFRESH_WAIT);
    }

    let expected = ["R1", "R2", "R3"].map(|token| json!({ "refresh_token": token }));
    assert_eq!(wait_for_refreshes(&started, 3), expected);
}

#[test]
fn startup_012_the_loop_waits_20_seconds_after_a_refresh_that_it_asked_for_which_sent_none() {
    // The refresh of an answer to an expired token, under way when the loop reads the time left of
    // the tokens that it refreshes, gives other tokens, or ends the session, so that the loop's
    // refresh sends none.
    let others = signed_out_others();
    let cases = [
        (timed(200, "A2", "R2", 16), others, Some(kept("A2", "R2"))),
        (
            refused(401, "auth.session_expired"),
            answered("request.access_token_expired"),
            None,
        ),
    ];
    for (refreshed, ended, kept_then) in cases {
        let started = refreshing_beside_a_refused_request(refreshed);
        // The refused request, and its answer's refresh, which the stand-in holds.
        let request = send_aside_until(&started, plain(SIGN_OUT_OTHERS), 2);

        started.device.pass_the_wait_of(seconds(12));
        // Where its wait ends, the loop reads the time left of the tokens `A1`, and then the
        // device's clock, on the thread on which the wait ended and before it waits for anything:
        // once the device counts that read, the loop has read that time left, and asks for the
        // refresh of the tokens `A1`, which sends none once the held one has given other tokens
        // or ended the session.
        wait_for("the loop reads the clock after its wait", || {
            (started.device.clock_reads_after_waits() == 1).then_some(())
        });
        started.api.release();

        assert_eq!(joined("the request ends", request), ended);
        wait_until_kept(&started, kept_then.as_deref());
        started.device.wait_until_shell_waits_for(REFRESH_WAIT);
        assert_eq!(refreshes(&started).len(), 1);
        if kept_then.is_some() {
            // Once its wait has passed, the loop counts three quarters of the 16 seconds of the
            // other tokens.
            counts_16_seconds_after_the_wait(&started);
        }
    }
}
