//! The stream (STARTUP-013 to STARTUP-017): one stream open while the sender keeps a session's
//! tokens, taken up again after each end with the last frame's `id`, and each frame passed to the
//! window, which is told whether the area reconnects the stream (STARTUP-031).

use std::future::{Future, poll_fn};
use std::pin::pin;
use std::task::Poll;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, Runtime};
use tokio::sync::watch;

use super::owing::Owing;
use super::reconnecting;
use crate::contract::frames::Frame;
use crate::shell::{self, Next, SendFailure, Stamp, Stream};

/// The message that gives the window a frame of the stream (STARTUP-014).
const FRAME: &str = "frame";

/// The codes of the refusals of the open after which the stream opens again only once the sender
/// keeps other tokens than the open's last try carried, or once a read of the session answers one
/// whose account owes no step (STARTUP-016): the account owes a step.
const OWES_A_STEP: [&str; 2] = [
    "request.email_unverified",
    "request.second_factor_setup_required",
];

/// How long a stream waits for a frame before its `stream.opened` has come, and after a
/// `stream.opened` whose `heartbeat_seconds` is 0, before the area closes it (STARTUP-015).
pub const FIRST_FRAME_WAIT: Duration = Duration::from_secs(45);

/// The wait before the area opens the stream again after a stream that read its `stream.opened`,
/// and the first of the waits that double after opens that ended otherwise (STARTUP-015).
pub const FIRST_REOPEN_WAIT: Duration = Duration::from_secs(1);

/// The longest wait before the area opens the stream again (STARTUP-015).
pub const LONGEST_REOPEN_WAIT: Duration = Duration::from_secs(64);

/// How the stream, or its open, ended.
enum Ended {
    /// The stream was open, and read its `stream.opened` where this holds `true`.
    Held(bool),
    /// The open ended as answered, with a code of [`OWES_A_STEP`].
    OwesAStep,
    /// The open failed otherwise.
    Failed,
}

/// What came first of what [`hold`] waits for.
enum Came {
    /// What the reader read next.
    Next(Next),
    /// The wait for a frame passed.
    Quiet,
    /// The sender kept no tokens at a time since those with which the area sent the open
    /// ([`kept_none_since`]).
    NoTokens,
    /// The sender is gone, as the app ends.
    Gone,
}

