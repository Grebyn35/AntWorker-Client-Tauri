//! The session that the window asks for at its start (STARTUP-008).

use serde::Serialize;
use tauri::{AppHandle, Manager, Runtime};

use super::owing::Owing;
use crate::contract::requests::{AnswerBody, OperationRequest};
use crate::contract::schemas::Session;
use crate::shell::{self, SendFailure};

/// The session, as the window gets it: none, one that ended as it was read, or the session that
/// the API answered, which holds no token (SEC-02).
#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum SessionRead {
    /// The sender keeps no session's tokens.
    None,
    /// The session ended as it was read, as where the API refused its tokens (STARTUP-007).
    Ended,
    /// The session that the API answered.
    SignedIn {
        /// The session, boxed, since it is far larger than the other kinds.
        session: Box<Session>,
    },
}

/// How the read of the session failed (ARCH-15).
#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum SessionFailure {
    /// The read of `GET /v1/users/me/sessions/current` ended with a failure of another kind than
    /// `answered`, which the sender's lines of the log name.
    Unread,
}

/// The session: none where the sender keeps no session's tokens once it has read the store of
/// secrets, and otherwise the one that `GET /v1/users/me/sessions/current` answers, through the
/// sender (STARTUP-008), which tells the stream whether its account owes a step (STARTUP-016).
///
/// # Errors
///
/// Fails with [`SessionFailure::Unread`] where the read ends with a failure of another kind than
/// `answered`.
#[tauri::command]
pub async fn session<R: Runtime>(app: AppHandle<R>) -> Result<SessionRead, SessionFailure> {
    if shell::session(&app).await.is_none() {
        return Ok(SessionRead::None);
    }
    let read = OperationRequest::GetV1UsersMeSessionsCurrent {};
    match shell::send(&app, &read)
        .await
        .map(shell::OperationAnswer::into_body)
    {
        Ok(AnswerBody::Session(session)) => {
            let owes = session.email_verification_required || session.second_factor_setup_required;
            app.state::<Owing>().set(owes);
            Ok(SessionRead::SignedIn {
                session: Box::new(session),
            })
        }
        Err(SendFailure::Answered { .. }) => Ok(SessionRead::Ended),
        Ok(_) | Err(_) => Err(SessionFailure::Unread),
    }
}
