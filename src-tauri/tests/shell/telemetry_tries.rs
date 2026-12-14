//! A batch's tries after its first, which go only while the shell may still send for the tokens
//! that it sent the batch for, and the sending again that no batch gets (SHELL-050).

use serde_json::json;
use test_support::Reply;

use crate::support::telemetry::{
    SEND_EVERY, TRACES, batches, consent_reads, pass_the_wait_before_a_further_try, path, sending,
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

/// An app that [`sending`] started, whose first batch of the spans the stand-in turns away with
/// `request.unavailable`, which the shell tries again (SHELL-036), and whose next it takes, once the
/// shell waits before the batch's second try.
fn spans_turned_away() -> Started {
    let started = sending();
    started.api.replies(
        TRACES,
        vec![
            refused(503, "request.unavailable"),
            Reply::json(200, &json!({})),
        ],
    );
    started.device.pass_the_wait_of(SEND_EVERY);
    wait_before_a_further_try(&started);
    started
}

#[test]
fn shell_050_a_batch_is_tried_again_while_the_shell_may_send_for_its_tokens() {
    let started = spans_turned_away();

    pass_the_wait_before_a_further_try(&started, 0);

    wait_for("the stand-in takes the batch's second try", || {
        (batches_of_the_spans(&started) == 2).then_some(())
    });
}

#[test]
fn shell_050_a_batch_is_tried_again_only_while_the_shell_may_send_for_its_tokens() {
    let started = spans_turned_away();
    signed_out(&started);

    pass_the_wait_before_a_further_try(&started, 0);

    // The shell asks for the consent of the next session's tokens, and waits to send for them, only
    // once the batch has ended.
    signed_in(&started, "A1", "R1");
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
