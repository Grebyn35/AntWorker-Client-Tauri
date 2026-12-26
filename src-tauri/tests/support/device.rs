//! The stand-in for the device (TEST-03): a directory of its own for the log, a clock that shows
//! the time that the test moves it to and whose waits the test ends, a standard output whose
//! writes fail, panic or wait where the test makes them, a generator of random numbers that gives
//! the number that the test gives, and the system's bytes but where the test makes it fail, an
//! installer that installs nothing and records what it was given, a setting of how dates and
//! numbers are written that the test gives, a store of secrets in memory, whose calls the test can
//! make fail, a directory of the device store of the test's own, a device's name that the test
//! gives, a clipboard that records what the shell copied, and what it emptied the clipboard of,
//! whose copies, mark of its changes and emptyings the test can make fail, an opener of addresses
//! that records each address that the shell gave it, which the test can make fail, a file picker and
//! a save panel in which the person chooses what the test says, a directory of the files that the app
//! may lose and a folder for downloads of the test's own, the save of a download at its place, which
//! the test can hold and make fail, and what records each file that the shell had it show in its
//! folder, which the test can make fail. The test can hold an install, and the opening of the app again, too.

mod clipboard;
mod files;
mod hold;
mod left;
mod pages;
mod prints;
mod secrets;
mod waits;

use std::cell::Cell;
use std::collections::BTreeMap;
use std::fs::File;
use std::future::Future;
use std::path::{Path, PathBuf};
use std::pin::Pin;
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, SystemTime};

use client::{Choice, Cleared, Device, FailureKind, Kinds, Over};
use serde_json::Value;
use tauri::{Env, Url};
use tauri_plugin_updater::Update;
use tokio::sync::oneshot;
use zeroize::Zeroizing;

pub use clipboard::{
    SECRET, assert_cleared_line, assert_uncleared_line, copy_a_secret, with_a_secret,
};
use files::Files;
pub use files::Panel;
use left::Left;
pub use left::command_while_the_log_waits;
use prints::HeldPrint;
pub use secrets::SecretCall;

/// How long after the start of 1970 the device's clock stands until a test moves it: at
/// 03:04:05.678 on 2 January 2026, in Coordinated Universal Time (UTC).
const CLOCK: Duration = Duration::from_millis(1_767_323_045_678);

/// A length of `seconds`.
pub const fn seconds(seconds: u64) -> Duration {
    Duration::from_secs(seconds)
}

/// The time that the device's clock shows once a test has moved it `milliseconds` past where it
/// stands, as OTLP/JSON writes a time: its nanoseconds since 1970, in a string.
pub fn nanos_at(milliseconds: u64) -> String {
    (CLOCK + Duration::from_millis(milliseconds))
        .as_nanos()
        .to_string()
}

/// How many devices the tests have made, which gives each device its id ([`TestDevice::id`]).
static MADE: AtomicU64 = AtomicU64::new(0);

thread_local! {
    /// The id of the device whose wait ended last on this thread, and 0 where none has ended or a
    /// read of that device's clock on this thread has come since
    /// ([`TestDevice::clock_reads_after_waits`]).
    static WAIT_ENDED: Cell<u64> = const { Cell::new(0) };
}

/// The name of the device store's file, in the directory of the device store.
const DEVICE_STORE: &str = "device.json";

/// The name that the system gives the computer, until a test sets another.
pub const DEVICE_NAME: &str = "Ada's laptop";

/// The message of the panic of a write to the standard output that
/// [`TestDevice::panic_next_print`] makes panic, a text of the code's own (SHELL-008).
pub const PRINT_PANIC: &str = "the stand-in device panicked in a print";

/// The file of the stand-in device, which the place of the panic of such a write names.
pub const DEVICE_FILE: &str = file!();

/// The failure that a test makes of a print, of the generator of random numbers, of the read of
/// whether an installer put the app on the device, of an install, of the read of the setting of
/// how dates and numbers are written, of a call of the store of secrets, of the read of the
/// device's name, of a copy to the clipboard, of the read of the mark of the clipboard's changes
/// after a copy of a secret, of an emptying of the clipboard, of the opener's taking of an address, of
/// the save of a download at its place, or of the showing of a file in its folder.
#[derive(Debug)]
struct TestFailure;

/// The device that a test gives the app: what the test sets of it, before the app starts and
/// while it runs, and what the shell did with it.
pub struct TestDevice {
    log_dir: PathBuf,
    data_dir: PathBuf,
    /// Whether an installer put the app on the device, or `None` where the device can't tell.
    installed: Option<bool>,
    state: Mutex<State>,
    /// How many milliseconds the test moved the clock past [`CLOCK`], apart from the state, so
    /// that the shell's hook of a panic reads the time without the state's lock.
    moved: AtomicU64,
    /// What tells the device apart from every other that the tests make, from 1 on, which each
    /// wait of the device's that ends writes on its thread ([`WAIT_ENDED`]).
    id: u64,
    /// How many reads of the clock [`TestDevice::clock_reads_after_waits`] counts, apart from the
    /// state, so that a read of the clock takes no lock of the state's, as of [`Self::moved`].
    clock_reads: AtomicUsize,
}

