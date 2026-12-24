//! The system's setting of light or dark, which an app reads of the desktop that it opens on: on
//! Linux of the portal of a desktop, on a session bus of the test's own, and on Windows of the
//! registry, which holds the setting of the person at the machine.

#[cfg(windows)]
use std::process::Command;

#[cfg(windows)]
use test_support::output_of;

use super::App;

/// A desktop whose setting is light or dark.
pub struct Desktop {
    dark: bool,
    #[cfg(target_os = "linux")]
    portal: portal::Portal,
}

impl Desktop {
    /// The desktops that a test can have an app open on: on Linux one whose setting is light and
    /// one whose is dark, and on Windows the machine's own.
    ///
    /// # Panics
    ///
    /// Panics where a desktop's portal doesn't start, or the machine's setting can't be read.
    #[cfg(target_os = "linux")]
    #[must_use]
    pub fn each() -> Vec<Self> {
        [false, true]
            .map(|dark| Self {
                dark,
                portal: portal::Portal::start(dark),
            })
            .into()
    }

    /// The desktops that a test can have an app open on: the machine's own.
    ///
    /// # Panics
    ///
    /// Panics where the system's program that reads the registry doesn't run, and as [`output_of`]
    /// does.
    #[cfg(windows)]
    #[must_use]
    pub fn each() -> Vec<Self> {
        let mut query = Command::new("reg");
        query.args([
            "query",
            r"HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize",
            "/v",
            "AppsUseLightTheme",
        ]);
        let read = output_of(query).expect("the system's program reads the registry");
        // As in `AppsUseLightTheme    REG_DWORD    0x0`, which a system that is light has as `0x1`,
        // or not at all.
        let dark = String::from_utf8_lossy(&read.stdout)
            .split_whitespace()
            .next_back()
            == Some("0x0");
        vec![Self { dark }]
    }

    /// Whether the desktop's setting is dark.
    #[must_use]
    pub const fn is_dark(&self) -> bool {
        self.dark
    }

    /// Changes the desktop's setting, from light to dark or from dark to light, as the person at it
    /// would: the portal tells the apps that listen of the new setting, and gives it to each later
    /// read.
    #[cfg(target_os = "linux")]
    pub fn change(&mut self) {
        self.dark = !self.dark;
        self.portal.change(self.dark);
    }

    /// `app`, which opens on this desktop.
    #[must_use]
    pub fn opens(&self, app: App) -> App {
        #[cfg(target_os = "linux")]
        let app = app.with_env("DBUS_SESSION_BUS_ADDRESS", self.portal.address());
        app
    }
}

#[cfg(target_os = "linux")]
mod portal {
    //! A session bus that holds a desktop's portal and no other service.

    use std::process::{Child, Command};
    use std::sync::Arc;
    use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
    use std::thread::{self, JoinHandle};
    use std::time::Duration;

    use dbus::arg::Variant;
    use dbus::blocking::Connection;
    use dbus::channel::{Channel, MatchingReceiver, Sender};
    use dbus::message::{MatchRule, Message};

    use super::super::wait_for;

    /// The name that a desktop's portal has on the session bus.
    const NAME: &str = "org.freedesktop.portal.Desktop";

    /// The interface of a portal that gives a desktop's settings, and tells of their changes.
    const INTERFACE: &str = "org.freedesktop.portal.Settings";

    /// The bus's settings, but for the socket that it listens on, which takes the place of
    /// `SOCKET`. They name no directory of services, so that no program of the machine starts on
    /// the bus, such as its store of secrets (TEST-05).
    const SETTINGS: &str = r#"<!DOCTYPE busconfig PUBLIC "-//freedesktop//DTD D-Bus Bus Configuration 1.0//EN" "http://www.freedesktop.org/standards/dbus/1.0/busconfig.dtd">
<busconfig>
  <type>session</type>
  <listen>unix:path=SOCKET</listen>
  <policy context="default">
    <allow send_destination="*" eavesdrop="true"/>
    <allow eavesdrop="true"/>
    <allow own="*"/>
  </policy>
</busconfig>
"#;

    /// The bus with its portal, until it is dropped.
    pub struct Portal {
        bus: Child,
        address: String,
        /// The setting that the portal gives, as [`setting_of`] writes it.
        setting: Arc<AtomicU32>,
        ended: Arc<AtomicBool>,
        answers: Option<JoinHandle<()>>,
        _own: tempfile::TempDir,
    }

