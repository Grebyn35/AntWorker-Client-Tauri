//! The area's answer to whether the person consents to the sending of their telemetry
//! (STARTUP-010), which the shell asks for (SHELL-049).

use std::future::Future;
use std::pin::Pin;

use tauri::{AppHandle, Runtime};

use crate::contract::requests::{AnswerBody, OperationRequest};
use crate::shell::{self, Consent, Consents};

/// The area's answer, for the app `app`.
pub struct StartupConsents<R: Runtime> {
    app: AppHandle<R>,
}

impl<R: Runtime> StartupConsents<R> {
    /// The answer for the app `app`.
    pub const fn new(app: AppHandle<R>) -> Self {
        Self { app }
    }

    /// Whether the person consents, as `GET /v1/users/me/telemetry-consent` answers it through
    /// the sender: [`Consent::Unread`] where the read ends with a failure.
    async fn read(&self) -> Consent {
        let read = OperationRequest::GetV1UsersMeTelemetryConsent {};
        match shell::send(&self.app, &read)
            .await
            .map(shell::OperationAnswer::into_body)
        {
            Ok(AnswerBody::TelemetryConsent(consent)) if consent.consented => Consent::Given,
            Ok(AnswerBody::TelemetryConsent(_)) => Consent::Withheld,
            Ok(_) | Err(_) => Consent::Unread,
        }
    }
}

impl<R: Runtime> Consents for StartupConsents<R> {
    fn consent(&self) -> Pin<Box<dyn Future<Output = Consent> + Send + '_>> {
        Box::pin(self.read())
    }
}
