//! The area's answers to the general refusals of the session's tokens (STARTUP-005 to
//! STARTUP-007): the refresh of the tokens, one refresh at a time, and the session's end.

use std::future::Future;
use std::pin::Pin;

use tauri::{AppHandle, Emitter, Runtime};
use tokio::sync::Mutex;

use crate::contract::requests::OperationRequest;
use crate::contract::schemas::RefreshRequest;
use crate::shell::{self, Answer, Answers, Asked, Ending, SendFailure, Stamp};

/// The message that tells the window that the session ended (STARTUP-007).
const SESSION_ENDED: &str = "session_ended";

/// The codes with which the API refuses a refresh that ends the session (STARTUP-006).
const ENDS_THE_SESSION: [&str; 2] = ["auth.session_expired", "auth.invalid_refresh_token"];

/// The area's answers, for the app `app`.
pub struct StartupAnswers<R: Runtime> {
    app: AppHandle<R>,
    /// Held by an answer to an expired token from before it reads which tokens the sender keeps
    /// until its refresh has ended, so that a refresh is one at a time (STARTUP-005).
    refreshing: Mutex<()>,
}

impl<R: Runtime> StartupAnswers<R> {
    /// The answers for the app `app`.
    pub fn new(app: AppHandle<R>) -> Self {
        Self {
            app,
            refreshing: Mutex::new(()),
        }
    }

    /// The answer to `request.access_token_expired`, of a try that carried the access token of
    /// the tokens of `carried`: once no other refresh is under way, a refresh where the sender
    /// still keeps those tokens, and otherwise none (STARTUP-005), and what its end says
    /// (STARTUP-006).
    async fn expired(&self, carried: Stamp) -> Answer {
        let _one_at_a_time = self.refreshing.lock().await;
        match shell::session(&self.app).await {
            None => return Answer::Ended,
            Some(kept) if kept != carried => return Answer::Renewed,
            Some(_) => {}
        }
        let refresh = OperationRequest::PostV1SessionsRefresh {
            body: RefreshRequest {
                refresh_token: None,
            },
        };
        match shell::send(&self.app, &refresh).await {
            Ok(_) => Answer::Renewed,
            Err(SendFailure::Refusal(refusal)) if ENDS_THE_SESSION.contains(&refusal.code()) => {
                self.end(carried, refusal.code())
            }
            Err(failure) => Answer::Failed(failure),
        }
    }

    /// Ends the session where the sender keeps the tokens of `carried`, for a refusal of `code`
    /// (STARTUP-007): the sender keeps none from then on, the window gets the message
    /// [`SESSION_ENDED`], and the log the line `session.ended`. Where the sender keeps other
    /// tokens, the session goes on with them.
    fn end(&self, carried: Stamp, code: &str) -> Answer {
        match shell::end_session(&self.app, carried) {
            Ending::Ended => {
                shell::log_info(&self.app, "session.ended", &[("code", code)]);
                if let Err(error) = self.app.emit(SESSION_ENDED, ()) {
                    let kind = shell::FailureKind::of(&error);
                    shell::log_error(
                        &self.app,
                        "session.ended_not_told",
                        &[("kind", kind.name())],
                    );
                }
                Answer::Ended
            }
            Ending::NoneKept => Answer::Ended,
            Ending::OtherKept => Answer::Renewed,
        }
    }
}

impl<R: Runtime> Answers for StartupAnswers<R> {
    fn answer(
        &self,
        asked: Asked,
        carried: Stamp,
    ) -> Pin<Box<dyn Future<Output = Answer> + Send + '_>> {
        match asked {
            Asked::AccessTokenExpired => Box::pin(self.expired(carried)),
            Asked::Unauthenticated => {
                let answer = self.end(carried, asked.code());
                Box::pin(async move { answer })
            }
        }
    }
}
