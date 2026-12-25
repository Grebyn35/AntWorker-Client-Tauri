//! The tries of a request that fails on its way (SHELL-036, SHELL-037), and the keys of the
//! requests of the operations that take `Idempotency-Key` (SHELL-038).

use std::sync::Mutex;
use std::time::Duration;

use serde_json::Value;

use super::answer::Unread;
use super::{OperationAnswer, SendFailure};
use crate::contract::operations::{Method, Operation};
use crate::shell::device::{Device, random_uuid};
use crate::shell::failure::FailureKind;
use crate::shell::lock::Held;

/// How many times at most the sender sends a request: its first try, and the tries after it.
pub const TRIES: u32 = 3;

/// The longest wait, in seconds, that an answer's `Retry-After` may ask for, for a further try.
pub const LONGEST_RETRY_AFTER: u64 = 5;

/// The shortest wait before the second try, from which the wait before each try after it is
/// twice as long. Each wait is from that time to twice that time.
const FIRST_WAIT: Duration = Duration::from_millis(500);

/// The refusals with which the API turns a request away, so that a further try of any operation
/// is safe.
const TURNED_AWAY: [&str; 3] = [
    "request.rate_limited",
    "request.overloaded",
    "request.unavailable",
];

/// The refusals after which the API may have done what was asked, so that a further try is safe
/// only where a second request does what the first did ([`is_repeatable`]).
const UNSETTLED: [&str; 2] = ["request.timed_out", "request.idempotency_key_in_flight"];

/// How long the sender waits before a further try of a request of `operation`, whose `tried`
/// try ended as `ended`, where the try failed on its way (SHELL-036), and `None` where the
/// request ends as the try ended. `unconnected` says that the try ended because no connection to
/// the API's address could be made. The wait is that of the answer's `Retry-After` where it has
/// one, and otherwise one that a number of `device`'s picks ([`wait`]), and there is none where
/// the `Retry-After` asks for more than [`LONGEST_RETRY_AFTER`] (SHELL-037).
pub fn again<T>(
    operation: &Operation,
    ended: &Result<T, Unread>,
    unconnected: bool,
    tried: u32,
    device: &dyn Device,
) -> Option<Duration> {
    if tried >= TRIES || !fails_on_its_way(operation, ended, unconnected) {
        return None;
    }
    match ended {
        Err(Unread::Refused(refusal)) => match refusal.retry_after() {
            Some(seconds) if seconds <= LONGEST_RETRY_AFTER => Some(Duration::from_secs(seconds)),
            Some(_) => None,
            None => Some(wait(tried, device)),
        },
        _ => Some(wait(tried, device)),
    }
}

/// Whether a try of a request of `operation`, which ended as `ended`, failed on its way
/// (SHELL-036): where no connection could be made (`unconnected`), where the answer is a refusal
/// of [`TURNED_AWAY`] that the copy documents for `operation` with the refusal's status, and, for
/// an operation that [`is_repeatable`], where no answer came otherwise, and where the answer is a
/// refusal of [`UNSETTLED`] that the copy documents for it with the refusal's status. A try that
/// the shell couldn't make doesn't fail on its way.
fn fails_on_its_way<T>(
    operation: &Operation,
    ended: &Result<T, Unread>,
    unconnected: bool,
) -> bool {
    match ended {
        Ok(_) | Err(Unread::Undocumented(_) | Unread::Unsent(_)) => false,
        Err(Unread::NoAnswer(_)) => unconnected || is_repeatable(operation),
        Err(Unread::Refused(refusal)) => {
            let code = refusal.code();
            let documented = operation
                .refusals
                .iter()
                .any(|(status, documented)| *status == refusal.status() && *documented == code);
            documented
                && (TURNED_AWAY.contains(&code)
                    || (UNSETTLED.contains(&code) && is_repeatable(operation)))
        }
    }
}

/// Whether a second request of `operation` does what the first did: its method is `GET`, `PUT`
/// or `DELETE` (RFC 9110, 9.2.2), or it takes `Idempotency-Key`, whose key the sender sends again
/// with each try.
const fn is_repeatable(operation: &Operation) -> bool {
    matches!(operation.method, Method::Get | Method::Put | Method::Delete)
        || operation.idempotency_key
}

