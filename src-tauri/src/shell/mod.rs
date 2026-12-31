//! The `shell` area's part of the shell: the window with its limits, its theme and its zoom, the
//! log, the updates, the device's region and name, the system's clipboard, the pages elsewhere,
//! which are the deployment's terms of service that the system's opener opens, the page of a provider
//! that the person signs in through, with the loopback address that takes its answer, the files that go
//! between the device and the API, which the person chooses in the system's picker or saves where they choose in its panel, the pictures that
//! the screens show, which the window asks for by their paths, the opening of the app again, the
//! system's store of secrets, the device store, which keeps the installation's ID, what the person
//! chose on this device and the zoom of the window, the sender of the requests to the API, with
//! the time that the session's access token has left, the trait of the answers to the general
//! refusals that the sender asks for or tells of (ADR-0034), the telemetry, with the trait of the
//! answer to whether the person consents to its sending, and the device's clock and waits, through
//! which the other areas read the time and wait (CODE-20).
//!
//! This is the area's index file (ARCH-10).

mod answers;
mod clipboard;
mod computer;
mod device;
mod device_store;
mod downloads;
mod failure;
mod lock;
mod log;
#[cfg(target_os = "linux")]
mod machine_info;
mod pages;
mod pictures;
mod provider;
mod region;
mod restart;
mod saves;
mod secrets;
mod sender;
mod system_clipboard;
mod telemetry;
mod theme;
mod transfers;
mod update;
mod uploads;
mod window;
mod window_line;
mod zoom;

use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;
use std::time::{Duration, SystemTime};

use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Builder, Manager, RunEvent, Runtime, WindowEvent};
use tokio::sync::watch;

use crate::contract::requests::OperationRequest;

pub use answers::{Answer, Answers, Asked, Stamp, Told};
pub use computer::Computer;
pub use device::{Choice, Device, Kinds, Over, SystemDevice};
pub use failure::FailureKind;
pub use log::LOG_FILE;
pub use pages::openable;
pub use sender::{ANSWER_BOUND, Ending, Next, OperationAnswer, SendFailure, Stream, TimeLeft};
pub use system_clipboard::Cleared;
pub use telemetry::{Consent, Consents};
pub use update::UPDATE_CHECK_EVERY;

use device_store::DeviceStore;
use log::Log;
use saves::{Leaving, Saves};
use sender::{Sender, Settings, ThisApp};
use telemetry::{Resource, Telemetry};

/// Adds the area to the app that `builder` builds: its commands, its log, and the updater that
/// it asks, on `device`. The area's own plugin comes first, so that its log is open, and takes
/// a panic, while the updater's is set up.
pub fn join<R: Runtime>(builder: Builder<R>, device: Arc<dyn Device>) -> Builder<R> {
    builder
        .plugin(plugin(device))
        .plugin(tauri_plugin_updater::Builder::new().build())
}

/// Starts the area, once the app is ready to open a window: it reads the device store, opens the
/// window in the theme that the store keeps, decides whether the app asks for updates and begins to
/// where it does, and starts the loop that sends the telemetry.
///
/// # Errors
///
/// Fails where the system opens no window.
pub fn start<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let version = app.package_info().version.to_string();
    app.state::<Arc<Log>>()
        .info("app.started", &[("version", &version)]);
    let store = Arc::clone(app.state::<Arc<DeviceStore>>().inner());
    tauri::async_runtime::block_on(store.read(app.state::<Arc<Log>>().inner()));
    window::open(app, store.theme())?;
    update::watch(app);
    tauri::async_runtime::spawn(telemetry::run(app.clone()));
    Ok(())
}

/// Gives the app's sender `answers`, which it asks for from then on (ADR-0034). The shell's
/// composition file calls it as the app starts, before the window opens.
pub fn answer_with<R: Runtime>(app: &AppHandle<R>, answers: Arc<dyn Answers>) {
    app.state::<Sender>().answer_with(answers);
}

/// Gives the app's telemetry `consents`, which it asks whether the person consents from then on
/// (SHELL-049). The shell's composition file calls it as the app starts, before the window opens.
pub fn consent_with<R: Runtime>(app: &AppHandle<R>, consents: Arc<dyn Consents>) {
    app.state::<Arc<Telemetry>>().consent_with(consents);
}

