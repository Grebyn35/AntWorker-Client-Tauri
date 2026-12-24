//! The system's clipboard: what another program pastes of what the shell copied, and what a
//! clearing leaves there.

use std::io::Write;
use std::process::{Command, Stdio};
use std::time::Duration;

use client::{Cleared, Device, SystemDevice};
use test_support::{PROGRAM_BOUND, wait_for};

use crate::support::{SECRET, printed_by};

/// What another program copies.
const OTHERS: &str = "copied by another program";

/// The mark that the system's programs that keep a history of the clipboard read, and keep none of
/// a copy that carries it.
#[cfg(windows)]
const HISTORY_MARK: &str = "ExcludeClipboardContentFromMonitorProcessing";
#[cfg(target_os = "macos")]
const HISTORY_MARK: &str = "org.nspasteboard.ConcealedType";
#[cfg(target_os = "linux")]
const HISTORY_MARK: &str = "x-kde-passwordManagerHint";

/// The text that another program pastes, which is empty where the clipboard holds none.
fn pasted() -> String {
    #[cfg(windows)]
    let text = printed_by(
        "powershell",
        &["-NoProfile", "-Command", "Get-Clipboard -Raw"],
    );
    #[cfg(target_os = "macos")]
    let text = printed_by("pbpaste", &[]);
    // `xclip` fails where the clipboard holds no text.
    #[cfg(target_os = "linux")]
    let text = printed_by("sh", &["-c", "xclip -selection clipboard -out || true"]);
    text
}

/// The forms in which another program finds what the clipboard holds, one on each line.
fn forms() -> Vec<String> {
    #[cfg(windows)]
    let forms = printed_by(
        "powershell",
        &[
            "-NoProfile",
            "-Command",
            "Add-Type -AssemblyName System.Windows.Forms; [Windows.Forms.Clipboard]::GetDataObject().GetFormats()",
        ],
    );
    #[cfg(target_os = "macos")]
    let forms = printed_by(
        "osascript",
        &[
            "-l",
            "JavaScript",
            "-e",
            "ObjC.import('AppKit'); ObjC.deepUnwrap($.NSPasteboard.generalPasteboard.types).join('\\n')",
        ],
    );
    #[cfg(target_os = "linux")]
    let forms = printed_by(
        "xclip",
        &["-selection", "clipboard", "-out", "-target", "TARGETS"],
    );
    forms.lines().map(str::to_owned).collect()
}

/// How long another program's copy takes at the most to be on the clipboard.
const COPY_LANDS: Duration = Duration::from_secs(10);

/// Has another program copy [`OTHERS`], and returns once the clipboard holds it: `xclip` ends
/// before the display has taken its copy.
fn copy_from_another_program() {
    let (program, arguments): (&str, &[&str]) = if cfg!(windows) {
        ("clip", &[])
    } else if cfg!(target_os = "macos") {
        ("pbcopy", &[])
    } else {
        ("xclip", &["-selection", "clipboard", "-in"])
    };
    // On Linux a process of `xclip`'s goes on, which holds the clipboard and what it was given of
    // the test's own output.
    let mut other = Command::new(program)
        .args(arguments)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .expect("the program starts");
    other
        .stdin
        .take()
        .expect("the program reads what it is given")
        .write_all(OTHERS.as_bytes())
        .expect("the program takes the text");
    let ended = wait_for("the other program ends", PROGRAM_BOUND, || {
        other.try_wait().expect("the system knows the program")
    });
    assert!(ended.success(), "{program} ended with {ended}");
    wait_for(
        "the clipboard holds the other program's copy",
        COPY_LANDS,
        || (pasted() == OTHERS).then_some(()),
    );
}

#[test]
#[ignore = "it changes the system's clipboard: `just device-test` runs it"]
fn shell_058_another_program_pastes_what_the_shell_copied_last_with_no_mark_for_a_history() {
    let device = SystemDevice::default();

    let first = device.copy("first");
    let after_first = pasted();
    let second = device.copy("second");

    assert_eq!(first, Ok(()));
    assert_eq!(after_first, "first");
    assert_eq!(second, Ok(()));
    assert_eq!(pasted(), "second");
    let forms = forms();
    assert!(
        !forms.is_empty() && !forms.iter().any(|form| form == HISTORY_MARK),
        "{forms:?}"
    );
}

#[test]
#[ignore = "it changes the system's clipboard: `just device-test` runs it"]
fn shell_071_another_program_pastes_a_copied_secret_which_carries_the_mark_for_a_history() {
    let device = SystemDevice::default();

    let copied = device.copy_secret(SECRET);

    assert_eq!(copied, Ok(()));
    assert_eq!(pasted(), SECRET);
    let forms = forms();
    assert!(forms.iter().any(|form| form == HISTORY_MARK), "{forms:?}");
}

#[test]
#[ignore = "it changes the system's clipboard: `just device-test` runs it"]
fn shell_071_a_clearing_empties_the_clipboard_that_holds_the_secret_and_the_next_finds_none() {
    let device = SystemDevice::default();
    device.copy_secret(SECRET).expect("the secret is copied");

    let cleared = device.clear_secret();
    let left = pasted();
    device.copy(SECRET).expect("the text is copied");
    let cleared_again = device.clear_secret();

    assert_eq!(cleared, Ok(Cleared::Emptied));
    assert_eq!(left, "");
    assert_eq!(cleared_again, Ok(Cleared::NoSecret));
    assert_eq!(pasted(), SECRET);
}

#[test]
#[ignore = "it changes the system's clipboard: `just device-test` runs it"]
fn shell_071_a_clearing_leaves_what_another_program_copied_since() {
    let device = SystemDevice::default();
    device.copy_secret(SECRET).expect("the secret is copied");
    copy_from_another_program();

    let cleared = device.clear_secret();

    assert_eq!(cleared, Ok(Cleared::CopiedSince));
    assert_eq!(pasted(), OTHERS);
}
