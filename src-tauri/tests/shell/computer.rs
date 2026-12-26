//! What the shell reads of the system that the app runs on: the computer's name, the setting of how
//! dates and numbers are written, and random numbers, with what the system answers to the showing of a
//! file that is gone. Each test asks the system itself, through the `Device` that the app has, and
//! changes nothing of it, and the shell's stand-in takes no part.

#[cfg(target_os = "linux")]
use std::path::Path;

#[cfg(any(target_os = "linux", windows))]
use client::Computer;
use client::{Device, SystemDevice};

use crate::support::printed_by;

/// Each file of `/etc/machine-info` that the shell's reader is held to: what it holds that is of
/// interest, its text, and the pretty name that `hostnamed` of systemd 255, on Ubuntu 24.04, read
/// from it, which is empty where it read none.
#[cfg(target_os = "linux")]
#[rustfmt::skip]
const MACHINE_INFO: [(&str, &str, &str); 31] = [
    ("hostnamectl's own, with a double quote in the name", "PRETTY_HOSTNAME=\"Ada \\\"L\\\" Laptop's åäö\"\n", "Ada \"L\" Laptop's åäö"),
    ("single quotes", "PRETTY_HOSTNAME='Ada \"L\" \\x $5'\n", "Ada \"L\" \\x $5"),
    ("unquoted, a space after a backslash, spaces at the end", "PRETTY_HOSTNAME=Ada\\ s  Laptop \t \n", "Ada s  Laptop"),
    ("named twice", "PRETTY_HOSTNAME=One\nPRETTY_HOSTNAME=Two\n", "Two"),
    ("another key after it", "PRETTY_HOSTNAME=Ada\nICON_NAME=computer\n", "Ada"),
    ("spaces around the key and before the value", " \t PRETTY_HOSTNAME \t = \t Ada\n", "Ada"),
    ("a key of two words", "PRETTY_HOSTNAME X=Ada\n", ""),
    ("double quotes, a backslash before another character", "PRETTY_HOSTNAME=\"a\\bc\"\n", "a\\bc"),
    ("double quotes, a backslash before each of the four", "PRETTY_HOSTNAME=\"a\\\\b\\`c\\$d\\\"e\"\n", "a\\b`c$d\"e"),
    ("double quotes, a line feed", "PRETTY_HOSTNAME=\"one\ntwo\"\n", "one\ntwo"),
    ("double quotes, a continued line", "PRETTY_HOSTNAME=\"one\\\ntwo\"\n", "onetwo"),
    ("double quotes, a single quote", "PRETTY_HOSTNAME=\"Ada's\"\n", "Ada's"),
    ("carriage returns", "PRETTY_HOSTNAME=Ada\r\nICON_NAME=computer\r\n", "Ada"),
    ("an empty value after a set one", "PRETTY_HOSTNAME=Ada\nPRETTY_HOSTNAME=\n", ""),
    ("comments", "# PRETTY_HOSTNAME=One\n; PRETTY_HOSTNAME=Two\nPRETTY_HOSTNAME=Ada\n# PRETTY_HOSTNAME=Three\n", "Ada"),
    ("a comment that ends with a backslash", "# a comment \\\nPRETTY_HOSTNAME=Ada\n", "Ada"),
    ("a comment, a key and an open double quote", "# ICON_NAME=\"computer\nPRETTY_HOSTNAME=Ada\n", "Ada"),
    ("an unclosed double quote", "PRETTY_HOSTNAME=\"Ada s ", "Ada s "),
    ("an unclosed single quote", "PRETTY_HOSTNAME='Ada s ", "Ada s "),
    ("a backslash at the file's end", "PRETTY_HOSTNAME=Ada\\", "Ada"),
    ("a backslash at the file's end between double quotes", "PRETTY_HOSTNAME=\"Ada\\", "Ada"),
    ("no line's end, and spaces", "PRETTY_HOSTNAME=Ada  ", "Ada"),
    ("a quoted value, spaces at the file's end", "PRETTY_HOSTNAME=\"Ada\"  ", "Ada"),
    ("unquoted, a continued line", "PRETTY_HOSTNAME=Ada\\\nLovelace\n", "AdaLovelace"),
    ("unquoted, spaces before a backslash", "PRETTY_HOSTNAME=Ada  \\\n\n", "Ada  "),
    ("quoted and unquoted parts", "PRETTY_HOSTNAME=\"Ada \"'s ' Lap\"top\"\n", "Ada s Lap\"top\""),
    ("a quote inside an unquoted value", "PRETTY_HOSTNAME=Ada\"s 'Laptop'\n", "Ada\"s 'Laptop'"),
    ("a key without a value", "PRETTY_HOSTNAME\n=Ada\n", ""),
    ("a hash in a value", "PRETTY_HOSTNAME=Ada #1\n", "Ada #1"),
    ("no such key", "ICON_NAME=computer\n", ""),
    ("an empty file", "", ""),
];

