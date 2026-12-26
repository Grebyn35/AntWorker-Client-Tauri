//! The system's program for files: the folder that it shows, with the file in it.

use std::path::Path;
use std::time::Duration;

use client::{Device, SystemDevice};
use test_support::wait_for;

/// How long the system's program has to start and to show the folder.
const SHOWN: Duration = Duration::from_secs(60);

#[test]
#[ignore = "it opens a window of the system's program for files: `just device-test` runs it"]
fn shell_131_the_systems_program_for_files_shows_the_folder_of_a_file_whose_name_holds_a_comma_with_a_space_or_none()
 {
    for name in ["Q3 report, final.pdf", "report,final.pdf"] {
        let folder = tempfile::tempdir().expect("the system gives a temporary directory");
        let file = folder.path().join(name);
        #[expect(
            clippy::disallowed_methods,
            reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
        )]
        std::fs::write(&file, b"twelve bytes").expect("the file is written");

        let shown = SystemDevice::default().show_in_folder(&file);

        assert_eq!(shown, Ok(()));
        wait_for("the folder is shown", SHOWN, || shows(&file).then_some(()));
    }
}

#[cfg(windows)]
#[test]
fn shell_131_a_path_that_holds_a_quote_goes_to_no_program() {
    let shown = SystemDevice::default().show_in_folder(Path::new("C:\\a\" /root,\"C:\\b.pdf"));

    assert_eq!(
        shown.map_err(|kind| kind.name().to_owned()),
        Err("InvalidInput".to_owned())
    );
}

/// Whether `path`, as the system's program wrote it, is `file`'s, by its name and the name of its
/// folder, which no other has: the way to a temporary folder may lead through a link on macOS, and
/// through a short name on Windows, in whose place the program writes another.
#[cfg(not(target_os = "linux"))]
fn is_of(path: &str, file: &Path) -> bool {
    let names = |of: &Path| {
        let mut parts = of
            .components()
            .rev()
            .map(|part| part.as_os_str().to_owned());
        (parts.next(), parts.next())
    };
    names(Path::new(path.trim())) == names(file)
}

/// Whether the session's program for folders was given the folder of `file`, in which it leaves a file
/// (`xtask/src/session.rs`).
#[cfg(target_os = "linux")]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shows(file: &Path) -> bool {
    file.with_file_name("shown").exists()
}

/// Whether a window of Finder's marks `file`, which this then closes.
#[cfg(target_os = "macos")]
fn shows(file: &Path) -> bool {
    let script = r#"tell application "Finder"
  set marked to selection
  if (count of marked) is not 1 then return "nothing"
  set found to POSIX path of (item 1 of marked as alias)
  close front window
  return found
end tell"#;
    is_of(
        &crate::support::printed_by("osascript", &["-e", script]),
        file,
    )
}

/// Whether a window of Explorer's marks `file`, which this then closes: as the item that the keys act on,
/// which it draws an outline around, where it opens a folder for the first time, and as the selected one
/// too otherwise.
#[cfg(windows)]
fn shows(file: &Path) -> bool {
    let name = file.file_name().and_then(std::ffi::OsStr::to_str);
    let script = format!(
        r"foreach ($window in @((New-Object -ComObject Shell.Application).Windows())) {{
  $item = $window.Document.FocusedItem
  if ($item -and $item.Path.EndsWith('{}')) {{ $item.Path; $window.Quit() }}
}}",
        name.expect("the file has a name")
    );
    let marked = crate::support::printed_by("powershell", &["-NoProfile", "-Command", &script]);
    marked.lines().any(|path| is_of(path, file))
}