/// Sends `request` through the app's sender (ARCH-03), and gives its answer, or its failure.
///
/// # Errors
///
/// Fails as [`SendFailure`] says.
pub async fn send<R: Runtime>(
    app: &AppHandle<R>,
    request: &OperationRequest,
) -> Result<OperationAnswer, SendFailure> {
    sender::send_of(app, request).await
}

/// The stamp of the session's tokens that the app's sender keeps, where it keeps any, once it has
/// read the store of secrets (SHELL-030).
pub async fn session<R: Runtime>(app: &AppHandle<R>) -> Option<Stamp> {
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    app.state::<Sender>().session(&device, &log).await
}

/// Opens the stream through the app's sender, with `last_id` as its `Last-Event-ID` where it is
/// given (STARTUP-013), and gives the stream, whose frames its reader reads (STARTUP-014), or the
/// failure that [`SendFailure`] says, with the stamp of the tokens whose access token the open's
/// last try carried, where it carried one (STARTUP-016).
pub async fn open_stream<R: Runtime>(
    app: &AppHandle<R>,
    last_id: Option<&str>,
) -> (Result<Stream, SendFailure>, Option<Stamp>) {
    let device = Arc::clone(app.state::<Arc<dyn Device>>().inner());
    let log = Arc::clone(app.state::<Arc<Log>>().inner());
    app.state::<Sender>()
        .open_stream(last_id, &device, &log)
        .await
}

/// What tells of the stamp of the session's tokens that the app's sender keeps, where it keeps
/// any, at each change of them, from its value now on: the newest stamp alone
/// ([`Stamp::kept_none_since`]).
pub fn tokens<R: Runtime>(app: &AppHandle<R>) -> watch::Receiver<Option<Stamp>> {
    app.state::<Sender>().tokens()
}

/// Tells the app's telemetry that the person of the session's tokens that the sender keeps
/// consents to its sending, where `consents` is true, and that they don't otherwise, as a frame
/// of the stream told `startup` (SHELL-054). Where the sender keeps no tokens, it tells nothing.
pub fn consented<R: Runtime>(app: &AppHandle<R>, consents: bool) {
    if let Some(stamp) = app.state::<Sender>().stamp() {
        app.state::<Arc<Telemetry>>().told(stamp, consents);
    }
}

/// Tells the app's telemetry that what it holds of the person's consent may be old, as a frame of
/// the stream that says that its replay was cut short told `startup`, so that it asks again
/// (SHELL-054).
pub fn consent_may_be_old<R: Runtime>(app: &AppHandle<R>) {
    app.state::<Arc<Telemetry>>().forget_consent();
}

/// Gives the log the line `event`, at `warn`, with `values` (CODE-15).
pub fn log_warn<R: Runtime>(app: &AppHandle<R>, event: &str, values: &[(&str, &str)]) {
    app.state::<Arc<Log>>().warn(event, values);
}

/// What tells of the time that the access token of the session's tokens that the app's sender
/// keeps has left, where an answer gave it, from its value now on (SHELL-053).
pub fn time_left<R: Runtime>(app: &AppHandle<R>) -> watch::Receiver<Option<TimeLeft>> {
    app.state::<Sender>().time_left()
}

/// The device's clock now (CODE-20).
pub fn now<R: Runtime>(app: &AppHandle<R>) -> SystemTime {
    app.state::<Arc<dyn Device>>().now()
}

/// Completes once `time` has passed, as the app's device counts it (CODE-20).
pub fn wait<R: Runtime>(
    app: &AppHandle<R>,
    time: Duration,
) -> Pin<Box<dyn Future<Output = ()> + Send>> {
    app.state::<Arc<dyn Device>>().wait(time)
}

/// Ends the session where the app's sender keeps the tokens of `stamp`, and says what it did
/// (STARTUP-007).
pub fn end_session<R: Runtime>(app: &AppHandle<R>, stamp: Stamp) -> Ending {
    app.state::<Sender>().end_session(stamp)
}

