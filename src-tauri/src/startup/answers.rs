//! The area's answers to the general refusals of the session's tokens (STARTUP-005 to
//! STARTUP-007): the refresh of the tokens, one refresh at a time, which the refresh before the
//! access token expires sends too (STARTUP-011), and the session's end.

use std::future::Future;
use std::pin::Pin;

use tauri::{AppHandle, Emitter, Manager, Runtime};
use tokio::sync::Mutex;

use crate::contract::requests::OperationRequest;
use crate::contract::schemas::RefreshRequest;
use crate::shell::{self, Answer, Answers, Asked, Ending, SendFailure, Stamp};

/// The message that tells the window that the session ended (STARTUP-007).
const SESSION_ENDED: &str = "session_ended";

/// The codes with which the API refuses a refresh that ends the session (STARTUP-006).
const ENDS_THE_SESSION: [&str; 2] = ["auth.session_expired", "auth.invalid_refresh_token"];

/// The lock that makes a refresh one at a time, which the area's plugin gives the app (STARTUP-005,
/// STARTUP-011). A refresh holds it from before it reads which tokens the sender keeps until it
/// has ended, so that a refresh that waited for another reads the tokens that the other gave.
#[derive(Default)]
pub struct Refreshing(Mutex<()>);

/// The area's answers, for the app `app`.
pub struct StartupAnswers<R: Runtime> {
    app: AppHandle<R>,
}

impl<R: Runtime> StartupAnswers<R> {
    /// The answers for the app `app`.
    pub const fn new(app: AppHandle<R>) -> Self {
        Self { app }
    }
}

impl<R: Runtime> Answers for StartupAnswers<R> {
    fn answer(
        &self,
        asked: Asked,
        carried: Stamp,
    ) -> Pin<Box<dyn Future<Output = Answer> + Send + '_>> {
        match asked {
            Asked::AccessTokenExpired => Box::pin(refresh(&self.app, carried)),
            Asked::Unauthenticated => {
                let answer = end(&self.app, carried, asked.code());
                Box::pin(async move { answer })
            }
        }
    }
}

/// The refresh of the tokens of `carried`, in the app `app`: once no other refresh is under way, a
/// refresh where the sender still keeps those tokens, and otherwise none (STARTUP-005,
/// STARTUP-011), and what its end says (STARTUP-006, STARTUP-012).
pub async fn refresh<R: Runtime>(app: &AppHandle<R>, carried: Stamp) -> Answer {
    let refreshing = app.state::<Refreshing>();
    let _one_at_a_time = refreshing.0.lock().await;
    match shell::session(app).await {
        None => return Answer::Ended,
        Some(kept) if kept != carried => return Answer::Renewed,
        Some(_) => {}
    }
    let refresh = OperationRequest::PostV1SessionsRefresh {
        body: RefreshRequest {
            refresh_token: None,
        },
    };
    match shell::send(app, &refresh).await {
        Ok(_) => Answer::Renewed,
        Err(SendFailure::Refusal(refusal)) if ENDS_THE_SESSION.contains(&refusal.code()) => {
            end(app, carried, refusal.code())
        }
        Err(failure) => Answer::Failed(failure),
    }
}

/// Ends the session of the app `app` where the sender keeps the tokens of `carried`, for a refusal
/// of `code` (STARTUP-007): the sender keeps none from then on, the window gets the message
/// [`SESSION_ENDED`], and the log the line `session.ended`. Where the sender keeps other tokens,
/// the session goes on with them.
fn end<R: Runtime>(app: &AppHandle<R>, carried: Stamp, code: &str) -> Answer {
    match shell::end_session(app, carried) {
        Ending::Ended => {
            shell::log_info(app, "session.ended", &[("code", code)]);
            if let Err(error) = app.emit(SESSION_ENDED, ()) {
                let kind = shell::FailureKind::of(&error);
                shell::log_error(app, "session.ended_not_told", &[("kind", kind.name())]);
            }
            Answer::Ended
        }
        Ending::NoneKept => Answer::Ended,
        Ending::OtherKept => Answer::Renewed,
    }
}
