//! What the app tests share (TEST-07): the built app and where it keeps its log, the processes that
//! run a program, the app as `just dev` runs it, the driver that reads and presses in its window,
//! Sign in, a provider that a person signs in through with their browser, the window's frame and the
//! pages Files, Settings and Audit log of a workspace, Profile, Security, Devices and Your
//! files in that window, the app in each theme that its device store can keep, the display that it opens the window on, and the desktop whose setting of
//! light or dark it reads.

mod app;
#[cfg(any(target_os = "linux", windows))]
mod desktop;
mod dev;
mod display;
mod driver;
mod files;
mod http;
mod installed;
mod press;
#[cfg(any(target_os = "linux", windows))]
mod processes;
mod profile;
#[cfg(target_os = "linux")]
mod provider;
#[cfg(target_os = "linux")]
mod security;
mod sign_in;
#[cfg(any(target_os = "linux", windows))]
mod theme;
mod window_frame;
mod workspace_files;
#[cfg(any(target_os = "linux", windows))]
mod workspaces;
mod your_files;

pub use app::{
    App, Running, api_port, identifier, product_name, repository, updates_port, wait_for,
};
#[cfg(any(target_os = "linux", windows))]
pub use desktop::Desktop;
pub use dev::{Dev, dev_server_port};
#[cfg(target_os = "linux")]
pub use display::Display;
pub use driver::{Driver, Key};
pub use files::upload_dialog_shown;
#[cfg(target_os = "linux")]
pub use files::{downloading, file_chosen, uploading};
pub use installed::{Builds, Installed, Release, end_all};
pub use press::Pressing;
#[cfg(any(target_os = "linux", windows))]
pub use processes::{end_processes_of, processes_of};
#[cfg(target_os = "linux")]
pub use profile::photo_chosen;
pub use profile::{account, new_address_typed, profile_shown};
#[cfg(target_os = "linux")]
pub use provider::{Person, Provider};
#[cfg(target_os = "linux")]
pub use security::{
    devices_shown, identities, second_factors, security_opened, session, three_devices,
};
pub use sign_in::{PASSWORD, SignIn, challenge, held_failure, offering, signed_in, too_many};
#[cfg(any(target_os = "linux", windows))]
pub use theme::in_each_theme;
pub use window_frame::{
    account_opened, framed, framed_offering, member, members_shown, page, three_members, workspace,
};
pub use workspace_files::{CONTENT, UPLOAD, file, files_shown, four_files};
#[cfg(any(target_os = "linux", windows))]
pub use workspaces::{
    LOG, acme_read, audit_log_opened, audit_log_shown, creating, five_entries, settings_opened,
    settings_shown,
};
pub use your_files::{three_own_files, your_files_shown};
