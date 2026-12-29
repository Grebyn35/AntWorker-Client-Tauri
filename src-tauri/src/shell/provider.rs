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
use listener::{Answered, Expected, answer, shows};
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
    /// The address that the attempt under way opened, while it waits for the provider's answer. A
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
pub struct Page {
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
    /// other programs hold their ports, of which the log has a line.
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
    page: Page,
) -> Result<ProviderAnswer, ProviderFailure> {
    let attempts = app.state::<Attempts>();
    let (number, mut newest) = attempts.next();
    // The attempt before this one has stopped listening once its turn is over, so that this one can
    // listen on the same address.
    let _turn = attempts.turn.lock().await;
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
    opened(&address, &device, &log)
        .await
        .map_err(|_| ProviderFailure::NotOpened)?;
    *attempts.page.lock().held() = Some(address);
    let expected = Expected::new(way.path(), state);
    let shows = shows(&app.package_info().name, &page);
    let ended = first(
        answer(listener, expected, shows),
        device.wait(ANSWERED_WITHIN),
        async { newest.changed().await.is_ok() },
    )
    .await;
    *attempts.page.lock().held() = None;
    let ended = match ended {
        Ended::Answered(Ok(answered)) => {
            to_the_front(&window, device.as_ref(), &log).await;
            match answered {
                Answered::Code(code) => Ok(ProviderAnswer {
                    provider,
                    code,
                    code_verifier,
                    redirect_uri: way.redirect_uri().to_owned(),
                }),
                Answered::Cancelled => Err(ProviderFailure::Cancelled),
                Answered::Refused => Err(ProviderFailure::Refused),
            }
        }
        Ended::Answered(Err(kind)) => {
            log.error("provider.not_listening", &[("kind", kind.name())]);
            Err(ProviderFailure::NotListening)
        }
        Ended::Waited => Err(ProviderFailure::Unanswered),
        Ended::GivenUp => Err(ProviderFailure::GivenUp),
    };
    log.info("provider.ended", &[("how", how(&ended))]);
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

/// What ended the wait for a provider's answer.
enum Ended {
    /// The provider sent the person back, or the shell can listen no more.
    Answered(Result<Answered, FailureKind>),
    /// The time of the wait passed.
    Waited,
    /// The window gave the attempt up, or began another.
    GivenUp,
}

/// Completes as the first of the three does: an attempt that was given up is so, whatever came at once
/// with that.
async fn first(
    answered: impl Future<Output = Result<Answered, FailureKind>>,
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

/// How the attempt ended, as the log says it.
const fn how(ended: &Result<ProviderAnswer, ProviderFailure>) -> &'static str {
    match ended {
        Ok(_) => "answered",
        Err(ProviderFailure::Cancelled) => "cancelled",
        Err(ProviderFailure::Refused) => "refused",
        Err(ProviderFailure::Unanswered) => "unanswered",
        Err(ProviderFailure::GivenUp) => "given_up",
        Err(
            ProviderFailure::Unusable | ProviderFailure::NotListening | ProviderFailure::NotOpened,
        ) => "failed",
    }
}

/// Brings `window` before the browser ([`restored_and_focused`]). Where Tauri says that it can't, the log
/// gets the line `window.not_in_front`, at `warn`, with the kind of the failure: the person finds the
/// window by themselves.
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
        if !window.is_minimized()? && window.is_visible()? {
            break;
        }
        device.wait(RESTORED_EVERY).await;
    }
    window.set_focus()
}
