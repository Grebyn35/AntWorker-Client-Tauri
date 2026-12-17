//! What the sender does for the shell's telemetry: it tells the telemetry of each try of a
//! request that it sends and of what the capabilities say of the telemetry (SHELL-046, SHELL-047),
//! and sends a batch of the telemetry (SHELL-048). Beside what the capabilities say of the
//! telemetry, it keeps the address of their terms of service for the pages elsewhere (SHELL-072).

use std::sync::Arc;
use std::time::SystemTime;

use serde_json::Value;

use super::answer::{self, Answered, Success, Unread};
use super::unanswered::Unanswered;
use super::{Body, OperationAnswer, SendFailure, Sender, Sent};
use crate::contract::operations::Operation;
use crate::contract::requests::AnswerBody;
use crate::contract::{Fields, Json, from_json};
use crate::shell::answers::Stamp;
use crate::shell::device::Device;
use crate::shell::failure::FailureKind;
use crate::shell::log::Log;
use crate::shell::telemetry::{Ended, Ids, Link, Request};

/// The media type of a batch's body, and of the body of its answer.
const JSON: &str = "application/json";

/// What a try's span holds of its trace: its IDs, where the try is a span, and the trace context
/// that the try's answer gave, where it gave one.
pub struct Traced {
    pub span: Option<Ids>,
    pub link: Option<Link>,
}

/// The answer to a batch that the API took.
pub struct Taken {
    status: u16,
}

impl Success for Taken {
    fn status(&self) -> u16 {
        self.status
    }
}

impl Sender {
    /// Sends `batch`, the body of a request of `operation`, one of the contract's three telemetry
    /// operations, as JSON, for the tokens of `stamp`, with the tries and the answers of any
    /// request, through `device` (SHELL-036, SHELL-044), but a try after the first only while the
    /// telemetry may still send for those tokens ([`Sender::may_try_again`]), and no sending again
    /// (SHELL-050). It reads its answer as [`taken`] does.
    ///
    /// # Errors
    ///
    /// Fails as [`SendFailure`] says.
    pub async fn send_batch(
        &self,
        operation: &'static Operation,
        batch: Vec<u8>,
        stamp: Stamp,
        device: &Arc<dyn Device>,
        log: &Arc<Log>,
    ) -> Result<(), SendFailure> {
        self.session.read(device, log).await;
        let sent = Sent {
            operation,
            body: Body::Batch(&batch, stamp),
            parts: &Value::Null,
            key: None,
            read: |operation, answered| taken(operation, &answered),
        };
        let attempted = self.attempt(&sent, device, log).await;
        let (ended, _) = self.answered(&sent, attempted, device, log).await;
        ended.map(|_| ())
    }

    /// Whether the sender may make a try of `sent` after its first: of a batch of the telemetry,
    /// while the telemetry may still send for the tokens that it sent the batch for (SHELL-050),
    /// and of any other request, always.
    pub(super) fn may_try_again<T: Success>(&self, sent: &Sent<'_, T>) -> bool {
        match sent.body {
            Body::Batch(_, stamp) => self.telemetry.sends_for(stamp),
            Body::Request { .. } | Body::Empty => true,
        }
    }

    /// Tells the telemetry of the try of `sent` whose number among the request's tries is
    /// `tried`, from `start` to `end`, which ended as `ended`, where `traced` gives
    /// the IDs of its span, as it gives none of a batch of the telemetry (SHELL-047).
    pub(super) fn tried<T: Success>(
        &self,
        sent: &Sent<'_, T>,
        (start, end): (SystemTime, SystemTime),
        tried: u32,
        ended: &Result<T, Unread>,
        traced: Traced,
    ) {
        let Some(ids) = traced.span else {
            return;
        };
        let operation = sent.operation;
        let ended = match ended {
            Ok(answer) => Ended::Succeeded(answer.status()),
            Err(Unread::Refused(refusal)) => Ended::Refused {
                status: refusal.status(),
                error: operation
                    .refusals
                    .iter()
                    .find(|(status, code)| *status == refusal.status() && *code == refusal.code())
                    .map_or("_OTHER", |(_, code)| *code),
            },
            Err(Unread::Undocumented(status)) => Ended::Undocumented(*status),
            Err(Unread::NoAnswer(kind)) if *kind == FailureKind::of(&Unanswered::Waited) => {
                Ended::NoAnswer("timeout")
            }
            Err(Unread::NoAnswer(_)) => Ended::NoAnswer("connection_error"),
            Err(Unread::Unsent(_)) => Ended::NoAnswer("_OTHER"),
        };
        self.telemetry.request(
            ids,
            Request {
                operation,
                start,
                end,
                tried,
                ended,
                link: traced.link,
            },
        );
    }

    /// Tells the telemetry whether the deployment offers the clients' telemetry, where `answered`
    /// is an answer of `GET /v1/capabilities`: where its `features` hold `client_telemetry` as
    /// true, and that it doesn't otherwise, as where they lack it (ADR-0010). Keeps the address of
    /// its terms of service, or none, for the pages that open elsewhere (SHELL-072).
    pub(super) fn noted(&self, answered: &OperationAnswer) {
        if let AnswerBody::Capabilities(capabilities) = &answered.body {
            self.telemetry
                .offered(capabilities.features.client_telemetry == Some(true));
            self.pages.noted(
                capabilities
                    .terms_of_service
                    .as_ref()
                    .map(|terms| terms.url.as_str()),
            );
        }
    }
}

/// Reads `answered`, the answer to a batch of `operation`: one of 400 or more as [`answer::read`]
/// reads it, and one of 200, the one success that the copy documents, as taken, where its
/// `Content-Type` names [`JSON`] once and its body is a JSON object that names no field twice, at
/// any depth, as the copy's `BatchTakenJson` is. Any other answer is undocumented.
fn taken(operation: &'static Operation, answered: &Answered) -> Result<Taken, Unread> {
    if answered.status >= 400 {
        return answer::read(operation, answered).map(|_| Taken {
            status: answered.status,
        });
    }
    let is_object = answered
        .body
        .as_ref()
        .is_some_and(|body| from_json::<Fields<Json>>(body).is_ok());
    let is_json = answer::media_type(&answered.headers) == Some(Some(JSON.to_owned()));
    if answered.status == 200 && operation.successes.contains(&200) && is_json && is_object {
        Ok(Taken {
            status: answered.status,
        })
    } else {
        Err(Unread::Undocumented(answered.status))
    }
}
