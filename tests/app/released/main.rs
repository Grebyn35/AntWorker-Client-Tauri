//! The check of a release's installer (OPS-03), which the release job runs on each system
//! before it publishes: it installs the installer as a person does, and starts the app.

use app_support::{Installed, Release};

#[test]
fn ops_03_the_releases_installer_installs_an_app_that_starts_as_the_releases_version() {
    let release = Release::read();
    let installed = Installed::install_release(&release);

    let running = installed.app.start();
    let shell = installed.app.wait_for_lines("app.started", 1);
    let window = installed.app.wait_for_lines("window.started", 1);

    assert_eq!(shell[0]["version"], release.version.as_str());
    assert_eq!(window[0]["half"], "window");
    drop(running);
}
