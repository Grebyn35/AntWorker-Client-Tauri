//! The refresh of the session's tokens before their access token expires (STARTUP-011,
//! STARTUP-012).

use std::time::Duration;

use tauri::{AppHandle, Runtime};

use super::answers;
use crate::shell::{self, TimeLeft};

/// The longest wait of the loop, so that it reads the device's clock again within this time of
/// each wait's end (STARTUP-011), and its wait once each refresh that it asked for has ended
/// (STARTUP-012).
pub const LONGEST_WAIT: Duration = Duration::from_secs(20);

/// Refreshes the session's tokens of the app `app`, through [`answers::refresh`], once three
/// quarters of the time that their access token had left (SHELL-053) has passed, for as long as
/// the app runs. The time that has passed is the longer of the loop's waits since it read the time
/// left and of how far the device's clock moved since the answer that gave it. It waits
/// [`LONGEST_WAIT`] at most at a time, and [`LONGEST_WAIT`] once each refresh has ended, and it
/// waits for a time left where the sender keeps none. Each wait is through the app's device
/// (CODE-20).
pub async fn run<R: Runtime>(app: AppHandle<R>) {
    let mut changes = shell::time_left(&app);
    // The time left that the loop counts, with the length of its waits since it came.
    let mut counted: Option<(TimeLeft, Duration)> = None;
    loop {
        let current = *changes.borrow_and_update();
        let Some(time_left) = current else {
            counted = None;
            if changes.changed().await.is_err() {
                return;
            }
            continue;
        };
        let waited = match counted {
            Some((was, waited)) if was == time_left => waited,
            _ => Duration::ZERO,
        };
        let moved = shell::now(&app)
            .duration_since(time_left.at)
            .unwrap_or(Duration::ZERO);
        let passed = waited.max(moved);
        let due = time_left.left - time_left.left / 4;
        let wait = if passed >= due {
            // Whatever the refresh's end, the sender's lines of the log say it (SHELL-026), and a
            // refresh that failed is sent again once the wait has passed (STARTUP-012).
            answers::refresh(&app, time_left.stamp).await;
            LONGEST_WAIT
        } else {
            (due - passed).min(LONGEST_WAIT)
        };
        shell::wait(&app, wait).await;
        counted = Some((time_left, waited + wait));
    }
}
