//! What the shell tests and the app tests share (TEST-07): the stand-in API, which checks what
//! passes through it against the copy of the contract (TEST-04), the stand-in for the place that
//! serves updates, the key that signs what it serves (TEST-03), the session of an account, the
//! reading of the log file, the end of a program of the system's, and the tests' one wait (TEST-05).
//! The tests of the checks use the key and the end of a program too.

mod api;
mod key;
mod listens;
mod log;
mod program;
mod session;
mod updates;
mod wait;

pub use api::{Events, OPEN, Received, Reply, SPAN_ID, StandInApi, TRACE_ID, problem_body};
pub use key::SigningKey;
pub use log::{log_lines, wait_for_lines};
pub use program::{INSTALLER_BOUND, PROGRAM_BOUND, output_of, status_within};
pub use session::{USER, session, session_with};
pub use updates::{Offer, UpdatePlace};
pub use wait::{try_for, wait_for};