#[derive(Default)]
struct State {
    printed: Vec<String>,
    /// Each wait that the shell began and that no test has passed, in the order in which it began:
    /// its length, and what ends it, which is closed where the shell has dropped the wait.
    waits: Vec<(Duration, oneshot::Sender<()>)>,
    /// The length of each wait that the shell began, in the order in which it began.
    begun: Vec<Duration>,
    /// The number that the generator of random numbers gives, or `None` where it gives none.
    random: Option<u32>,
    /// Whether the generator of random numbers gives no bytes.
    random_bytes_fail: bool,
    /// The version and the package of each update that the shell gave to install.
    installs: Vec<(String, Vec<u8>)>,
    install_fails: bool,
    /// The hold of each install and of each opening of the app again.
    endings: hold::Hold,
    /// How many of the next writes to the standard output fail.
    prints_to_fail: usize,
    /// Whether the next write to the standard output panics.
    print_panics: bool,
    /// The write to the standard output that a test holds, or `None` where it holds none.
    held_print: Option<HeldPrint>,
    /// What the device held as the shell opened the app again, each time that this didn't panic.
    restarts: Vec<Left>,
    /// Whether the next opening of the app again panics.
    restart_panics: bool,
    /// The setting of how dates and numbers are written, as the system would name it.
    region_setting: Option<String>,
    /// Whether the read of that setting fails.
    region_setting_fails: bool,
    /// What the store of secrets holds, by the app's identifier and the secret's name.
    secrets: BTreeMap<(String, String), String>,
    /// The calls of the store of secrets that fail.
    secrets_fail: Vec<SecretCall>,
    /// The name that the system gives the computer, or `None` where it gives none.
    device_name: Option<String>,
    /// Whether the read of the device's name fails.
    device_name_fails: bool,
    /// Each text that the shell put on the clipboard, in the order in which it put them.
    copied: Vec<String>,
    /// Whether a copy to the clipboard fails.
    copies_fail: bool,
    /// Whether the mark of the clipboard's changes can't be read after a copy of a secret.
    marks_fail: bool,
    /// The secret of the shell's last copy of one, until a clearing reads it, and none after a
    /// copy of one that the clipboard took and whose mark couldn't be read.
    secret: Option<String>,
    /// Whether something else was copied since the shell's last copy of a secret.
    copied_since: bool,
    /// Each secret that a clearing emptied the clipboard of, in the order of the clearings.
    cleared: Vec<String>,
    /// Each secret that a copy of it whose mark couldn't be read emptied the clipboard of.
    emptied: Vec<String>,
    /// How many clearings of the clipboard the shell asked for.
    clearings: usize,
    /// What the device held as the shell began each install.
    left_at_installs: Vec<Left>,
    /// Whether an emptying of the clipboard fails: a clearing's, and a copy's whose mark couldn't
    /// be read.
    clears_fail: bool,
    /// Each address that the shell gave the system's opener, in the order in which it gave them.
    opened: Vec<String>,
    /// Whether the system's opener takes no address.
    opens_fail: bool,
    /// What the tests say and read of the dialogs of the system's, and of its folders.
    files: Files,
}

impl TestDevice {
    /// A device whose log is in `log_dir`, and on which an installer put the app where `installed`
    /// is `Some(true)`, and didn't where it is `Some(false)`. Where it is `None`, the device can't
    /// tell, and [`Device::installed`] fails.
    pub fn new(log_dir: PathBuf, installed: Option<bool>) -> Arc<Self> {
        let data_dir = log_dir
            .parent()
            .map_or_else(|| log_dir.join("data"), |app| app.join("data"));
        Arc::new(Self {
            log_dir,
            data_dir,
            installed,
            moved: AtomicU64::new(0),
            id: MADE.fetch_add(1, Ordering::SeqCst) + 1,
            clock_reads: AtomicUsize::new(0),
            state: Mutex::new(State {
                device_name: Some(DEVICE_NAME.to_owned()),
                random: Some(0),
                ..State::default()
            }),
        })
    }

    /// The directory of the device store.
    pub fn data_dir(&self) -> PathBuf {
        self.data_dir.clone()
    }

    /// The device store's file: `device.json`, in [`Self::data_dir`] (SHELL-033).
    pub fn device_store(&self) -> PathBuf {
        self.data_dir.join(DEVICE_STORE)
    }

