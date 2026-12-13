//! Whether the account of the session owes a step, on which the stream waits after a refusal of
//! its open of a step that the account owes (STARTUP-016).

use tokio::sync::watch;

/// Whether the account owes the proof of its email address or an authenticator app, as the last
/// refusal of such a step that the sender told the area of, or the last read of the session that
/// answered one, says. The area's plugin gives the app it.
pub struct Owing(watch::Sender<bool>);

impl Default for Owing {
    fn default() -> Self {
        Self(watch::Sender::new(false))
    }
}

impl Owing {
    /// Holds that the account owes a step, where `owes` holds, and that it owes neither otherwise.
    pub fn set(&self, owes: bool) {
        self.0.send_replace(owes);
    }

    /// What tells of whether the account owes a step, from its value now on.
    pub fn watch(&self) -> watch::Receiver<bool> {
        self.0.subscribe()
    }
}
