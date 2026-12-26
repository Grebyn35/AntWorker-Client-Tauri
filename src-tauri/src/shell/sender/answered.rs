//! When the sender asks for the answers to a refusal of the session's tokens, when it tells of one
//! of the other refusals that an area answers, and when it sends a request again (SHELL-044,
//! SHELL-045, SHELL-055).

use std::sync::Arc;

use super::answer::{Success, Unread};
use super::{Attempted, Body, SendFailure, Sender, Sent};
use crate::contract::operations::{Operation, OperationAccess};
use crate::shell::answers::{Answer, Asked, Stamp, Told};
use crate::shell::device::Device;
use crate::shell::log::Log;

impl Sender {
    /// How the request `sent` ends, whose last try ended as `ended`, carrying the access token of
    /// the tokens whose stamp is `carried`, where it carried one (SHELL-044). Where its last try
    /// was refused with a code of [`Told`] that the copy documents for the operation with the
    /// refusal's status, the sender tells its answers, and the request ends as answered
    /// (SHELL-055). Where it was refused with a code of [`Asked`] that the copy documents for the
    /// operation with the refusal's status, and carried the access token that the sender keeps, the
    /// sender asks its answers ([`Sender::ask`]), and goes on as the answer says: it sends the
    /// request again ([`Sender::again_but_a_batch`]), ends it as answered, or ends it with the
    /// answer's failure. Where the try carried another access token, or none for an operation that
    /// is not `public` while the sender keeps one, it sends the request again
    /// ([`Sender::again_but_a_batch`]), and where it carried one and the sender keeps none, it ends
    /// the request as answered. Otherwise the request ends as it ended. Its end comes with the
    /// stamp of the tokens whose access token the last try carried, where it carried one.
    pub(super) async fn answered<T: Success>(
        &self,
        sent: &Sent<'_, T>,
        (ended, carried): Attempted<T>,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> (Result<T, SendFailure>, Option<Stamp>) {
        let Some(code) = refused_with(sent.operation, &ended) else {
            return (ended.map_err(Unread::failure), carried);
        };
        if let Some(told) = Told::of(code) {
            return (self.told(told, ended), carried);
        }
        let Some(asked) = Asked::of(code) else {
            return (ended.map_err(Unread::failure), carried);
        };
        let answered = Err(SendFailure::Answered { code: asked.code() });
        match (carried, self.session.stamp()) {
            (Some(stamp), Some(kept)) if stamp == kept => match self.ask(asked, stamp).await {
                Some(Answer::Renewed) => {
                    self.again_but_a_batch(sent, ended, carried, device, log)
                        .await
                }
                Some(Answer::Ended) => (answered, carried),
                Some(Answer::Failed(failure)) => (Err(failure), carried),
                None => (ended.map_err(Unread::failure), carried),
            },
            (Some(_), None) => (answered, carried),
            (Some(_), Some(_)) => {
                self.again_but_a_batch(sent, ended, carried, device, log)
                    .await
            }
            (None, Some(_)) if sent.operation.access != OperationAccess::Public => {
                self.again_but_a_batch(sent, ended, carried, device, log)
                    .await
            }
            (None, _) => (ended.map_err(Unread::failure), carried),
        }
    }

    /// Sends the request `sent` again as [`Sender::again`] does, but a batch of the telemetry,
    /// which the sender sends no more: it ends as its last try, `ended`, ended, with `carried`,
    /// the stamp of the tokens whose access token that try carried (SHELL-050).
    async fn again_but_a_batch<T: Success>(
        &self,
        sent: &Sent<'_, T>,
        ended: Result<T, Unread>,
        carried: Option<Stamp>,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> (Result<T, SendFailure>, Option<Stamp>) {
        if matches!(sent.body, Body::Batch(..)) {
            return (ended.map_err(Unread::failure), carried);
        }
        self.again(sent, device, log).await
    }

    /// Sends the request `sent` again, once, as a request of its own, with its own tries and a
    /// [`super::patience::Patience`] of its own, and the key of the first (SHELL-045). It ends as it
    /// ends, but where its
    /// last try was refused with a code of [`Told`] that the copy documents for the operation with
    /// the refusal's status, as answered once the sender told its answers (SHELL-055), and where it
    /// was refused with a code of [`Asked`] that the copy documents for the operation with the
    /// refusal's status:
    /// where the try carried an access token and the sender keeps none, as answered, and where
    /// the refusal is of [`Asked::Unauthenticated`] and the try carried the access token that the
    /// sender keeps, as the answer that the sender asks for says, or as it ended where the answer
    /// leaves the session to other tokens. Its end comes with the stamp of the tokens whose access
    /// token its last try carried, where it carried one.
    async fn again<T: Success>(
        &self,
        sent: &Sent<'_, T>,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> (Result<T, SendFailure>, Option<Stamp>) {
        let (ended, carried) = self.attempt(sent, device, log).await;
        let Some(code) = refused_with(sent.operation, &ended) else {
            return (ended.map_err(Unread::failure), carried);
        };
        if let Some(told) = Told::of(code) {
            return (self.told(told, ended), carried);
        }
        let Some(asked) = Asked::of(code) else {
            return (ended.map_err(Unread::failure), carried);
        };
        let answered = Err(SendFailure::Answered { code: asked.code() });
        let end = match (carried, self.session.stamp()) {
            (Some(_), None) => answered,
            (Some(stamp), Some(kept)) if stamp == kept && asked == Asked::Unauthenticated => {
                match self.ask(asked, stamp).await {
                    Some(Answer::Ended) => answered,
                    Some(Answer::Failed(failure)) => Err(failure),
                    Some(Answer::Renewed) | None => ended.map_err(Unread::failure),
                }
            }
            _ => ended.map_err(Unread::failure),
        };
        (end, carried)
    }

    /// How a request that was refused with `told`, and ended as `ended`, ends: as answered, once the
    /// sender told the answers that it was given of the refusal (SHELL-055), and as it ended where
    /// it was given none, which no app that the composition file builds is.
    fn told<T>(&self, told: Told, ended: Result<T, Unread>) -> Result<T, SendFailure> {
        let Some(answers) = self.answers.get() else {
            return ended.map_err(Unread::failure);
        };
        answers.tell(told);
        Err(SendFailure::Answered { code: told.code() })
    }

    /// The answer of the answers that the sender was given to `asked`, of a try that carried the
    /// access token of the tokens of `carried`. `None` where it was given none, which no app that
    /// the composition file builds is.
    async fn ask(&self, asked: Asked, carried: Stamp) -> Option<Answer> {
        let answers = Arc::clone(self.answers.get()?);
        Some(answers.answer(asked, carried).await)
    }
}

/// The code of the refusal of `ended`, where the copy documents that code for `operation` with
/// the refusal's status.
fn refused_with<'a, T>(operation: &Operation, ended: &'a Result<T, Unread>) -> Option<&'a str> {
    let Err(Unread::Refused(refusal)) = ended else {
        return None;
    };
    let documented = operation
        .refusals
        .iter()
        .any(|(status, code)| *status == refusal.status() && *code == refusal.code());
    documented.then(|| refusal.code())
}
