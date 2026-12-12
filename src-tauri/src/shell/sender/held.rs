//! What the shell alone holds (SEC-02), in the bodies of the requests that take it, and out of
//! the answers that give it: the session's tokens, the device tokens, the installation's ID and
//! the device's name.

use serde_json::Value;

use super::cleared::ClearedBuffer;
use super::device_tokens::hash;
use super::{OperationAnswer, Sender};
use crate::contract::operations::Operation;
use crate::contract::requests::{AnswerBody, OperationRequest};
use crate::contract::schemas::{DeviceId, DeviceName};
use crate::shell::failure::FailureKind;
use crate::shell::log::Log;

/// The operations whose answer 204 ends the session that sent them (SHELL-031).
const ENDING: [&str; 2] = [
    "DELETE /v1/users/me/sessions/current",
    "DELETE /v1/users/me",
];

/// The fields of a body that the shell alone holds of the device: the installation's ID, and
/// the device's name where the system gives one (SHELL-034).
pub struct DeviceFields {
    pub id: DeviceId,
    pub name: Option<DeviceName>,
}

impl Sender {
    /// Takes what the shell alone holds out of `answered`, the answer of `request`, of
    /// `operation`, and keeps it: the session's tokens of a `SessionResponse` that holds both
    /// (SHELL-027), and its device token (SHELL-039), beside the hash of the email address that
    /// SHELL-040 names, and the challenge that a sign-in with a password answered (SHELL-040).
    /// Where `operation` is one of [`ENDING`] and the answer's status is 204, it ends the session
    /// (SHELL-031), with each key that the sender kept (SHELL-038). A failure of the store of
    /// secrets is a line of `log` (SHELL-032).
    pub(super) fn take_held(
        &self,
        operation: &Operation,
        request: &OperationRequest,
        answered: &mut OperationAnswer,
        log: &Log,
    ) {
        match &mut answered.body {
            AnswerBody::SessionResponse(response) => {
                let tokens = (response.access_token.take(), response.refresh_token.take());
                if let (Some(access_token), Some(refresh_token)) = tokens {
                    self.session.keep(access_token, refresh_token, log);
                }
                if let Some(device_token) = response.device_token.take() {
                    let email_hash = match request {
                        OperationRequest::PostV1Sessions { body } => Some(hash(&body.email.0)),
                        OperationRequest::PostV1Users { body } => Some(hash(&body.email.0)),
                        OperationRequest::PostV1SessionsSecondFactor { body } => {
                            self.device_tokens.of_challenge(body.challenge.as_deref())
                        }
                        _ => None,
                    };
                    self.device_tokens
                        .keep(response.user_id.0, email_hash, device_token, log);
                }
            }
            AnswerBody::ChallengeResponse(response) => {
                if let (OperationRequest::PostV1Sessions { body }, Some(challenge)) =
                    (request, &response.challenge)
                {
                    self.device_tokens
                        .challenged(challenge.clone(), &body.email.0);
                }
            }
            _ if answered.status == 204 && ENDING.contains(&operation.name) => {
                self.session.end();
                self.keys.clear();
            }
            _ => {}
        }
    }

    /// The body of `request`, of `operation`, as JSON, where the operation takes one: `parts`'
    /// `body`, but for `POST /v1/sessions/refresh`, whose body is the request's with the refresh
    /// token that the session keeps (SHELL-029), and for the sign-ins and the registration, whose
    /// bodies are the request's with `fields` (SHELL-034) and, for the sign-ins, the device
    /// tokens that SHELL-041 names. The body is written into a [`ClearedBuffer`], which leaves no
    /// copy of a secret behind as it grows, and is given to reqwest as a `Vec`.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the body can't be written as JSON.
    pub(super) fn body(
        &self,
        operation: &Operation,
        request: &OperationRequest,
        parts: &Value,
        fields: Option<&DeviceFields>,
    ) -> Result<Option<Vec<u8>>, FailureKind> {
        let mut bytes = ClearedBuffer::default();
        let id = || fields.map(|fields| fields.id.clone());
        let name = || fields.and_then(|fields| fields.name.clone());
        let written = match (request, parts.get("body")) {
            _ if operation.body.is_empty() => return Ok(None),
            (OperationRequest::PostV1SessionsRefresh { body }, _) => {
                let mut body = body.clone();
                body.refresh_token = self.session.refresh_token();
                serde_json::to_writer(&mut bytes, &body)
            }
            (OperationRequest::PostV1Sessions { body }, _) => {
                let mut body = body.clone();
                (body.device_id, body.device_name) = (id(), name());
                body.device_token = self.device_tokens.of_email(&body.email.0);
                serde_json::to_writer(&mut bytes, &body)
            }
            (OperationRequest::PostV1SessionsProvider { body }, _) => {
                let mut body = body.clone();
                (body.device_id, body.device_name) = (id(), name());
                body.device_tokens = self.device_tokens.each();
                serde_json::to_writer(&mut bytes, &body)
            }
            (OperationRequest::PostV1Users { body }, _) => {
                let mut body = body.clone();
                (body.device_id, body.device_name) = (id(), name());
                serde_json::to_writer(&mut bytes, &body)
            }
            (_, Some(body)) => serde_json::to_writer(&mut bytes, body),
            (_, None) => return Ok(None),
        };
        written.map_err(|error| FailureKind::of(&error.classify()))?;
        Ok(Some(bytes.into_vec()))
    }
}