/// Holds the stream of the app `app` open while the sender keeps a session's tokens, for as long
/// as the app runs (STARTUP-013), and opens it again after each end after the wait of
/// [`reopen_wait`] (STARTUP-015), which ends where the sender kept no tokens meanwhile
/// (STARTUP-013), or, after a refusal of [`OWES_A_STEP`], once the sender keeps other tokens than
/// the open's last try carried, or the account owes no step, after the wait of [`reopen_wait`]
/// where the open ended so with the same tokens before, unless the sender keeps others meanwhile
/// (STARTUP-016). Each wait is through the app's device
/// (CODE-20). The area reconnects the stream from the end of a stream or of an open, but one
/// refused for a step that the account owes, where the sender has kept tokens at each time since
/// those of the open, until a stream reads its `stream.opened`, which [`hold`] reads, an open is
/// refused for a step that the account owes, or the sender keeps no tokens, or keeps tokens that
/// came after a time with none since those of the open (STARTUP-031).
pub async fn run<R: Runtime>(app: AppHandle<R>) {
    let mut tokens = shell::tokens(&app);
    let mut last_id: Option<String> = None;
    // How many opens in a row ended before their stream read its `stream.opened`.
    let mut failed: u32 = 0;
    // The tokens that the last tries of opens in a row carried which ended as answered for a step
    // that the account owes, and how many.
    let mut owed: (Option<Stamp>, u32) = (None, 0);
    // The tokens of the pass before, where the sender kept any then.
    let mut before: Option<Stamp> = None;
    loop {
        let kept = *tokens.borrow_and_update();
        // Where the sender keeps no tokens, or kept none since the pass before, as where a
        // sign-out and new tokens both came before this pass, the last frame's `id` goes, and so
        // does the row of opens that failed (STARTUP-013).
        if before.is_none_or(|before| none_since(before, kept)) {
            last_id = None;
            failed = 0;
            reconnecting::set(&app, false);
        }
        before = kept;
        let Some(stamp) = kept else {
            if tokens.changed().await.is_err() {
                return;
            }
            continue;
        };
        let (opened, carried) = shell::open_stream(&app, last_id.as_deref()).await;
        let ended = match opened {
            Ok(stream) => Ended::Held(hold(&app, stream, stamp, &mut last_id, &mut tokens).await),
            Err(SendFailure::Answered { code }) if OWES_A_STEP.contains(&code) => Ended::OwesAStep,
            Err(_) => Ended::Failed,
        };
        // Where the sender kept no tokens since this pass, as after a sign-out or a refusal that
        // ended the session, the next pass drops the last frame's `id`, and waits for tokens where
        // it keeps none.
        if none_since(stamp, *tokens.borrow()) {
            continue;
        }
        // An open refused for a step that the account owes waits for the step, and reconnects
        // nothing (STARTUP-031).
        reconnecting::set(&app, !matches!(ended, Ended::OwesAStep));
        if !matches!(ended, Ended::OwesAStep) {
            owed = (None, 0);
        }
        let wait = match ended {
            Ended::Held(true) => {
                failed = 0;
                FIRST_REOPEN_WAIT
            }
            Ended::OwesAStep => {
                let in_a_row = if owed.0 == carried {
                    owed.1.saturating_add(1)
                } else {
                    1
                };
                owed = (carried, in_a_row);
                let mut owing = app.state::<Owing>().watch();
                let owes_none = async move {
                    if owing.wait_for(|owes| !*owes).await.is_err() {
                        std::future::pending::<()>().await;
                    }
                };
                // The open may have refreshed the tokens before its last try (STARTUP-013), so the
                // loop waits for others than that try carried, and not for a change since its pass
                // began.
                if !waited(owes_none, other_than(&mut tokens, carried)).await {
                    return;
                }
                // Other tokens open the stream at once, and so does the first read of a session
                // that owes no step; the next such reads with the same tokens wait as for an open
                // that failed, and other tokens end that wait too.
                if *tokens.borrow() == carried
                    && in_a_row >= 2
                    && !waited(
                        shell::wait(&app, reopen_wait(in_a_row - 1)),
                        other_than(&mut tokens, carried),
                    )
                    .await
                {
                    return;
                }
                continue;
            }
            Ended::Held(false) | Ended::Failed => {
                failed = failed.saturating_add(1);
                reopen_wait(failed)
            }
        };
        if !waited(shell::wait(&app, wait), kept_none_since(&mut tokens, stamp)).await {
            return;
        }
    }
}

/// Whether the sender kept no tokens at a time since it kept those of `stamp`, where it keeps
/// those of `now`, or none.
fn none_since(stamp: Stamp, now: Option<Stamp>) -> bool {
    now.is_none_or(|now| now.kept_none_since(stamp))
}

/// Completes once the sender has kept no tokens at a time since it kept those of `stamp`, as
/// `tokens` tells, also where it keeps tokens again by then, and fails once what tells of them is
/// gone, as the app ends.
async fn kept_none_since(
    tokens: &mut watch::Receiver<Option<Stamp>>,
    stamp: Stamp,
) -> Result<(), watch::error::RecvError> {
    tokens
        .wait_for(|now| none_since(stamp, *now))
        .await
        .map(drop)
}

/// Completes once the sender keeps other tokens than those of `carried`, or none, as `tokens`
/// tells, and fails once what tells of them is gone, as the app ends.
async fn other_than(
    tokens: &mut watch::Receiver<Option<Stamp>>,
    carried: Option<Stamp>,
) -> Result<(), watch::error::RecvError> {
    tokens.wait_for(|now| *now != carried).await.map(drop)
}

/// The wait before the area opens the stream again after `failed` opens in a row that ended
/// before their stream read its `stream.opened`: [`FIRST_REOPEN_WAIT`], doubled after each of
/// them but the first, up to [`LONGEST_REOPEN_WAIT`].
fn reopen_wait(failed: u32) -> Duration {
    let doubled = FIRST_REOPEN_WAIT.saturating_mul(1 << failed.saturating_sub(1).min(6));
    doubled.min(LONGEST_REOPEN_WAIT)
}