    impl Portal {
        /// A portal that gives the setting dark where `dark` holds, and light otherwise, until
        /// [`Portal::change`] changes it.
        ///
        /// # Panics
        ///
        /// Panics where the bus doesn't start, or doesn't take the portal.
        pub fn start(dark: bool) -> Self {
            let own = tempfile::tempdir().expect("the system gives a temporary directory");
            let socket = own.path().join("bus");
            let settings = own.path().join("bus.conf");
            let written = SETTINGS.replace("SOCKET", &socket.display().to_string());
            std::fs::write(&settings, written).expect("the bus's settings are written");
            let bus = Command::new("dbus-daemon")
                .arg("--nofork")
                .arg(format!("--config-file={}", settings.display()))
                .spawn()
                .expect("dbus-daemon starts: tools/linux/packages.txt names its package");
            wait_for("the session bus is there", || socket.exists().then_some(()));
            let address = format!("unix:path={}", socket.display());
            let ended = Arc::new(AtomicBool::new(false));
            let setting = Arc::new(AtomicU32::new(setting_of(dark)));
            let portal = answering(&address, Arc::clone(&setting));
            let answers = thread::spawn({
                let setting = Arc::clone(&setting);
                let ended = Arc::clone(&ended);
                let mut told = setting_of(dark);
                move || {
                    while !ended.load(Ordering::Relaxed) {
                        portal
                            .process(Duration::from_millis(50))
                            .expect("the bus stays until the portal has ended");
                        let now = setting.load(Ordering::Relaxed);
                        if now != told {
                            portal.send(changed_to(now)).expect("the bus takes it");
                            told = now;
                        }
                    }
                }
            });
            Self {
                bus,
                address,
                setting,
                ended,
                answers: Some(answers),
                _own: own,
            }
        }

        /// The address of the bus.
        pub fn address(&self) -> &str {
            &self.address
        }

        /// Makes the setting dark where `dark` holds, and light otherwise, for each read from here
        /// on, and has the portal tell of it.
        pub fn change(&self, dark: bool) {
            self.setting.store(setting_of(dark), Ordering::Relaxed);
        }
    }

    /// The portal's number for dark, where `dark` holds, and otherwise for light.
    const fn setting_of(dark: bool) -> u32 {
        if dark { 1 } else { 2 }
    }

    /// The portal's signal that the setting of light or dark is `setting` from now on.
    fn changed_to(setting: u32) -> Message {
        Message::new_signal(
            "/org/freedesktop/portal/desktop",
            INTERFACE,
            "SettingChanged",
        )
        .expect("the names are of D-Bus's form")
        .append3(
            "org.freedesktop.appearance",
            "color-scheme",
            Variant(setting),
        )
    }

    /// The connection of the portal to the bus at `address`, which answers each read of a setting
    /// with the one of light or dark, `setting`.
    fn answering(address: &str, setting: Arc<AtomicU32>) -> Connection {
        let mut channel = Channel::open_private(address).expect("the bus takes a connection");
        channel.register().expect("the bus names the connection");
        let portal = Connection::from(channel);
        portal
            .request_name(NAME, false, false, true)
            .expect("the bus gives the portal its name");
        let mut reads = MatchRule::new_method_call();
        reads.interface = Some(INTERFACE.into());
        reads.member = Some("Read".into());
        portal.start_receive(
            reads,
            Box::new(move |read, portal| {
                let setting = setting.load(Ordering::Relaxed);
                let answer = read.method_return().append1(Variant(Variant(setting)));
                // A reader that has gone takes no answer.
                let _taken = portal.send(answer);
                true
            }),
        );
        portal
    }

    impl Drop for Portal {
        fn drop(&mut self) {
            self.ended.store(true, Ordering::Relaxed);
            let answered = self.answers.take().map(JoinHandle::join);
            // A bus that has ended already needs no end.
            drop(self.bus.kill());
            drop(self.bus.wait());
            if !thread::panicking() {
                assert!(
                    answered.is_some_and(|answered| answered.is_ok()),
                    "the portal answered until its end"
                );
            }
        }
    }
}
