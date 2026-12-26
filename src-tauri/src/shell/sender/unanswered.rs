//! How a try of a request got no answer (SHELL-024), which is the kind of its failure that the log
//! names.

use crate::shell::failure::FailureKind;

/// How a try got no answer.
pub enum NoAnswer {
    /// No connection to the API's address could be made, so none of the request reached the API.
    Unconnected,
    /// The try couldn't be made, by the kind of the failure, so that none of it reached the API.
    Unsent(FailureKind),
    /// Another failure, of the kind, after the request may have reached the API.
    Lost(FailureKind),
}

impl From<FailureKind> for NoAnswer {
    /// The try that couldn't be made, by `kind`, as where a part of the request can't be written.
    fn from(kind: FailureKind) -> Self {
        Self::Unsent(kind)
    }
}

/// How a try got no answer, which is the kind of its failure that the log names.
#[derive(Debug)]
pub enum Unanswered {
    /// The API's address can hold no path, as one of `data:` can't.
    Address,
    /// reqwest made no request of the try, as of an address of another scheme than `http` or
    /// `https`.
    Builder,
    /// No connection to the API.
    Connect,
    /// The request, or the reading of its answer, failed on its way.
    Request,
    /// The answer's body ended before its end.
    Body,
    /// The answer didn't end within [`super::ANSWER_WAIT`], or nothing of a file went, or came, for as
    /// long as [`super::patience::FILE_WAIT`] says.
    Waited,
    /// Another failure of reqwest's.
    Other,
}

/// How `error`, a failure of a try, got no answer: [`NoAnswer::Unconnected`] where no connection
/// could be made, [`NoAnswer::Unsent`] where reqwest made no request, and otherwise of the kind
/// that [`Unanswered`] names.
pub fn unanswered(error: &reqwest::Error) -> NoAnswer {
    let kind = if error.is_connect() {
        return NoAnswer::Unconnected;
    } else if error.is_builder() {
        return NoAnswer::Unsent(FailureKind::of(&Unanswered::Builder));
    } else if error.is_body() || error.is_decode() {
        Unanswered::Body
    } else if error.is_request() {
        Unanswered::Request
    } else {
        Unanswered::Other
    };
    NoAnswer::Lost(FailureKind::of(&kind))
}
