//! What the built app does by itself at its start, read from its log file: where the file is,
//! that the window's code started, and that a build that no installer installed asks for no
//! update.

#[cfg(target_os = "linux")]
use app_support::identifier;
use app_support::{App, updates_port};
use test_support::UpdatePlace;

#[test]
fn shell_006_the_log_file_is_in_the_systems_place_for_an_apps_logs() {
    let app = App::built();

    let running = app.start();
    let started = app.wait_for_lines("app.started", 1);

    assert_eq!(started[0]["half"], "shell");
    drop(running);
}

#[cfg(target_os = "linux")]
#[test]
fn shell_006_on_linux_the_log_file_is_in_the_directory_that_xdg_data_home_names() {
    let app = App::built();
    let named = app.home().join("named");
    let app = app.with_env("XDG_DATA_HOME", &named.display().to_string());

    let running = app.start();
    let file = named.join(identifier()).join("logs").join("app.log");
    app_support::wait_for("the log file is in the named directory", || {
        file.is_file().then_some(())
    });

    assert!(
        !app.log_file().exists(),
        "no log file is in the home directory"
    );
    drop(running);
}

#[test]
fn shell_018_the_windows_start_is_a_line_of_the_log_as_the_windows() {
    let app = App::built();

    let running = app.start();
    let started = app.wait_for_lines("window.started", 1);

    assert_eq!(started[0]["half"], "window");
    assert_eq!(started[0]["level"], "info");
    drop(running);
}

#[test]
fn shell_011_a_build_that_no_installer_installed_asks_for_no_update() {
    let updates = UpdatePlace::start_on(updates_port());
    let app = App::built();

    let running = app.start();
    let off = app.wait_for_lines("update.off", 1);

    assert_eq!(off.len(), 1);
    assert_eq!(updates.asked_at_all(), 0);
    drop(running);
}
