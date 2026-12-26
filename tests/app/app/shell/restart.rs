//! The opening of the built app again, which its page asks the shell for through a driver, on Linux
//! and on Windows.

use app_support::{App, Driver, end_processes_of, processes_of, wait_for};

/// Ends each process that runs an app when this is dropped, among them the one that the app's
/// restart started, which the driver's end may leave.
struct EndsWithTheTest<'a>(&'a App);

impl Drop for EndsWithTheTest<'_> {
    fn drop(&mut self) {
        end_processes_of(self.0.program());
    }
}

#[test]
fn shell_106_a_restart_opens_the_built_app_again_and_ends_the_one_that_ran() {
    let app = App::built();
    let _ends = EndsWithTheTest(&app);
    let driver = Driver::start(&app);
    assert_eq!(app.wait_for_lines("app.started", 1).len(), 1);
    let ran = the_one_that_runs(&app, "one process runs the app", None);

    driver.send_command_to_the_end("plugin:shell|restart");

    assert_eq!(app.wait_for_lines("app.started", 2).len(), 2);
    the_one_that_runs(
        &app,
        "the app that ran has ended, and one that opened again runs",
        Some(ran),
    );
}

/// Waits until one process runs `app`, which isn't `ran`, and gives its number. `what` says what is waited
/// for. A process that the app starts, as WebKitGTK starts its own, runs the app's program for a moment, until
/// it takes its own.
fn the_one_that_runs(app: &App, what: &str, ran: Option<u32>) -> u32 {
    wait_for(what, || match processes_of(app.program())[..] {
        [runs] if Some(runs) != ran => Some(runs),
        _ => None,
    })
}
