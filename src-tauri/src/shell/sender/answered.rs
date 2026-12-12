//! When the sender asks for the answers to a refusal of the session's tokens, and when it sends a
//! request again (SHELL-044, SHELL-045).

use std::sync::Arc;

use super::answer::Unread;
use super::{Attempted, OperationAnswer, SendFailure, Sender, Sent};
use crate::contract::operations::{Operation, OperationAccess};
use crate::shell::answers::{Answer, Asked, Stamp};
use crate::shell::device::Device;
use crate::shell::log::Log;

impl Sender {
    /// How the request `sent` ends, which ended as `attempted` (SHELL-044). Where its last try was
    /// refused with a code of [`Asked`] that the copy documents for the operation, and carried
    /// the access token that the sender keeps, the sender asks its answers ([`Sender::ask`]),
    /// and goes on as the answer says: it sends the request again ([`Sender::again`]), ends it as
    /// answered, or ends it with the answer's failure. Where the try carried another access
    /// token, or none for an operation that is not `public` while the sender keeps one, it sends
    /// the request again, and where it carried one and the sender keeps none, it ends the
    /// request as answered. Otherwise the request ends as it ended.
    pub(super) async fn answered(
        &self,
        sent: &Sent<'_>,
        (ended, carried): Attempted,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> Result<OperationAnswer, SendFailure> {
        let Some(asked) = asked(sent.operation, &ended) else {
            return ended.map_err(Unread::failure);
        };
        match (carried, self.session.stamp()) {
            (Some(carried), Some(kept)) if carried == kept => {
                match self.ask(asked, carried).await {
                    Some(Answer::Renewed) => self.again(sent, device, log).await,
                    Some(Answer::Ended) => Err(SendFailure::Answered { code: asked.code() }),
                    Some(Answer::Failed(failure)) => Err(failure),
                    None => ended.map_err(Unread::failure),
                }
            }
            (Some(_), None) => Err(SendFailure::Answered { code: asked.code() }),
            (Some(_), Some(_)) => self.again(sent, device, log).await,
            (None, Some(_)) if sent.operation.access != OperationAccess::Public => {
                self.again(sent, device, log).await
            }
            (None, _) => ended.map_err(Unread::failure),
        }
    }

    /// Sends the request `sent` again, once, as a request of its own, with its own tries and its
    /// own [`super::ANSWER_WAIT`], and the key of the first (SHELL-045). It ends as it ends, but where its
    /// last try was refused with a code of [`Asked`] that the copy documents for the operation:
    /// where the try carried an access token and the sender keeps none, as answered, and where
    /// the refusal is of [`Asked::Unauthenticated`] and the try carried the access token that the
    /// sender keeps, as the answer that the sender asks for says, or as it ended where the answer
    /// leaves the session to other tokens.
    async fn again(
        &self,
        sent: &Sent<'_>,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> Result<OperationAnswer, SendFailure> {
        let (ended, carried) = self.attempt(sent, device, log).await;
        let Some(asked) = asked(sent.operation, &ended) else {
            return ended.map_err(Unread::failure);
        };
        match (carried, self.session.stamp()) {
            (Some(_), None) => Err(SendFailure::Answered { code: asked.code() }),
            (Some(carried), Some(kept)) if carried == kept && asked == Asked::Unauthenticated => {
                match self.ask(asked, carried).await {
                    Some(Answer::Ended) => Err(SendFailure::Answered { code: asked.code() }),
                    Some(Answer::Failed(failure)) => Err(failure),
                    Some(Answer::Renewed) | None => ended.map_err(Unread::failure),
                }
            }
            _ => ended.map_err(Unread::failure),
        }
    }

    /// The answer of the answers that the sender was given to `asked`, of a try that carried the
    /// access token of the tokens of `carried`. `None` where it was given none, which no app that
    /// the composition file builds is.
    async fn ask(&self, asked: Asked, carried: Stamp) -> Option<Answer> {
        let answers = Arc::clone(self.answers.get()?);
        Some(answers.answer(asked, carried).await)
    }
}

/// The refusal of `ended` that the sender asks for an answer to ([`Asked`]): a refusal of a code
/// of [`Asked`] that the copy documents for `operation`, by its status.
fn asked(operation: &Operation, ended: &Result<OperationAnswer, Unread>) -> Option<Asked> {
    let Err(Unread::Refused(refusal)) = ended else {
        return None;
    };
    let documented = operation
        .refusals
        .iter()
        .any(|(status, code)| *status == refusal.status() && *code == refusal.code());
    documented.then(|| Asked::of(refusal.code())).flatten()
}
