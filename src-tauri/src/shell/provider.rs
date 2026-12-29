//! A provider's page in the system's browser, and what it answers: the `continue_with` command, which
//! opens the page of a provider of the last capabilities that the sender read, and gives the window
//! the code that the provider sent to a loopback address, the `open_provider_again` command, which
//! opens the page once more, and the `give_up_provider` command, which ends the wait (SHELL-142 to
//! SHELL-146, SEC-07, SEC-08, ADR-0076).

mod listener;
mod request;

use std::future::{Future, poll_fn};
use std::pin::pin;
use std::sync::{Arc, Mutex};
use std::task::Poll;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, Runtime, State, Url, WebviewWindow};
use tokio::net::TcpListener;
use tokio::sync::{Mutex as Turn, watch};

use super::device::Device;
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::pages::{OpenFailure, opened};
use super::sender::Sender;
use listener::{Answered, Expected, answer, written};
use request::{Asked, Way, ways};

/// How long the shell waits for the provider's answer, from the opening of its page on: a person may
/// have to sign in there, or to make an account, before the provider sends them back.
const ANSWERED_WITHIN: Duration = Duration::from_secs(600);

/// How often, and how many times, the shell looks whether the window that it restores shows.
const RESTORED_EVERY: Duration = Duration::from_millis(50);
const RESTORED_LOOKS: usize = 40;

/// The attempts to sign in through a provider, of which one is under way at a time: the newest.
pub struct Attempts {
    /// The number of the newest attempt, or of the last time that the window gave one up, which ends
    /// each attempt before it.
    newest: watch::Sender<u64>,
    /// What the attempt under way holds until it has ended, and stopped listening.
    turn: Turn<()>,
    /// The address that the attempt under way opens, from then on until it waits no more. A
    /// thread that panicked while it held the lock left an address or none, each of which is a whole
    /// value.
    page: Mutex<Option<Url>>,
}

impl Default for Attempts {
    fn default() -> Self {
        Self {
            newest: watch::Sender::new(0),
            turn: Turn::new(()),
            page: Mutex::new(None),
        }
    }
}

impl Attempts {
    /// Ends the attempt under way, where one is, and gives the number of the one that comes after it,
    /// with what tells it of a newer one.
    fn next(&self) -> (u64, watch::Receiver<u64>) {
        let mut number = 0;
        self.newest.send_modify(|newest| {
            *newest = newest.wrapping_add(1);
            number = *newest;
        });
        (number, self.newest.subscribe())
    }
}

/// The words of the page that the browser shows once the provider has sent the person back, in the
/// window's language, which the window gives (UI-03).
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BackPage {
    /// The language of the words, as HTML's `lang` names it.
    language: String,
    title: String,
    line: String,
}

/// What an operation of the contract takes of a provider's sign-in, as `ProviderLinkRequest`,
/// `ProviderSignInRequest` and `ProviderReauthenticationRequest` name each field.
#[derive(Serialize)]
pub struct ProviderAnswer {
    provider: String,
    code: String,
    code_verifier: String,
    redirect_uri: String,
}

/// How an attempt fails for the window.
#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ProviderFailure {
    /// The capabilities that the sender read last give the provider no page that the shell may open,
    /// or no client with an address on which it can take the answer, of which the log has a line.
    Unusable,
    /// The shell can listen on none of the addresses that the provider's clients list, as where
    /// other programs hold their ports, or can listen no more on the one that it chose, of which the log has a
    /// line.
    NotListening,
    /// The provider's page didn't open, of which the log has a line.
    NotOpened,
    /// The person said no at the provider.
    Cancelled,
    /// The provider answered with another error, or with an answer that holds no code.
    Refused,
    /// The provider sent no answer within [`ANSWERED_WITHIN`].
    Unanswered,
    /// The window gave the attempt up, or began another.
    GivenUp,
}