    /// Puts `bytes` in the place of the device store's file, as an earlier start of the app
    /// would.
    #[expect(
        clippy::disallowed_methods,
        reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
    )]
    pub fn keep_device_store(&self, bytes: &[u8]) {
        std::fs::create_dir_all(&self.data_dir).expect("the directory is made");
        std::fs::write(self.device_store(), bytes).expect("the store is written");
    }

    /// What the device store's file holds, as JSON.
    #[expect(
        clippy::disallowed_methods,
        reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
    )]
    pub fn device_stored(&self) -> Value {
        let bytes = std::fs::read(self.device_store()).expect("the store is written");
        serde_json::from_slice(&bytes).expect("the store is JSON")
    }

    /// Makes the name that the system gives the computer `name`, or none, which it is
    /// [`DEVICE_NAME`] until a test sets it.
    pub fn set_device_name(&self, name: Option<&str>) {
        self.state().device_name = name.map(str::to_owned);
    }

    /// Makes each read of the device's name fail from here on.
    pub fn fail_device_name(&self) {
        self.state().device_name_fails = true;
    }

    /// What the device holds, whole also after a thread panicked while it held the lock. Each
    /// change under the lock is one step of one field. A push, an insert and a count's step can
    /// panic, and change nothing where they do; an assignment, a `take`, a `retain` and a removal
    /// at a place that the hold found can't. So a panic stops a hold at a push, an insert or a
    /// count, with the steps before it done, which leaves the state of a hold that ends there: of
    /// `copy_secret`, one whose emptying failed, and of `clear_secret`, one that found something
    /// copied since. Two holds leave more: a panic of the second push of `wait` leaves in `waits` a
    /// wait whose end the panic dropped, which [`Self::live_waits`] takes out, and one of the
    /// second push of `install` leaves in `left_at_installs` what an install left that
    /// `installs` lacks, which the tests read apart from it.
    #[expect(
        clippy::disallowed_methods,
        reason = "a lock whose value each change under it leaves whole, as its doc comment says"
    )]
    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Makes the number that the generator of random numbers gives `number`, or none, where it
    /// fails. It is 0 until a test sets it.
    pub fn set_random(&self, number: Option<u32>) {
        self.state().random = number;
    }

    /// Makes the generator of random numbers give no bytes from here on, where `fails`, and the
    /// system's otherwise, as it does until a test sets it.
    pub fn fail_random_bytes(&self, fails: bool) {
        self.state().random_bytes_fail = fails;
    }

    /// Makes the setting of how dates and numbers are written `setting`, or none, which it is
    /// until a test sets it.
    pub fn set_region_setting(&self, setting: Option<&str>) {
        self.state().region_setting = setting.map(str::to_owned);
    }

    /// Makes each read of the setting of how dates and numbers are written fail from here on.
    pub fn fail_region_setting(&self) {
        self.state().region_setting_fails = true;
    }
}

impl Device for TestDevice {
    fn log_dir(&self) -> Option<PathBuf> {
        Some(self.log_dir.clone())
    }

    fn print(&self, line: &str) -> Result<(), FailureKind> {
        self.wait_while_print_is_held();
        let mut state = self.state();
        if state.print_panics {
            state.print_panics = false;
            // The lock is left before the panic, which then poisons none.
            drop(state);
            std::panic::panic_any(PRINT_PANIC);
        }
        if state.prints_to_fail > 0 {
            state.prints_to_fail -= 1;
            return Err(FailureKind::of(&TestFailure));
        }
        state.printed.push(line.to_owned());
        Ok(())
    }

    fn now(&self) -> SystemTime {
        if WAIT_ENDED.get() == self.id {
            WAIT_ENDED.set(0);
            self.clock_reads.fetch_add(1, Ordering::SeqCst);
        }
        SystemTime::UNIX_EPOCH + CLOCK + Duration::from_millis(self.moved.load(Ordering::SeqCst))
    }

    fn wait(&self, time: Duration) -> Pin<Box<dyn Future<Output = ()> + Send>> {
        let (ends, ended) = oneshot::channel();
        let mut state = self.state();
        state.waits.push((time, ends));
        state.begun.push(time);
        drop(state);
        let id = self.id;
        Box::pin(async move {
            // A test that ends drops what ends the wait, and the wait then never ends.
            if ended.await.is_err() {
                std::future::pending::<()>().await;
            }
            WAIT_ENDED.set(id);
        })
    }

    fn random(&self) -> Result<u32, FailureKind> {
        self.state()
            .random
            .ok_or_else(|| FailureKind::of(&TestFailure))
    }

    fn random_bytes(&self, bytes: &mut [u8]) -> Result<(), FailureKind> {
        if self.state().random_bytes_fail {
            return Err(FailureKind::of(&TestFailure));
        }
        getrandom::fill(bytes).map_err(FailureKind::of_randomness)
    }

