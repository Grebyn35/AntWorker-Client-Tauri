//! The shell's telemetry (CODE-22): what the shell holds of its log and of the requests that the
//! sender sends (SHELL-046, SHELL-047), whom it asks whether the person consents (SHELL-049), and
//! when it sends what it holds to the contract's three telemetry operations (SHELL-048,
//! SHELL-050).

mod consent;
mod held;
mod names;
mod otlp;
mod sending;

use std::sync::{Arc, Mutex, MutexGuard, OnceLock};
use std::time::SystemTime;

use tokio::sync::watch;

use super::answers::Stamp;
use super::device::Device;
use super::lock::Held as _;
use super::log::Level;

pub use consent::{Consent, Consents};
pub use held::{Ended, Ids, Link, Request};
pub use otlp::Resource;
pub use sending::run;

use held::{Held, Line, Span, Taken};

/// The session, as the telemetry knows it.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Session {
    /// The sender hasn't read the store of secrets yet (SHELL-030).
    Unread,
    /// The sender keeps no session's tokens.
    None,
    /// The sender keeps the tokens of the stamp.
    Kept(Stamp),
}

/// What the shell knows of the person's consent, for the tokens of a stamp.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Known {
    /// The shell asked, and no answer has come yet.
    Asking,
    /// The person consents.
    Given,
    /// The person doesn't.
    Withheld,
    /// The answer couldn't read the consent, so the shell asks again at the next change of the
    /// tokens, which makes their stamp another, or at the next answer of the capabilities.
    Unread,
}

/// What the shell holds, and what it knows of whether it may send it.
struct State {
    session: Session,
    /// Whether the deployment offers the clients' telemetry, as the last answer of
    /// `GET /v1/capabilities` that the sender read said, or as a refusal of
    /// `request.feature_disabled` said since: `None` until either comes.
    offered: Option<bool>,
    /// What the shell knows of the consent, with the stamp of the tokens that it knows it for.
    consent: Option<(Stamp, Known)>,
    held: Held,
}

impl State {
    /// What the shell knows of the consent of the session whose tokens it keeps, where it keeps
    /// any and knows something of it.
    fn known(&self) -> Option<Known> {
        match (self.session, self.consent) {
            (Session::Kept(kept), Some((stamp, known))) if kept == stamp => Some(known),
            _ => None,
        }
    }

    /// Whether the shell holds what is recorded (SHELL-046): while it hasn't read the store of
    /// secrets, and while it keeps a session's tokens, but where the deployment doesn't offer the
    /// telemetry, or the person doesn't consent.
    fn holds(&self) -> bool {
        self.session != Session::None
            && self.offered != Some(false)
            && self.known() != Some(Known::Withheld)
    }

    /// The stamp of the tokens for which the shell may send what it holds (SHELL-048): those that
    /// it keeps, where the deployment offers the telemetry and the person consents.
    fn sending(&self) -> Option<Stamp> {
        match self.session {
            Session::Kept(stamp)
                if self.offered == Some(true) && self.known() == Some(Known::Given) =>
            {
                Some(stamp)
            }
            _ => None,
        }
    }

    /// The stamp of the tokens for which the shell asks whether the person consents (SHELL-049):
    /// those that it keeps, where the deployment offers the telemetry and the shell knows nothing
    /// of the consent of their session.
    fn to_ask(&self) -> Option<Stamp> {
        match self.session {
            Session::Kept(stamp) if self.offered == Some(true) && self.known().is_none() => {
                Some(stamp)
            }
            _ => None,
        }
    }

    /// Drops what the shell holds, where it holds nothing from then on.
    fn settle(&mut self) {
        if !self.holds() {
            self.held = Held::default();
        }
    }
}

/// What the loop that sends the telemetry does next.
enum Step {
    /// It asks whether the person of the tokens of the stamp consents.
    Ask(Stamp),
    /// It sends what the shell holds for the tokens of the stamp, once its wait has passed.
    Send(Stamp),
    /// It waits for a change of what the shell knows.
    Idle,
}