/// Opens the page of the provider whose key is `provider` in the system's browser, and gives the
/// window what the provider answered, once it has sent the person back to the loopback address on which
/// the shell then listened, with the window in front of the browser. The browser shows `page`. An
/// attempt that is under way ends first.
///
/// # Errors
///
/// Fails as [`ProviderFailure`] says.
#[tauri::command]
pub async fn continue_with<R: Runtime>(
    app: AppHandle<R>,
    window: WebviewWindow<R>,
    provider: String,
    page: BackPage,
) -> Result<ProviderAnswer, ProviderFailure> {
    let attempts = app.state::<Attempts>();
    let (number, mut newest) = attempts.next();
    // The attempt before this one has stopped listening once its turn is over, so that this one can
    // listen on the same address.
    let _turn = attempts.turn.lock().await;
    // An attempt that was given up, or that another took the place of, while it waited for its turn opens no page.
    // No test shows that, since nothing says when an attempt waits.
    if *newest.borrow_and_update() != number {
        return Err(ProviderFailure::GivenUp);
    }
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    let ways = ways(app.state::<Sender>().pages().provider(&provider));
    if ways.is_empty() {
        log.error("provider.unusable", &[]);
        return Err(ProviderFailure::Unusable);
    }
    let (way, listener) = listening(ways).await.map_err(|kind| {
        log.error("provider.not_listening", &[("kind", kind.name())]);
        ProviderFailure::NotListening
    })?;
    let Asked {
        page: address,
        state,
        code_verifier,
    } = way.ask(device.as_ref()).map_err(|kind| {
        log.error("page.failed", &[("kind", kind.name())]);
        ProviderFailure::NotOpened
    })?;
    let expected = Expected::new(way.path(), state);
    let page = written(&app.package_info().name, &page);
    // The opener can take a while, in which the person can press the link that opens the page again, or give the
    // page up: the first opens it, and the second ends the attempt at once.
    *attempts.page.lock().held() = Some(address.clone());
    let answered = async {
        opened(&address, &device, &log)
            .await
            .map_err(|_| Failed::ToOpen)?;
        answer(listener, expected, page)
            .await
            .map_err(Failed::ToListen)
    };
    let ended = first(answered, device.wait(ANSWERED_WITHIN), async {
        newest.changed().await.is_ok()
    })
    .await;
    *attempts.page.lock().held() = None;
    let (how, ended) = match ended {
        Ended::Answered(Ok(answered)) => {
            to_the_front(&window, device.as_ref(), &log).await;
            match answered {
                Answered::Code(code) => {
                    let answer = ProviderAnswer {
                        provider,
                        code,
                        code_verifier,
                        redirect_uri: way.redirect_uri().to_owned(),
                    };
                    ("answered", Ok(answer))
                }
                Answered::Cancelled => ("cancelled", Err(ProviderFailure::Cancelled)),
                Answered::Refused => ("refused", Err(ProviderFailure::Refused)),
            }
        }
        // The opener's line is written, and the listener's is the one of its failure (CODE-21).
        Ended::Answered(Err(Failed::ToOpen)) => return Err(ProviderFailure::NotOpened),
        Ended::Answered(Err(Failed::ToListen(kind))) => {
            log.error("provider.not_listening", &[("kind", kind.name())]);
            return Err(ProviderFailure::NotListening);
        }
        Ended::Waited => ("unanswered", Err(ProviderFailure::Unanswered)),
        Ended::GivenUp => ("given_up", Err(ProviderFailure::GivenUp)),
    };
    log.info("provider.ended", &[("how", how)]);
    ended
}

/// Opens the page that the attempt under way opened once more, as for a person who closed it.
///
/// # Errors
///
/// Fails as [`OpenFailure`] says: with [`OpenFailure::NoPage`] where no attempt waits for a provider's
/// answer, of which the log gets the line `page.refused`.
#[tauri::command]
pub async fn open_provider_again(
    attempts: State<'_, Attempts>,
    device: State<'_, Arc<dyn Device>>,
    log: State<'_, Arc<Log>>,
) -> Result<(), OpenFailure> {
    let page = attempts.page.lock().held().clone();
    let Some(address) = page else {
        log.error("page.refused", &[]);
        return Err(OpenFailure::NoPage);
    };
    opened(&address, device.inner(), log.inner()).await
}

