//! The system's setting of light or dark, which an app reads of the desktop that it opens on: on
//! Linux of the portal of a desktop, on a session bus of the test's own, and on Windows of the
//! registry, which holds the setting of the person at the machine.

#[cfg(windows)]
use std::process::Command;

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
    /// Panics where the system's program that reads the registry doesn't run.
    #[cfg(windows)]
    #[must_use]
    pub fn each() -> Vec<Self> {
        let read = Command::new("reg")
            .args([
                "query",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize",
                "/v",
                "AppsUseLightTheme",
            ])
            .output()
            .expect("the system's program reads the registry");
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
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::thread::{self, JoinHandle};
    use std::time::Duration;

    use dbus::arg::Variant;
    use dbus::blocking::Connection;
    use dbus::channel::{Channel, MatchingReceiver, Sender};
    use dbus::message::MatchRule;

    use super::super::wait_for;

    /// The name that a desktop's portal has on the session bus.
    const NAME: &str = "org.freedesktop.portal.Desktop";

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
        ended: Arc<AtomicBool>,
        answers: Option<JoinHandle<()>>,
        _own: tempfile::TempDir,
    }

    impl Portal {
        /// A portal that gives the setting dark where `dark` holds, and light otherwise.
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
            let portal = answering(&address, dark);
            let answers = thread::spawn({
                let ended = Arc::clone(&ended);
                move || {
                    while !ended.load(Ordering::Relaxed) {
                        portal
                            .process(Duration::from_millis(50))
                            .expect("the bus stays until the portal has ended");
                    }
                }
            });
            Self {
                bus,
                address,
                ended,
                answers: Some(answers),
                _own: own,
            }
        }

        /// The address of the bus.
        pub fn address(&self) -> &str {
            &self.address
        }
    }

    /// The connection of the portal to the bus at `address`, which answers each read of a setting
    /// with the one of light or dark: 1 for dark, where `dark` holds, and otherwise 2 for light.
    fn answering(address: &str, dark: bool) -> Connection {
        let mut channel = Channel::open_private(address).expect("the bus takes a connection");
        channel.register().expect("the bus names the connection");
        let portal = Connection::from(channel);
        portal
            .request_name(NAME, false, false, true)
            .expect("the bus gives the portal its name");
        let mut reads = MatchRule::new_method_call();
        reads.interface = Some("org.freedesktop.portal.Settings".into());
        reads.member = Some("Read".into());
        let setting: u32 = if dark { 1 } else { 2 };
        portal.start_receive(
            reads,
            Box::new(move |read, portal| {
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