/// The shell's telemetry.
pub struct Telemetry {
    resource: Resource,
    /// Whole after each change made under its lock, since none of them panics: each sets a value,
    /// or adds to a list or a count, or takes what the lists hold.
    state: Mutex<State>,
    /// Told of each change of the session's tokens, of each answer of the capabilities, and of
    /// each other change that changes whom the shell asks for the consent or sends what it holds
    /// for ([`Telemetry::change`]), which the loop that sends waits on (SHELL-048).
    changed: watch::Sender<()>,
    /// The answer that the shell asks for whether the person consents, which the shell's
    /// composition file gives it as the app starts, before the window opens.
    consents: OnceLock<Arc<dyn Consents>>,
}

impl Telemetry {
    /// The telemetry of the app of `resource`, which holds what is recorded from its start, before
    /// the sender has read the store of secrets (SHELL-030), and from then on as SHELL-046 says.
    pub fn new(resource: Resource) -> Self {
        Self {
            resource,
            state: Mutex::new(State {
                session: Session::Unread,
                offered: None,
                consent: None,
                held: Held::default(),
            }),
            changed: watch::Sender::new(()),
            consents: OnceLock::new(),
        }
    }

    /// Gives the telemetry `consents`, which it asks from then on. Where it was given an answer
    /// already, it keeps that one.
    pub fn consent_with(&self, consents: Arc<dyn Consents>) {
        let _kept = self.consents.set(consents);
    }

