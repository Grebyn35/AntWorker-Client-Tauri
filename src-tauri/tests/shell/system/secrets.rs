//! The system's store of secrets: what the shell keeps there for an app, under a name.

use client::{Device, SystemDevice};
use zeroize::Zeroizing;

/// The two names that a test keeps a secret under.
const NAMES: [&str; 2] = ["one", "another"];

/// The system's store of secrets, as an app of the test's own has it. What the test keeps there
/// under [`NAMES`] goes with it.
struct Store {
    app: String,
    device: SystemDevice,
}

impl Store {
    /// The store of an app whose identifier holds `test` and the ID of the tests' process.
    fn of(test: &str) -> Self {
        Self {
            app: format!("client-device-test-{}-{test}", std::process::id()),
            device: SystemDevice::default(),
        }
    }

    /// Keeps `secret` under `name`.
    fn keep(&self, name: &str, secret: &str) {
        self.device
            .set_secret(&self.app, name, secret)
            .expect("the store takes the secret");
    }

    /// What the store holds under `name`.
    fn read(&self, name: &str) -> Option<String> {
        self.device
            .secret(&self.app, name)
            .expect("the store is read")
            .map(|secret| secret.to_string())
    }

    /// Keeps `bytes` under `name` in the place of the shell's own secret, as another program could.
    #[cfg(target_os = "linux")]
    fn keep_bytes(&self, name: &str, bytes: &[u8]) {
        use dbus_secret_service::{EncryptionType, SecretService};

        let service =
            SecretService::connect(EncryptionType::Plain).expect("the Secret Service answers");
        service
            .get_default_collection()
            .expect("the service has a default collection")
            .create_item(
                name,
                [("service", self.app.as_str()), ("username", name)].into(),
                bytes,
                true,
                "text/plain",
            )
            .expect("the collection takes the item");
    }

    /// Keeps `bytes` under `name` in the place of the shell's own secret, as another program could.
    #[cfg(not(target_os = "linux"))]
    fn keep_bytes(&self, name: &str, bytes: &[u8]) {
        #[cfg(windows)]
        let store = windows_native_keyring_store::Store::new();
        #[cfg(target_os = "macos")]
        let store = apple_native_keyring_store::keychain::Store::new();
        let store: std::sync::Arc<keyring_core::CredentialStore> =
            store.expect("the system has a store");
        store
            .build(&self.app, name, None)
            .expect("the store names an entry")
            .set_secret(bytes)
            .expect("the store takes the bytes");
    }
}

impl Drop for Store {
    /// Removes what the test kept, and fails the test where something stays, but for a test that
    /// is failing already.
    fn drop(&mut self) {
        let left = NAMES.map(|name| self.device.remove_secret(&self.app, name));
        assert!(
            std::thread::panicking() || left.iter().all(Result::is_ok),
            "the secrets of {} are removed: {left:?}",
            self.app
        );
    }
}

#[test]
#[ignore = "it changes the system's store of secrets: `just device-test` runs it"]
fn shell_027_what_the_store_keeps_is_read_again_until_another_secret_takes_its_place() {
    let store = Store::of("replaced");
    let [name, _] = NAMES;
    // The size is the one that SHELL-043 bounds the largest of the shell's secrets by.
    let largest = "å".repeat(1_280);

    store.keep(name, "first");
    let first = store.read(name);
    store.keep(name, &largest);
    let second = store.read(name);

    assert_eq!(first.as_deref(), Some("first"));
    assert_eq!(second, Some(largest));
}

#[test]
#[ignore = "it changes the system's store of secrets: `just device-test` runs it"]
fn shell_027_a_secret_is_kept_for_its_app_and_its_name() {
    let store = Store::of("kept");
    let other_app = Store::of("other-app");
    let [name, other_name] = NAMES;

    store.keep(name, "the app's");
    store.keep(other_name, "the app's other");
    other_app.keep(name, "the other app's");

    assert_eq!(store.read(name).as_deref(), Some("the app's"));
    assert_eq!(store.read(other_name).as_deref(), Some("the app's other"));
    assert_eq!(other_app.read(name).as_deref(), Some("the other app's"));
    assert_eq!(other_app.read(other_name), None);
}

#[test]
#[ignore = "it changes the system's store of secrets: `just device-test` runs it"]
fn shell_031_a_removed_secret_is_gone_and_the_apps_other_one_stays() {
    let store = Store::of("removed");
    let [name, other_name] = NAMES;
    store.keep(name, "removed");
    store.keep(other_name, "stays");

    let removed = store.device.remove_secret(&store.app, name);
    let removed_again = store.device.remove_secret(&store.app, name);

    assert_eq!(removed, Ok(()));
    assert_eq!(removed_again, Ok(()));
    assert_eq!(store.read(name), None);
    assert_eq!(store.read(other_name).as_deref(), Some("stays"));
}

#[test]
#[ignore = "it changes the system's store of secrets: `just device-test` runs it"]
fn shell_030_bytes_in_the_store_that_are_no_text_are_unreadable() {
    let store = Store::of("bytes");
    let [name, _] = NAMES;
    store.keep_bytes(name, &[0xFF, 0xFE, 0x00]);

    let read: Result<Option<Zeroizing<String>>, _> = store.device.secret(&store.app, name);

    let failure = read.expect_err("the bytes are no text in UTF-8");
    assert_eq!(failure.name(), "Unreadable");
}