/// The host name of the computers that the tests on Linux make.
#[cfg(target_os = "linux")]
const HOST_NAME: &str = "ada-laptop";

/// A computer whose two files are in `directory`: the one of its host name, and the one that sets
/// its pretty name, which is there where `machine_info` gives its text.
#[cfg(target_os = "linux")]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn computer_in(directory: &Path, machine_info: Option<&str>) -> Computer {
    let computer = Computer {
        machine_info: directory.join("machine-info"),
        host_name: directory.join("hostname"),
    };
    std::fs::write(&computer.host_name, format!("{HOST_NAME}\n")).expect("the file is written");
    if let Some(text) = machine_info {
        std::fs::write(&computer.machine_info, text).expect("the file is written");
    }
    computer
}

/// The name that the system's own program gives the computer.
fn own_name() -> String {
    #[cfg(windows)]
    let name = printed_by("hostname", &[]);
    #[cfg(target_os = "macos")]
    let name = printed_by("scutil", &["--get", "ComputerName"]);
    #[cfg(target_os = "linux")]
    let name = printed_by(
        "sh",
        &[
            "-c",
            "if [ -r /etc/machine-info ]; then . /etc/machine-info; fi; echo \"${PRETTY_HOSTNAME:-$(uname -n)}\"",
        ],
    );
    name
}

#[test]
fn shell_034_the_devices_name_is_the_one_that_the_systems_own_program_gives() {
    let name = SystemDevice::default().device_name();

    assert_eq!(name, Ok(Some(own_name())));
}

#[cfg(target_os = "linux")]
#[test]
fn shell_034_on_linux_the_name_is_the_pretty_name_as_systemd_reads_it_and_otherwise_the_host_name()
{
    let named: Vec<(&str, Option<String>)> = MACHINE_INFO
        .iter()
        .map(|(what, text, _)| {
            let own = tempfile::tempdir().expect("a directory of the test's own");
            let device = SystemDevice::on(computer_in(own.path(), Some(text)));
            (*what, device.device_name().expect("the files are read"))
        })
        .collect();

    let expected: Vec<(&str, Option<String>)> = MACHINE_INFO
        .iter()
        .map(|(what, _, pretty)| {
            let name = if pretty.is_empty() { HOST_NAME } else { pretty };
            (*what, Some(name.to_owned()))
        })
        .collect();
    assert_eq!(named, expected);
}

#[cfg(target_os = "linux")]
#[test]
fn shell_034_on_linux_a_computer_with_no_pretty_name_has_its_host_name_and_one_with_neither_has_none()
 {
    let own = tempfile::tempdir().expect("a directory of the test's own");
    let named = SystemDevice::on(computer_in(own.path(), None));
    let unnamed = SystemDevice::on(Computer {
        machine_info: own.path().join("no-machine-info"),
        host_name: own.path().join("no-hostname"),
    });

    assert_eq!(named.device_name(), Ok(Some(HOST_NAME.to_owned())));
    assert_eq!(unnamed.device_name(), Ok(None));
}

#[cfg(target_os = "linux")]
#[test]
fn shell_034_on_linux_a_file_that_cant_be_read_is_the_failure_of_the_name() {
    let own = tempfile::tempdir().expect("a directory of the test's own");
    let device = SystemDevice::on(Computer {
        machine_info: own.path().to_owned(),
        ..computer_in(own.path(), None)
    });

    let failure = device
        .device_name()
        .expect_err("a directory is no file to read");

    assert_eq!(failure.name(), "IsADirectory");
}