/// Gives the log the line `event`, at `info`, with `values` (CODE-15).
pub fn log_info<R: Runtime>(app: &AppHandle<R>, event: &str, values: &[(&str, &str)]) {
    app.state::<Arc<Log>>().info(event, values);
}

/// Gives the log the line `event`, at `error`, with `values` (CODE-15).
pub fn log_error<R: Runtime>(app: &AppHandle<R>, event: &str, values: &[(&str, &str)]) {
    app.state::<Arc<Log>>().error(event, values);
}

/// Clears up before the process ends: empties the clipboard of a secret that the app copied
/// (SHELL-071), and has each line of the log in its file. It may block its thread.
fn leave<R: Runtime>(app: &AppHandle<R>) {
    let log = app.state::<Arc<Log>>();
    clipboard::clear(app.state::<Arc<dyn Device>>().inner().as_ref(), log.inner());
    log.flush();
}

/// Clears up as [`leave`] does before what may end the process, once each download whose file came whole is
/// saved (SHELL-125). One whose file comes whole from there on waits until what this gives is dropped,
/// which the caller does once that has ended and the process still runs. It may block its thread.
fn leave_once_saved<R: Runtime>(app: &AppHandle<R>) -> Leaving {
    let leaving = app.state::<Saves>().wait_and_hold();
    leave(app);
    leaving
}

/// The area's plugin, whose settings, `plugins.shell` of the build's settings, are [`Settings`].
fn plugin<R: Runtime>(device: Arc<dyn Device>) -> TauriPlugin<R, Settings> {
    tauri::plugin::Builder::<R, Settings>::new("shell")
        .invoke_handler(tauri::generate_handler![
            clipboard::copy,
            clipboard::copy_public_link,
            clipboard::copy_secret,
            device_store::choose,
            device_store::chosen,
            downloads::choose_place,
            downloads::download,
            downloads::show_in_folder,
            transfers::stop_transfer,
            uploads::choose_file,
            uploads::upload,
            window_line::log,
            pages::open_terms,
            pictures::picture,
            provider::continue_with,
            provider::give_up_provider,
            provider::open_provider_again,
            region::region,
            restart::restart,
            sender::send,
            update::restart_to_update,
            update::update_status,
            update::version,
            zoom::zoom,
        ])
        .setup(move |app, api| {
            let identifier = &app.config().identifier;
            let version = app.package_info().version.to_string();
            let telemetry = Arc::new(Telemetry::new(Resource {
                name: identifier.clone(),
                version: version.clone(),
            }));
            let log = Arc::new(Log::open(app, Arc::clone(&device), Arc::clone(&telemetry))?);
            log::record_panics(Arc::clone(&log));
            let data_dir = device.data_dir().or_else(|| app.path().app_data_dir().ok());
            let device_store = Arc::new(DeviceStore::new(data_dir));
            let sender = Sender::new(
                api.config().api.clone(),
                ThisApp {
                    identifier: identifier.clone(),
                    name: &app.package_info().name,
                    version: &version,
                },
                Arc::clone(&device_store),
                Arc::clone(&device),
                Arc::clone(&log),
                Arc::clone(&telemetry),
            )
            .map_err(|kind| format!("the sender can't be made: {}", kind.name()))?;
            app.manage(sender);
            app.manage(device_store);
            app.manage(log);
            app.manage(telemetry);
            app.manage(update::Updates::default());
            app.manage(clipboard::Secrets::default());
            app.manage(transfers::Transfers::default());
            app.manage(uploads::Uploads::default());
            app.manage(downloads::Downloads::default());
            app.manage(Saves::default());
            app.manage(provider::Attempts::default());
            app.manage(device);
            Ok(())
        })
        .on_event(|app, event| {
            // tao 0.38.0's loop, which Tauri runs on, ends the process by `process::exit` once this
            // event is handled, by its source.
            if matches!(event, RunEvent::Exit) {
                // Before `leave`, which writes out the log, with the line of a copy that stays.
                app.state::<Saves>().end(&app.state::<Arc<Log>>());
                leave(app);
            }
            if let RunEvent::WindowEvent {
                event: WindowEvent::ThemeChanged(theme),
                ..
            } = event
            {
                theme::follow(app, *theme);
            }
        })
        .build()
}