/// How long the area waits for a frame of a stream before it closes it: twice the
/// `heartbeat_seconds` of its `stream.opened`, and [`FIRST_FRAME_WAIT`] before one has come or
/// where it is 0 (STARTUP-015).
fn quiet_after(heartbeat_seconds: Option<u64>) -> Duration {
    match heartbeat_seconds {
        None | Some(0) => FIRST_FRAME_WAIT,
        Some(seconds) => Duration::from_secs(seconds.saturating_mul(2)),
    }
}

/// Reads `stream` of the app `app`, opened with the tokens of `stamp`, until it ends, until
/// [`Stream::next`] has given nothing for the wait of [`quiet_after`], or until the sender has kept
/// no tokens since those, and says whether it read its `stream.opened`. Each frame that reads goes
/// to the window as the message [`FRAME`], one of `telemetry_consent.updated` tells the shell of
/// the consent, and so does one of `stream.opened` that says that its replay was cut short
/// (STARTUP-017), and one that doesn't read is the line `stream.unreadable` (STARTUP-014). A
/// `stream.opened` ends the area's reconnection of the stream (STARTUP-031).
/// `last_id` is the last frame's `id` from then on.
async fn hold<R: Runtime>(
    app: &AppHandle<R>,
    mut stream: Stream,
    stamp: Stamp,
    last_id: &mut Option<String>,
    tokens: &mut watch::Receiver<Option<Stamp>>,
) -> bool {
    let mut heartbeat_seconds = None;
    let mut opened = false;
    loop {
        let quiet = shell::wait(app, quiet_after(heartbeat_seconds));
        let came = first(stream.next(), quiet, kept_none_since(tokens, stamp)).await;
        *last_id = stream.last_id().map(str::to_owned);
        match came {
            Came::Next(Next::Frame(frame)) => {
                if let Frame::StreamOpened(first_frame) = &frame {
                    opened = true;
                    reconnecting::set(app, false);
                    heartbeat_seconds = Some(first_frame.data.heartbeat_seconds.0);
                    if first_frame.data.truncated {
                        shell::consent_may_be_old(app);
                    }
                }
                if let Frame::TelemetryConsentUpdated(consent) = &frame {
                    shell::consented(app, consent.data.consented);
                }
                if let Err(error) = app.emit(FRAME, &frame) {
                    let kind = shell::FailureKind::of(&error);
                    shell::log_error(app, "stream.frame_not_told", &[("kind", kind.name())]);
                }
            }
            Came::Next(Next::Unreadable(event)) => {
                shell::log_error(app, "stream.unreadable", &[("frame", &event)]);
            }
            Came::Next(Next::Ended) | Came::NoTokens | Came::Gone => return opened,
            Came::Quiet => {
                shell::log_warn(app, "stream.quiet", &[]);
                return opened;
            }
        }
    }
}

/// What comes first of `next`, `quiet` and `no_tokens`, which completes once the sender has kept
/// no tokens since the open and fails once it is gone. Where `no_tokens` has come, it comes first,
/// so that no frame is read once the area has read that (STARTUP-013).
async fn first<E>(
    next: impl Future<Output = Next>,
    quiet: impl Future<Output = ()>,
    no_tokens: impl Future<Output = Result<(), E>>,
) -> Came {
    let (mut next, mut quiet, mut no_tokens) = (pin!(next), pin!(quiet), pin!(no_tokens));
    poll_fn(|context| {
        if let Poll::Ready(none) = no_tokens.as_mut().poll(context) {
            return Poll::Ready(none.map_or(Came::Gone, |()| Came::NoTokens));
        }
        if let Poll::Ready(read) = next.as_mut().poll(context) {
            return Poll::Ready(Came::Next(read));
        }
        quiet.as_mut().poll(context).map(|()| Came::Quiet)
    })
    .await
}

/// Completes once `wait` or `end` has completed, whichever is first, and says whether the sender
/// is still there: `end` fails once it is gone.
async fn waited<E>(
    wait: impl Future<Output = ()>,
    end: impl Future<Output = Result<(), E>>,
) -> bool {
    let (mut wait, mut end) = (pin!(wait), pin!(end));
    poll_fn(|context| {
        if let Poll::Ready(ended) = end.as_mut().poll(context) {
            return Poll::Ready(ended.is_ok());
        }
        wait.as_mut().poll(context).map(|()| true)
    })
    .await
}
