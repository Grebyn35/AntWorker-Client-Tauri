//! A batch's tries after its first, which go only while the shell may still send for the tokens
//! that it sent the batch for, and the sending again that no batch gets (SHELL-050).

use serde_json::json;
use test_support::Reply;

use crate::support::telemetry::{
    SEND_EVERY, TRACES, batches, consent_reads, pass_the_wait_before_a_further_try, path,
    refusal_held_through_a_renewal, renew_and_tell_consent, sending, sending_with_stream,
    wait_before_a_further_try, wait_for_waits,
};
use crate::support::{
    REFRESH, Started, expired, refused, renewed, signed_in, signed_out, wait_for,
};

/// How many batches of the spans the stand-in of `started` took.
fn batches_of_the_spans(started: &Started) -> usize {
    batches(started)
        .iter()
        .filter(|batch| batch.path == path(TRACES))
        .count()
}

/// An app that [`sending`] started, `tries` of whose first batch of the spans the stand-in turned
/// away ([`turn_away_the_spans`]).
fn spans_turned_away(tries: usize) -> Started {
    let started = sending();
    turn_away_the_spans(&started, tries);
    started
}

/// Has the stand-in of `started`, an app that [`sending`] or [`sending_with_stream`] started, turn
/// the first `tries` of the shell's first batch of the spans away with `request.unavailable`, after
/// which the shell tries it again (SHELL-036), and take the next, ends the shell's wait to send, and
/// waits until the shell waits before that next.
fn turn_away_the_spans(started: &Started, tries: usize) {
    let mut replies = vec![refused(503, "request.unavailable"); tries];
    replies.push(Reply::json(200, &json!({})));
    started.api.replies(TRACES, replies);
    started.device.pass_the_wait_of(SEND_EVERY);
    for _ in 1..tries {
        pass_the_wait_before_a_further_try(started, 0);
    }
    wait_before_a_further_try(started);
}

#[test]
fn shell_050_a_batch_is_tried_again_while_the_shell_may_send_for_its_tokens() {
    let started = spans_turned_away(1);

    pass_the_wait_before_a_further_try(&started, 0);

    wait_for("the stand-in takes the batch's second try", || {
        (batches_of_the_spans(&started) == 2).then_some(())
    });
}

#[test]
fn shell_050_a_batch_is_tried_again_only_while_the_shell_may_send_for_its_tokens() {
    for tries in [1, 2] {
        let started = spans_turned_away(tries);
        signed_out(&started);

        pass_the_wait_before_a_further_try(&started, 0);

        // The shell asks for the consent of the next session's tokens, and waits to send for them,
        // only once the batch has ended.
        signed_in(&started, "A1", "R1");
        wait_for_waits(&started, 2);
        assert_eq!(batches_of_the_spans(&started), tries);
    }
}

#[test]
fn shell_050_a_batch_is_not_tried_again_for_other_tokens_that_the_shell_may_send_for() {
    let (started, events, frames) = sending_with_stream();
    turn_away_the_spans(&started, 1);
    renew_and_tell_consent(&started, &events, &frames);

    pass_the_wait_before_a_further_try(&started, 0);

    // The shell waits to send for the new tokens only once the batch has ended.
    wait_for_waits(&started, 2);
    assert_eq!(batches_of_the_spans(&started), 1);
}

#[test]
fn shell_050_the_shell_sends_no_batch_again() {
    let started = sending();
    started.api.reply(TRACES, expired());
    started.api.reply(REFRESH, renewed("A1", "R1"));

    started.device.pass_the_wait_of(SEND_EVERY);

    // `startup` refreshes the tokens (STARTUP-005), and the shell asks for the consent of the new
    // ones, and waits to send for them, only once the batch has ended.
    wait_for_waits(&started, 2);
    assert_eq!(consent_reads(&started).len(), 2);
    assert_eq!(batches_of_the_spans(&started), 1);
}

#[test]
fn shell_050_the_shell_sends_no_batch_again_whose_try_carried_another_access_token_than_it_keeps() {
    let started = refusal_held_through_a_renewal(expired());

    started.api.release();

    // The shell asks for the consent of the new tokens, and waits to send for them, only once the
    // batch has ended.
    wait_for_waits(&started, 2);
    assert_eq!(batches_of_the_spans(&started), 1);
}
