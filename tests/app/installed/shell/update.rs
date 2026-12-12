//! An installed app updates itself, on the system that the test runs on.

use app_support::{Builds, Installed, Pressing, end_all, updates_port};
use test_support::{Offer, UpdatePlace};

/// The version that the `n`th start of the app wrote into its log, counted from 1.
fn version_of_start(installed: &Installed, n: usize) -> String {
    let starts = installed.app.wait_for_lines("app.started", n);
    starts[n - 1]["version"]
        .as_str()
        .expect("a start names its version")
        .to_owned()
}

#[test]
fn shell_017_an_installed_app_updates_itself_once_the_person_restarts_and_not_before() {
    let builds = Builds::read();
    let updates = UpdatePlace::start_on(updates_port());
    updates.offer(Offer::Release {
        version: builds.newer_version.clone(),
        package: std::fs::read(&builds.newer_package).expect("the newer package is read"),
        signature: builds.newer_signature.clone(),
    });
    let installed = Installed::install(&builds);

    // The app is closed once the update is ready, with no press.
    let running = installed.app.start();
    assert_eq!(version_of_start(&installed, 1), builds.older_version);
    let ready = installed.app.wait_for_lines("update.ready", 1);
    assert_eq!(ready[0]["version"], builds.newer_version.as_str());
    drop(running);
    end_all(installed.app.program());

    // The next start is the version that was installed, and it offers the update again.
    let pressing = Pressing::start(&installed.app);
    assert_eq!(version_of_start(&installed, 2), builds.older_version);
    pressing.press_button_until("Restart to update", &installed.app, "update.installing");

    // The app that opens again is the newer version.
    assert_eq!(version_of_start(&installed, 3), builds.newer_version);
    drop(pressing);
}