/// Ends the attempt under way, where one is, which then stops listening.
#[tauri::command]
pub fn give_up_provider(attempts: State<'_, Attempts>) {
    attempts.next();
}

/// The first of `ways` on whose address the shell can listen, with what listens there.
///
/// # Errors
///
/// Fails, with the kind of the last failure, where it can listen on none.
async fn listening(ways: Vec<Way>) -> Result<(Way, TcpListener), FailureKind> {
    let mut failure = FailureKind::of(&std::io::ErrorKind::AddrNotAvailable);
    for way in ways {
        let listens = async {
            let listener = TcpListener::bind(way.address()).await?;
            let port = listener.local_addr()?.port();
            Ok::<_, std::io::Error>((listener, port))
        };
        match listens.await {
            Ok((listener, port)) => return Ok((way.on(port), listener)),
            Err(error) => failure = FailureKind::of(&error.kind()),
        }
    }
    Err(failure)
}

/// Why an attempt whose listener listens gets no answer.
enum Failed {
    /// The system's opener didn't take the page, of which the log has a line.
    ToOpen,
    /// The system lets the listener take no more connections.
    ToListen(FailureKind),
}

/// What ended the wait for a provider's answer.
enum Ended {
    /// The provider sent the person back, or the attempt failed.
    Answered(Result<Answered, Failed>),
    /// The time of the wait passed.
    Waited,
    /// The window gave the attempt up, or began another.
    GivenUp,
}

/// Completes as the first of the three does: an attempt that was given up is so, whatever came at once
/// with that.
async fn first(
    answered: impl Future<Output = Result<Answered, Failed>>,
    waited: impl Future<Output = ()>,
    given_up: impl Future<Output = bool>,
) -> Ended {
    let (mut answered, mut waited, mut given_up) = (pin!(answered), pin!(waited), pin!(given_up));
    poll_fn(|context| {
        if given_up.as_mut().poll(context).is_ready() {
            return Poll::Ready(Ended::GivenUp);
        }
        if let Poll::Ready(answered) = answered.as_mut().poll(context) {
            return Poll::Ready(Ended::Answered(answered));
        }
        waited.as_mut().poll(context).map(|()| Ended::Waited)
    })
    .await
}

/// Brings `window` before the browser ([`restored_and_focused`]). Where Tauri takes one of its calls no more,
/// as while the app ends, the log gets the line `window.not_in_front`, at `warn`, with the kind of the
/// failure. A system that leaves the window where it is tells Tauri nothing, and the person finds the window
/// by themselves.
async fn to_the_front<R: Runtime>(window: &WebviewWindow<R>, device: &dyn Device, log: &Log) {
    if let Err(error) = restored_and_focused(window, device).await {
        let kind = FailureKind::of(&error);
        log.warn("window.not_in_front", &[("kind", kind.name())]);
    }
}

/// Shows `window` where the person minimized it, or hid the app, as macOS lets them, and gives it focus.
/// Tauri's runtime of windows gives focus to no window that is minimized or hidden still, as one is on
/// macOS until the system has shown it, so this waits for that, [`RESTORED_LOOKS`] times
/// [`RESTORED_EVERY`] at most.
async fn restored_and_focused<R: Runtime>(
    window: &WebviewWindow<R>,
    device: &dyn Device,
) -> tauri::Result<()> {
    #[cfg(target_os = "macos")]
    window.app_handle().show()?;
    window.unminimize()?;
    for _ in 0..RESTORED_LOOKS {
        if shows(window.clone()).await? {
            break;
        }
        device.wait(RESTORED_EVERY).await;
    }
    window.set_focus()
}

/// Whether `window` is neither minimized nor hidden. Each of the two calls waits for the thread that runs the
/// windows, so they run where the async runtime puts blocking work (CODE-07).
async fn shows<R: Runtime>(window: WebviewWindow<R>) -> tauri::Result<bool> {
    tauri::async_runtime::spawn_blocking(
        move || Ok(!window.is_minimized()? && window.is_visible()?),
    )
    .await?
}
