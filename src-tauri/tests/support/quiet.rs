//! The quiet starts: what a test sets for an app that no installer installed, and such an app once
//! it has written the two lines of its start.

use super::app::{Start, Started, start, start_alone};

/// The start with the fewest lines: an app that no installer installed asks for no update, so
/// its log holds the line of its start and the line that says so.
pub fn quiet() -> Start {
    Start {
        installed: false,
        ..Start::default()
    }
}

/// Waits until `started`, a quiet app, has written the two lines of its start.
pub fn wait_for_start(started: &Started) {
    started.wait_for_line("update.off");
}

/// An app that has started, quietly: [`started_with`] of [`quiet`].
pub fn started() -> Started {
    started_with(quiet())
}

/// An app that has started from `start_with`, a start of an app that no installer installed, as
/// [`quiet`] is, once it has written the two lines of its start.
pub fn started_with(start_with: Start) -> Started {
    let started = start(start_with);
    wait_for_start(&started);
    started
}

/// An app that has started as [`started_with`] starts one, for a test that panics on purpose
/// ([`start_alone`]).
pub fn started_alone_with(start_with: Start) -> Started {
    let started = start_alone(start_with);
    wait_for_start(&started);
    started
}

/// An app that has started, quietly, whose API's address nothing answers at.
pub fn started_with_no_api() -> Started {
    started_with(Start {
        api_reachable: false,
        ..quiet()
    })
}
