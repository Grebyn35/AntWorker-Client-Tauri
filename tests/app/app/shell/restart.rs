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
    let [ran] = processes_of(app.program())[..] else {
        panic!("one process runs the app");
    };

    driver.send_command_to_the_end("plugin:shell|restart");

    assert_eq!(app.wait_for_lines("app.started", 2).len(), 2);
    let runs = wait_for("the app that ran has ended", || {
        let runs = processes_of(app.program());
        (!runs.contains(&ran)).then_some(runs)
    });
    assert_eq!(runs.len(), 1, "the app that opened again runs: {runs:?}");
}
