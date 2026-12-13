//! The stand-in for the device (TEST-03): a directory of its own for the log, a clock that shows
//! the time that the test moves it to and whose waits the test ends, a generator of random numbers
//! that gives the number that the test gives, an installer that installs nothing and records what
//! it was given, a setting of how dates and numbers are written that the test gives, a store of
//! secrets in memory, whose calls the test can make fail, a directory of the device store of the
//! test's own, and a device's name that the test gives.

mod secrets;

use std::cell::Cell;
use std::collections::BTreeMap;
use std::future::Future;
use std::path::PathBuf;
use std::pin::Pin;
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, SystemTime};

use client::{Device, FailureKind};
use serde_json::Value;
use tauri::Env;
use tauri_plugin_updater::Update;
use tokio::sync::oneshot;
use zeroize::Zeroizing;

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

/// The failure that a test makes of an install, of a print, of the read of whether an installer
/// put the app on the device, of the read of the setting of how dates and numbers are written,
/// of a call of the store of secrets, of the read of the device's name, or of the generator of
/// random numbers.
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
    /// Each wait that the shell began, in the order in which it began: its length, and what ends
    /// it, which is closed where the shell has dropped the wait.
    waits: Vec<(Duration, oneshot::Sender<()>)>,
    /// The length of each wait that the shell began, in the order in which it began.
    begun: Vec<Duration>,
    /// The number that the generator of random numbers gives, or `None` where it gives none.
    random: Option<u32>,
    /// The version and the package of each update that the shell gave to install.
    installs: Vec<(String, Vec<u8>)>,
    install_fails: bool,
    /// How many of the next writes to the standard output fail.
    prints_to_fail: usize,
    restarts: usize,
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

    /// What the device holds, whole also after a thread panicked while it held the lock: a hold
    /// that changes it makes one push, insert, removal or assignment, which changes nothing where
    /// it panics; the two pushes of `wait`, where a panic of the second drops the wait that `waits`
    /// holds; or the `retain` that takes dropped waits out, alone or before a removal.
    #[expect(
        clippy::disallowed_methods,
        reason = "a lock whose value each change under it leaves whole, as its doc comment says"
    )]
    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// The lines that the shell wrote to the standard output.
    pub fn printed(&self) -> Vec<String> {
        self.state().printed.clone()
    }

    /// Makes the next write to the standard output fail, and the writes after it take their
    /// lines, so that a line that is written after the failure shows.
    pub fn fail_next_print(&self) {
        self.state().prints_to_fail = 1;
    }

    /// Makes the number that the generator of random numbers gives `number`, or none, where it
    /// fails. It is 0 until a test sets it.
    pub fn set_random(&self, number: Option<u32>) {
        self.state().random = number;
    }

    /// Each wait that the shell is in, in the order in which it began: those that it has dropped
    /// are gone.
    fn live_waits(&self) -> MutexGuard<'_, State> {
        let mut state = self.state();
        state.waits.retain(|(_, ends)| !ends.is_closed());
        state
    }

    /// Waits until the shell waits for a length of time, and gives the length of the first wait
    /// that it is in.
    pub fn wait_until_shell_waits(&self) -> Duration {
        super::wait_for("the shell waits for a length of time", || {
            self.live_waits().waits.first().map(|(time, _)| *time)
        })
    }

    /// Waits until the shell is in `count` waits for a length of time, and gives the length of the
    /// one that began last.
    pub fn wait_until_shell_is_in_waits(&self, count: usize) -> Duration {
        super::wait_for(&format!("the shell is in {count} waits"), || {
            let state = self.live_waits();
            (state.waits.len() >= count)
                .then(|| state.waits.last().map(|(time, _)| *time))
                .flatten()
        })
    }

    /// How many waits for a length of time the shell is in.
    pub fn waits(&self) -> usize {
        self.live_waits().waits.len()
    }

    /// How many waits of `length` the shell is in.
    pub fn waits_of(&self, length: Duration) -> usize {
        let state = self.live_waits();
        state
            .waits
            .iter()
            .filter(|(time, _)| *time == length)
            .count()
    }

    /// Waits until the shell is in `count` waits of none of the lengths of `but`, and gives the
    /// length of the one of them that began last.
    pub fn wait_until_shell_is_in_waits_but(&self, count: usize, but: &[Duration]) -> Duration {
        super::wait_for(&format!("the shell is in {count} waits"), || {
            let state = self.live_waits();
            let others: Vec<Duration> = state
                .waits
                .iter()
                .map(|(time, _)| *time)
                .filter(|time| !but.contains(time))
                .collect();
            (others.len() >= count)
                .then(|| others.last().copied())
                .flatten()
        })
    }

    /// Ends the wait of none of the lengths of `but` that the shell began last, of those that it is
    /// in.
    ///
    /// # Panics
    ///
    /// Panics as [`Self::pass_the_wait`] does.
    pub fn pass_the_last_wait_but(&self, but: &[Duration]) {
        let last = {
            let mut state = self.live_waits();
            let at = state
                .waits
                .iter()
                .rposition(|(time, _)| !but.contains(time));
            at.map(|at| state.waits.remove(at))
        };
        let (_, ends) = last.expect("the shell is in a wait");
        ends.send(()).expect("the shell still waits");
    }

    /// Waits until the shell is in a wait of `length`.
    pub fn wait_until_shell_waits_for(&self, length: Duration) {
        super::wait_for(&format!("the shell waits for {length:?}"), || {
            let state = self.live_waits();
            state
                .waits
                .iter()
                .any(|(time, _)| *time == length)
                .then_some(())
        });
    }

    /// Ends the first wait of `length` that the shell is in.
    ///
    /// # Panics
    ///
    /// Panics as [`Self::pass_the_wait`] does, where the shell is in no wait of `length`.
    pub fn pass_the_wait_of(&self, length: Duration) {
        let first = {
            let mut state = self.live_waits();
            let at = state.waits.iter().position(|(time, _)| *time == length);
            at.map(|at| state.waits.remove(at))
        };
        let (_, ends) = first.expect("the shell is in a wait of the length");
        ends.send(()).expect("the shell still waits");
    }

    /// How many waits of `length` the shell began.
    pub fn waits_begun(&self, length: Duration) -> usize {
        self.state()
            .begun
            .iter()
            .filter(|begun| **begun == length)
            .count()
    }

    /// How many times the shell read the device's clock first after a wait of the device's that
    /// the test ended took its end, on the thread on which it took it, with no other device's wait
    /// ending there between: the code that waited reads the clock so where it reads it before it
    /// waits for anything else. A read on another thread, and each read after the first since the
    /// wait's end, count for none.
    pub fn clock_reads_after_waits(&self) -> usize {
        self.clock_reads.load(Ordering::SeqCst)
    }

    /// Moves the clock `milliseconds` further, and ends no wait.
    pub fn move_clock(&self, milliseconds: u64) {
        self.moved.fetch_add(milliseconds, Ordering::SeqCst);
    }

    /// Ends the first wait that the shell is in.
    ///
    /// # Panics
    ///
    /// Panics where the shell is in no wait, or has ended the wait. It panics where it holds no
    /// lock of the device's, since the shell's hook of a panic waits for the log to write the
    /// panic's line, which a print to the device's standard output takes that lock for.
    pub fn pass_the_wait(&self) {
        let first = {
            let mut state = self.live_waits();
            (!state.waits.is_empty()).then(|| state.waits.remove(0))
        };
        let (_, ends) = first.expect("the shell is in a wait");
        ends.send(()).expect("the shell still waits");
    }

    /// Ends the wait that the shell began last, of those that it is in.
    ///
    /// # Panics
    ///
    /// Panics as [`Self::pass_the_wait`] does.
    pub fn pass_the_last_wait(&self) {
        let last = self.live_waits().waits.pop();
        let (_, ends) = last.expect("the shell is in a wait");
        ends.send(()).expect("the shell still waits");
    }

    /// Makes each install from here on fail.
    pub fn fail_installs(&self) {
        self.state().install_fails = true;
    }

    /// The version and the package of each update that the shell gave to install.
    pub fn installs(&self) -> Vec<(String, Vec<u8>)> {
        self.state().installs.clone()
    }

    /// How many times the shell asked for the app to be opened again.
    pub fn restarts(&self) -> usize {
        self.state().restarts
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
        let mut state = self.state();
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

    fn installed(&self) -> Result<bool, FailureKind> {
        self.installed.ok_or_else(|| FailureKind::of(&TestFailure))
    }

    fn install(&self, update: &Update, package: &[u8]) -> Result<(), FailureKind> {
        let mut state = self.state();
        state
            .installs
            .push((update.version.clone(), package.to_vec()));
        if state.install_fails {
            Err(FailureKind::of(&TestFailure))
        } else {
            Ok(())
        }
    }

    fn restart(&self, _env: &Env) {
        self.state().restarts += 1;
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
}
