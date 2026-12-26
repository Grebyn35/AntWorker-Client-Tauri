//! How long the sender waits for a request, its tries and the waits between them: a time from its
//! first try's start, or, of an upload, for as long as its file goes (SHELL-024, SHELL-114).

use std::future::Future;
use std::pin::{Pin, pin};
use std::time::Duration;

use super::upload::UploadFile;
use super::{ANSWER_WAIT, Body, within};
use crate::shell::device::Device;

/// How long nothing of a file may go in a try of an upload, and no answer come, before the request
/// ends with no answer, and with no further try: the sender looks each time that it has passed
/// whether any of the file went since (SHELL-114). Of a download, how long nothing of its file may come
/// before its connection is one that broke (SHELL-128).
pub(super) const FILE_WAIT: Duration = Duration::from_secs(60);

/// How long the sender waits for a request.
pub(super) enum Patience<'a> {
    /// Until a wait that began with the request's first try ends.
    Until(Pin<Box<dyn Future<Output = ()> + Send>>),
    /// For as long as bytes of the file go, as [`FILE_WAIT`] says.
    WhileItMoves(&'a UploadFile, &'a dyn Device),
}

impl<'a> Patience<'a> {
    /// How long the sender waits for a request whose body is `body`, whose first try begins now.
    pub(super) fn of(body: &Body<'a>, device: &'a dyn Device) -> Self {
        match body {
            Body::File(file) => Self::WhileItMoves(file, device),
            _ => Self::Until(device.wait(ANSWER_WAIT)),
        }
    }

    /// Completes as `future` does, or with `None` once the sender's patience has ended.
    pub(super) async fn lets<F: Future>(&mut self, future: F) -> Option<F::Output> {
        match self {
            Self::Until(deadline) => within(future, deadline.as_mut()).await,
            Self::WhileItMoves(file, device) => {
                let mut future = pin!(future);
                loop {
                    let moved = file.moved();
                    let ended = within(future.as_mut(), device.wait(FILE_WAIT).as_mut()).await;
                    if ended.is_some() || file.moved() == moved {
                        return ended;
                    }
                }
            }
        }
    }
}
