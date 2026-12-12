//! What keeps a test's app apart from the tests that panic on purpose, and each test to one app at
//! a time.
//!
//! A panic of the process is a line of the log of each app that the process started, so a test
//! that panics on purpose runs its app alone: it waits until no other test's app runs, and no
//! other test's app starts while it waits or runs. A test holds one app at a time, and the support
//! refuses a second start on a thread that holds one, as TEST-05 says.

use std::sync::{Mutex, MutexGuard, PoisonError};
use std::thread::{self, ThreadId};

use super::wait_for;

/// The apps that run, by the thread of the test that holds each.
struct Apps {
    /// The thread of each test whose app runs beside the others'.
    beside: Vec<ThreadId>,
    /// The thread of the test whose app runs alone, where one does.
    alone: Option<ThreadId>,
    /// How many tests wait to run their app alone.
    waiting: usize,
}

static APPS: Mutex<Apps> = Mutex::new(Apps {
    beside: Vec::new(),
    alone: None,
    waiting: 0,
});

/// The apps that run, also after a test panicked while it held the lock: each change under the
/// lock is one push, one removal or one assignment, so what the lock holds is whole.
#[expect(
    clippy::disallowed_methods,
    reason = "a lock whose value each change under it leaves whole, as its doc comment says"
)]
fn apps() -> MutexGuard<'static, Apps> {
    APPS.lock().unwrap_or_else(PoisonError::into_inner)
}

/// A test's share of the apps that run: its app runs beside the others', or alone, until the share
/// is dropped.
pub struct Apart {
    thread: ThreadId,
}

impl Apart {
    /// Waits until no test's app runs alone, and no test waits to run one alone, and gives the
    /// share of an app that runs beside the others'.
    ///
    /// # Panics
    ///
    /// Panics where the test's thread holds an app already, and where the wait doesn't end within
    /// the bound.
    pub fn beside() -> Self {
        let thread = holding_none();
        wait_for("no test's app runs alone, or waits to", || {
            let mut apps = apps();
            (apps.alone.is_none() && apps.waiting == 0).then(|| apps.beside.push(thread))
        });
        Self { thread }
    }

    /// Waits until no other test's app runs, and gives the share of an app that runs alone.
    ///
    /// # Panics
    ///
    /// Panics where the test's thread holds an app already, and where the wait doesn't end within
    /// the bound.
    pub fn alone() -> Self {
        let thread = holding_none();
        let waiting = Waiting::new();
        wait_for("no other test's app runs", || {
            let mut apps = apps();
            (apps.beside.is_empty() && apps.alone.is_none()).then(|| apps.alone = Some(thread))
        });
        drop(waiting);
        Self { thread }
    }
}

impl Drop for Apart {
    fn drop(&mut self) {
        let mut apps = apps();
        if apps.alone == Some(self.thread) {
            apps.alone = None;
        } else {
            apps.beside.retain(|thread| *thread != self.thread);
        }
    }
}

/// A test that waits to run its app alone, until it is dropped, also where the wait panics.
struct Waiting;

impl Waiting {
    fn new() -> Self {
        apps().waiting += 1;
        Self
    }
}

impl Drop for Waiting {
    fn drop(&mut self) {
        apps().waiting -= 1;
    }
}

/// The test's thread.
///
/// # Panics
///
/// Panics where the thread holds an app already.
fn holding_none() -> ThreadId {
    let thread = thread::current().id();
    let holds = {
        let apps = apps();
        apps.alone == Some(thread) || apps.beside.contains(&thread)
    };
    assert!(
        !holds,
        "a test holds one app at a time: it drops its app before it starts another"
    );
    thread
}

#[test]
fn test_05_a_start_on_a_thread_that_holds_an_app_is_refused_and_taken_once_it_is_dropped() {
    let first = super::start_alone(super::quiet());

    let second = std::panic::catch_unwind(|| super::start(super::quiet()));

    drop(first);
    let refusal = second.err().expect("the second start is refused");
    let message = refusal
        .downcast_ref::<&str>()
        .copied()
        .or_else(|| refusal.downcast_ref::<String>().map(String::as_str));
    assert_eq!(
        message,
        Some("a test holds one app at a time: it drops its app before it starts another")
    );
    drop(super::start(super::quiet()));
}