    /// The state, under its lock.
    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().held()
    }

    /// Changes the state by `change`, drops what the shell holds where it holds nothing from then
    /// on, and tells the loop that sends where the change changed the tokens for which the shell
    /// is to ask whether the person consents, or those for which it may send what it holds.
    fn change(&self, change: impl FnOnce(&mut State)) {
        self.changed_by(change, false);
    }

    /// Changes the state as [`Telemetry::change`] does, and tells the loop that sends whatever the
    /// change changed, so that it ends its wait (SHELL-048).
    fn change_and_end_the_wait(&self, change: impl FnOnce(&mut State)) {
        self.changed_by(change, true);
    }

    /// Changes the state by `change`, drops what the shell holds where it holds nothing from then
    /// on, and tells the loop that sends where `always` is true, or where the change changed what
    /// [`State::to_ask`] or [`State::sending`] gives.
    fn changed_by(&self, change: impl FnOnce(&mut State), always: bool) {
        let mut state = self.state();
        let before = (state.to_ask(), state.sending());
        change(&mut state);
        state.settle();
        let after = (state.to_ask(), state.sending());
        drop(state);
        if always || before != after {
            self.changed.send_replace(());
        }
    }

    /// Holds the line of the log of `half`, at `time` and `level`, which says that `event`
    /// happened, with `values`, where the shell holds what is recorded.
    pub fn line(
        &self,
        time: SystemTime,
        level: Level,
        half: &str,
        event: &str,
        values: &[(&str, &str)],
    ) {
        self.hold(|| Line::of(time, level, half, event, values));
    }

    /// Holds the shell's line of the log about the try whose span's IDs are `span`, as
    /// [`Telemetry::line`] holds a line, with those IDs (SHELL-051).
    pub fn line_of_try(
        &self,
        span: Ids,
        time: SystemTime,
        level: Level,
        event: &str,
        values: &[(&str, &str)],
    ) {
        self.hold(|| Line {
            span: Some(span),
            ..Line::of(time, level, "shell", event, values)
        });
    }

    /// Holds the line that `line` makes, where the shell holds what is recorded.
    fn hold(&self, line: impl FnOnce() -> Line) {
        let mut state = self.state();
        if state.holds() {
            state.held.line(line());
        }
    }

    /// The IDs of the span of a try that begins now, from the system's generator of random
    /// numbers, which it reads through `device`, and whether the shell may send what it holds now
    /// (SHELL-048), so that the try carries the span's `traceparent` (SHELL-056). `None`
    /// where the generator gives none, and the try is then no span.
    pub fn begin(&self, device: &dyn Device) -> Option<(Ids, bool)> {
        let mut ids = Ids {
            trace_id: [0; 16],
            span_id: [0; 8],
        };
        if device.random_bytes(&mut ids.trace_id).is_err()
            || device.random_bytes(&mut ids.span_id).is_err()
        {
            return None;
        }
        Some((ids, self.state().sending().is_some()))
    }

    /// Holds the span of `request`, of the IDs `ids`, and its measure, where the shell holds what
    /// is recorded. The span links to the trace context of the try's answer where that names
    /// another trace than the span's (SHELL-047).
    pub fn request(&self, ids: Ids, mut request: Request) {
        let own = held::hex(&ids.trace_id);
        if request
            .link
            .as_ref()
            .is_some_and(|link| link.trace_id == own)
        {
            request.link = None;
        }
        let mut state = self.state();
        if state.holds() {
            state.held.request(Span { ids, request });
        }
    }

    /// Tells the telemetry that the sender keeps the tokens of `stamp`, or none.
    pub fn session(&self, stamp: Option<Stamp>) {
        self.change_and_end_the_wait(|state| {
            state.session = stamp.map_or(Session::None, Session::Kept);
        });
    }

    /// Tells the telemetry whether the deployment offers the clients' telemetry, as an answer of
    /// the capabilities says, after which it asks again for a consent that it couldn't read.
    pub fn offered(&self, offered: bool) {
        self.change_and_end_the_wait(|state| {
            state.offered = Some(offered);
            if state.known() == Some(Known::Unread) {
                state.consent = None;
            }
        });
    }

    /// Tells the telemetry that the person of the tokens of `stamp` consents, where `consents` is
    /// true, and that they don't otherwise, as a frame of the stream told `startup`, in place of
    /// what it knew (SHELL-054).
    pub fn told(&self, stamp: Stamp, consents: bool) {
        let known = if consents {
            Known::Given
        } else {
            Known::Withheld
        };
        self.change(|state| state.consent = Some((stamp, known)));
    }

    /// Tells the telemetry that what it holds of the consent may be old, in place of what it knew,
    /// so that it asks again (SHELL-054).
    pub fn forget_consent(&self) {
        self.change(|state| state.consent = None);
    }

    /// Tells the telemetry that a batch sent for the tokens of `stamp` was refused with `code`,
    /// which ended it as a refusal, or as answered where the sender told `startup` of the refusal
    /// (SHELL-055) (SHELL-050): the person of those tokens doesn't consent where it is
    /// `client_telemetry.consent_required`, which it holds where the sender still keeps them, in
    /// the place of what it knew of their consent, and the deployment doesn't offer the telemetry
    /// where it is `request.feature_disabled`.
    fn refused(&self, stamp: Stamp, code: &str) {
        match code {
            "client_telemetry.consent_required" => self.change(|state| {
                if state.session == Session::Kept(stamp) {
                    state.consent = Some((stamp, Known::Withheld));
                }
            }),
            "request.feature_disabled" => self.change(|state| state.offered = Some(false)),
            _ => {}
        }
    }

    /// What the loop that sends does next: where it is to ask, the shell knows from then on that
    /// it asks.
    fn next(&self) -> Step {
        let mut state = self.state();
        if let Some(stamp) = state.to_ask() {
            state.consent = Some((stamp, Known::Asking));
            return Step::Ask(stamp);
        }
        state.sending().map_or(Step::Idle, Step::Send)
    }

    /// Tells the telemetry the answer `consent` to whether the person of the tokens of `stamp`
    /// consents, where it is still asking for those tokens.
    fn consented(&self, stamp: Stamp, consent: Consent) {
        self.change(|state| {
            if state.consent != Some((stamp, Known::Asking)) {
                return;
            }
            state.consent = match consent {
                Consent::Given => Some((stamp, Known::Given)),
                Consent::Withheld => Some((stamp, Known::Withheld)),
                Consent::Unread => Some((stamp, Known::Unread)),
            };
        });
    }

    /// Takes what the shell holds, at `now`, where it may send it for the tokens of `stamp`.
    fn take(&self, stamp: Stamp, now: SystemTime) -> Option<Taken> {
        let mut state = self.state();
        (state.sending() == Some(stamp)).then(|| state.held.take(now))
    }

    /// Whether the shell may send what it holds for the tokens of `stamp`.
    pub fn sends_for(&self, stamp: Stamp) -> bool {
        self.state().sending() == Some(stamp)
    }
}
