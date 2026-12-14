//! The loop that asks whether the person consents (SHELL-049), and sends what the shell holds
//! while it may (SHELL-048, SHELL-050), for as long as the app runs.

use std::future::{Future, poll_fn};
use std::pin::pin;
use std::sync::Arc;
use std::task::Poll;
use std::time::Duration;

use tauri::{AppHandle, Manager, Runtime};

use super::otlp;
use super::{Consent, Step, Telemetry};
use crate::contract::operations::OPERATIONS;
use crate::shell::answers::Stamp;
use crate::shell::device::Device;
use crate::shell::log::Log;
use crate::shell::sender::{SendFailure, Sender};

/// How long the shell waits, while it may send, before it sends what it holds.
pub const SEND_EVERY: Duration = Duration::from_secs(60);

/// What ended the wait of a sending.
enum Ended {
    /// The wait passed.
    Waited,
    /// The telemetry told the loop of a change that ends the wait (SHELL-048).
    Changed,
    /// The telemetry is gone, as the app ends.
    Gone,
}

/// Asks whether the person consents where the shell is to ask, which the log gets the line
/// `telemetry.consent` of, at `info`, with the answer, and sends what it holds [`SEND_EVERY`] while
/// it may send it, for the app `app`, until the app ends. Each wait is through the app's device
/// (CODE-20).
pub async fn run<R: Runtime>(app: AppHandle<R>) {
    let telemetry = Arc::clone(app.state::<Arc<Telemetry>>().inner());
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    let mut changed = telemetry.changed.subscribe();
    loop {
        changed.borrow_and_update();
        match telemetry.next() {
            Step::Ask(stamp) => {
                let consent = match telemetry.consents.get() {
                    Some(consents) => Arc::clone(consents).consent().await,
                    None => Consent::Unread,
                };
                telemetry.consented(stamp, consent);
                log.info("telemetry.consent", &[("consent", consent.name())]);
            }
            Step::Send(stamp) => {
                let wait = device.wait(SEND_EVERY);
                match first(wait, changed.changed()).await {
                    Ended::Waited => send(&app, &telemetry, stamp, &device, &log).await,
                    Ended::Changed => {}
                    Ended::Gone => return,
                }
            }
            Step::Idle => {
                if changed.changed().await.is_err() {
                    return;
                }
            }
        }
    }
}

/// How the first of `wait` and `changed` ended.
async fn first<C, E>(wait: impl Future<Output = ()>, changed: C) -> Ended
where
    C: Future<Output = Result<(), E>>,
{
    let mut wait = pin!(wait);
    let mut changed = pin!(changed);
    poll_fn(|context| {
        if let Poll::Ready(change) = changed.as_mut().poll(context) {
            return Poll::Ready(change.map_or(Ended::Gone, |()| Ended::Changed));
        }
        wait.as_mut().poll(context).map(|()| Ended::Waited)
    })
    .await
}

/// Sends what the shell holds for the tokens of `stamp`, where it may still send it, batch by
/// batch through the app's sender, each of at most [`otlp::BATCH_BOUND`] bytes, until the shell may
/// send no more. Where the bounds of what the shell holds dropped lines, spans or measures since
/// it last took what it held, or began to hold them, the log gets the line `telemetry.dropped`, at
/// `warn`, with their count. A batch that ends with a
/// failure is not sent again, and a refusal of it tells the telemetry its code (SHELL-050).
async fn send<R: Runtime>(
    app: &AppHandle<R>,
    telemetry: &Telemetry,
    stamp: Stamp,
    device: &Arc<dyn Device>,
    log: &Arc<Log>,
) {
    let Some(taken) = telemetry.take(stamp, device.now()) else {
        return;
    };
    if taken.dropped > 0 {
        log.warn(
            "telemetry.dropped",
            &[("count", &taken.dropped.to_string())],
        );
    }
    let sender = app.state::<Sender>();
    for (name, batch) in otlp::batches(&taken, &telemetry.resource) {
        let Some(operation) = OPERATIONS.iter().find(|operation| operation.name == name) else {
            continue;
        };
        if !telemetry.sends_for(stamp) {
            return;
        }
        match sender
            .send_batch(operation, batch, stamp, device, log)
            .await
        {
            Err(SendFailure::Refusal(refusal)) => telemetry.refused(stamp, refusal.code()),
            Err(SendFailure::Answered { code }) => telemetry.refused(stamp, code),
            Ok(()) | Err(_) => {}
        }
    }
}