    fn installed(&self) -> Result<bool, FailureKind> {
        self.installed.ok_or_else(|| FailureKind::of(&TestFailure))
    }

    fn install(&self, update: &Update, package: &[u8]) -> Result<(), FailureKind> {
        let left = self.left();
        let mut state = self.state();
        state.left_at_installs.push(left);
        state
            .installs
            .push((update.version.clone(), package.to_vec()));
        drop(state);
        self.waits_in(|state| &mut state.endings);
        if self.state().install_fails {
            Err(FailureKind::of(&TestFailure))
        } else {
            Ok(())
        }
    }

    fn restart(&self, _env: &Env) {
        self.waits_in(|state| &mut state.endings);
        // The panic comes with no lock of the state held: the shell's hook of a panic waits for its
        // line, whose write to the standard output takes the lock.
        let panics = std::mem::take(&mut self.state().restart_panics);
        assert!(!panics, "the stand-in device panicked in a restart");
        let left = self.left();
        self.state().restarts.push(left);
    }

    fn region_setting(&self) -> Result<Option<String>, FailureKind> {
        let state = self.state();
        if state.region_setting_fails {
            return Err(FailureKind::of(&TestFailure));
        }
        Ok(state.region_setting.clone())
    }
    fn secret(&self, app: &str, name: &str) -> Result<Option<Zeroizing<String>>, FailureKind> {
        self.secrets_fail(SecretCall::Read)?;
        Ok(Self::secret(self, app, name).map(Zeroizing::new))
    }

    fn set_secret(&self, app: &str, name: &str, secret: &str) -> Result<(), FailureKind> {
        self.secrets_fail(SecretCall::Write)?;
        self.keep_secret(app, name, secret);
        Ok(())
    }

    fn remove_secret(&self, app: &str, name: &str) -> Result<(), FailureKind> {
        self.secrets_fail(SecretCall::Remove)?;
        self.state()
            .secrets
            .remove(&(app.to_owned(), name.to_owned()));
        Ok(())
    }

    fn data_dir(&self) -> Option<PathBuf> {
        Some(self.data_dir.clone())
    }

    fn device_name(&self) -> Result<Option<String>, FailureKind> {
        let state = self.state();
        if state.device_name_fails {
            return Err(FailureKind::of(&TestFailure));
        }
        Ok(state.device_name.clone())
    }

    fn copy(&self, text: &str) -> Result<(), FailureKind> {
        let mut state = self.state();
        if state.copies_fail {
            return Err(FailureKind::of(&TestFailure));
        }
        state.copied.push(text.to_owned());
        state.copied_since = true;
        Ok(())
    }

    fn copy_secret(&self, text: &str) -> Result<(), FailureKind> {
        let mut state = self.state();
        if state.copies_fail {
            return Err(FailureKind::of(&TestFailure));
        }
        state.copied.push(text.to_owned());
        state.secret = None;
        if state.marks_fail {
            if !state.clears_fail {
                state.emptied.push(text.to_owned());
            }
            return Err(FailureKind::of(&TestFailure));
        }
        state.secret = Some(text.to_owned());
        state.copied_since = false;
        Ok(())
    }

    fn clear_secret(&self) -> Result<Cleared, FailureKind> {
        let mut state = self.state();
        state.clearings += 1;
        let Some(secret) = state.secret.take() else {
            return Ok(Cleared::NoSecret);
        };
        if state.clears_fail {
            return Err(FailureKind::of(&TestFailure));
        }
        if state.copied_since {
            return Ok(Cleared::CopiedSince);
        }
        state.cleared.push(secret);
        Ok(Cleared::Emptied)
    }

    fn open_page(&self, address: &Url) -> Result<(), FailureKind> {
        let mut state = self.state();
        if state.opens_fail {
            return Err(FailureKind::of(&TestFailure));
        }
        state.opened.push(address.to_string());
        Ok(())
    }

    fn choose_file(&self, _over: &dyn Over, kinds: Kinds) -> Choice {
        self.picker_opened(kinds)
    }

    fn cache_dir(&self) -> Option<PathBuf> {
        Some(self.of_the_test("cache"))
    }

    fn downloads_dir(&self) -> Option<PathBuf> {
        Some(self.of_the_test("Downloads"))
    }

    fn choose_place(&self, _over: &dyn Over, name: &str, folder: Option<&Path>) -> Choice {
        self.panel_shown(name, folder)
    }

    fn copy_bytes(&self, from: &mut File, to: &mut File) -> Result<(), FailureKind> {
        self.bytes_copied(from, to)
    }

    fn show_in_folder(&self, path: &Path) -> Result<(), FailureKind> {
        self.folder_opened(path)
    }
}