#[cfg(not(target_os = "linux"))]
#[test]
fn shell_019_the_systems_setting_is_the_one_that_the_systems_own_program_gives() {
    let setting = SystemDevice::default().region_setting();

    #[cfg(windows)]
    let own = printed_by(
        "powershell",
        &[
            "-NoProfile",
            "-Command",
            r"(Get-ItemProperty 'HKCU:\Control Panel\International').LocaleName",
        ],
    );
    #[cfg(target_os = "macos")]
    let own = printed_by("defaults", &["read", "-g", "AppleLocale"]);
    assert_eq!(setting, Ok(Some(own)));
}

/// A key of the person's own part of the registry, which goes with the test.
#[cfg(windows)]
struct OwnKey {
    path: String,
    key: windows_registry::Key,
}

#[cfg(windows)]
impl OwnKey {
    /// Makes the key, whose name holds `test` and the ID of the tests' process.
    fn make(test: &str) -> Self {
        let path = format!(r"Software\client-shell-tests-{}-{test}", std::process::id());
        let key = windows_registry::CURRENT_USER
            .create(&path)
            .expect("a key of the test's own is made");
        Self { path, key }
    }

    /// The system's device on a computer whose regional format is at this key.
    fn device(&self) -> SystemDevice {
        SystemDevice::on(Computer {
            regional_format: self.path.clone(),
        })
    }
}

#[cfg(windows)]
impl Drop for OwnKey {
    /// Removes the key, and fails the test where it stays, but for a test that is failing already.
    fn drop(&mut self) {
        let removed = windows_registry::CURRENT_USER.remove_tree(&self.path);
        assert!(
            std::thread::panicking() || removed.is_ok(),
            "the key {} is removed: {removed:?}",
            self.path
        );
    }
}

#[cfg(windows)]
#[test]
fn shell_019_on_windows_the_setting_is_the_name_of_the_regional_formats_locale() {
    let own = OwnKey::make("named");
    own.key
        .set_string("LocaleName", "sv-SE")
        .expect("the value is set");

    assert_eq!(own.device().region_setting(), Ok(Some("sv-SE".to_owned())));
}

#[cfg(windows)]
#[test]
fn shell_019_on_windows_a_registry_with_no_such_key_or_no_such_value_has_no_setting() {
    let own = OwnKey::make("unnamed");
    let no_key = SystemDevice::on(Computer {
        regional_format: format!(r"{}\none", own.path),
    });

    assert_eq!(own.device().region_setting(), Ok(None));
    assert_eq!(no_key.region_setting(), Ok(None));
}

#[cfg(windows)]
#[test]
fn shell_019_on_windows_a_key_that_cant_be_opened_and_a_value_that_is_no_text_are_failures() {
    let own = OwnKey::make("number");
    own.key
        .set_u32("LocaleName", 1053)
        .expect("the value is set");
    // No path of a key starts with a backslash.
    let no_path = SystemDevice::on(Computer {
        regional_format: format!(r"\{}", own.path),
    });

    let kind = |device: SystemDevice| {
        device
            .region_setting()
            .map_err(|failure| failure.name().to_owned())
    };

    assert_eq!(kind(no_path), Err("InvalidFilename".to_owned()));
    // The standard library has no kind for the system's code of invalid data.
    assert_eq!(kind(own.device()), Err("Uncategorized".to_owned()));
}

#[test]
fn shell_037_the_number_that_picks_a_wait_is_another_at_another_read() {
    let device = SystemDevice::default();

    let numbers: Vec<u32> = (0..8)
        .map(|_| device.random().expect("the system gives a number"))
        .collect();

    // Eight equal numbers of 32 bits come of a generator once in 2^224 times.
    assert!(
        numbers.iter().any(|number| *number != numbers[0]),
        "each of 8 reads gave {}",
        numbers[0]
    );
}

#[test]
fn shell_047_the_bytes_of_an_id_are_others_at_another_read() {
    let device = SystemDevice::default();
    let mut ids = [[0_u8; 16]; 2];

    for id in &mut ids {
        device.random_bytes(id).expect("the system gives the bytes");
    }

    assert_ne!(ids[0], ids[1]);
}

#[cfg(not(target_os = "linux"))]
#[test]
fn shell_131_the_system_shows_no_folder_of_a_file_that_is_gone_and_that_is_a_failure() {
    let folder = tempfile::tempdir().expect("the system gives a temporary directory");

    let shown = SystemDevice::default().show_in_folder(&folder.path().join("gone.pdf"));

    assert!(shown.is_err(), "it was shown");
}