/// The wait before the try after the `tried` try, where no `Retry-After` gives one: from
/// [`FIRST_WAIT`] to twice it before the second try, and from twice to four times it before the
/// third, as far into that span as a number of `device`'s generator of random numbers goes into
/// its own, and the whole of it where the generator gives none.
fn wait(tried: u32, device: &dyn Device) -> Duration {
    let shortest = FIRST_WAIT * 2_u32.pow(tried.saturating_sub(1));
    let number = device.random().unwrap_or(u32::MAX);
    shortest + shortest.mul_f64(f64::from(number) / f64::from(u32::MAX))
}

/// A key that the sender keeps for the next request of its operation, beside the parts of the
/// request that sent it, as the window gave it: the operation, the parameters of its path and its
/// query, its body and its `If-Match`.
struct Kept {
    operation: &'static str,
    parts: Value,
    key: String,
}

/// The key that a request carries, as [`Keys::take`] gave it.
pub struct Taken {
    /// The key, between double quotes, as the copy's `Idempotency-Key` takes it.
    pub key: String,
    /// How many sessions had ended by then.
    ended: usize,
}

/// The keys that the sender keeps (SHELL-038): one for each operation at most, that of its last
/// request that ended with no answer, or with a refusal of [`TURNED_AWAY`] or [`UNSETTLED`], in the
/// session that it was sent in.
#[derive(Default)]
pub struct Keys {
    /// Whole after each change, each under one hold of the lock: the removal of a key by
    /// [`Keys::take`], the clearing of the list and the count of the sessions that ended, or the
    /// removal and the push of [`Keys::keep`], between which the list holds the keys of the other
    /// operations, as they were kept, which is whole too.
    kept: Mutex<InSession>,
}

/// The keys that the sender keeps of the session, and how many sessions have ended before it.
#[derive(Default)]
struct InSession {
    keys: Vec<Kept>,
    ended: usize,
}

impl Keys {
    /// The key of a request of `operation` whose parts are `parts`: the key that the sender keeps
    /// for the operation, which it takes out, where it was kept beside the same parts, and
    /// otherwise a new one, a UUID of version 4 from the system's generator of random numbers
    /// (SEC-13), which `device` gives.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the key is a new one and `device` gives no random
    /// numbers for it.
    pub fn take(
        &self,
        operation: &Operation,
        parts: &Value,
        device: &dyn Device,
    ) -> Result<Taken, FailureKind> {
        let mut kept = self.kept.lock().held();
        let at = kept
            .keys
            .iter()
            .position(|kept| kept.operation == operation.name && kept.parts == *parts);
        let key = match at {
            Some(at) => kept.keys.remove(at).key,
            None => format!("\"{}\"", random_uuid(device)?),
        };
        Ok(Taken {
            key,
            ended: kept.ended,
        })
    }

    /// Keeps the key of `taken`, of the request of `operation` whose parts are `parts`, in place of
    /// the key that the sender kept for the operation, where the request ended for the window as
    /// `ended` with no answer, a try that the shell couldn't make among them, or with a refusal of
    /// [`TURNED_AWAY`] or [`UNSETTLED`], and where no session has ended since the key was taken.
    pub fn keep(
        &self,
        operation: &Operation,
        parts: &Value,
        taken: Taken,
        ended: &Result<OperationAnswer, SendFailure>,
    ) {
        let unanswered = match ended {
            Err(SendFailure::NoAnswer) => true,
            Err(SendFailure::Refusal(refusal)) => {
                TURNED_AWAY.contains(&refusal.code()) || UNSETTLED.contains(&refusal.code())
            }
            Ok(_) | Err(SendFailure::Undocumented | SendFailure::Answered { .. }) => false,
        };
        if unanswered {
            let mut kept = self.kept.lock().held();
            if kept.ended != taken.ended {
                return;
            }
            kept.keys.retain(|kept| kept.operation != operation.name);
            kept.keys.push(Kept {
                operation: operation.name,
                parts: parts.clone(),
                key: taken.key,
            });
        }
    }

    /// Keeps no key of the session that ended, nor of a request that is on its way as it ends.
    pub fn clear(&self) {
        let mut kept = self.kept.lock().held();
        kept.keys.clear();
        kept.ended += 1;
    }
}
