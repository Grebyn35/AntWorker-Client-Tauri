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
        // The other file stands first in the folder, so a mark that is no more than the first item's is not
        // on the file.
        for path in [&file, &folder.path().join("0 other.pdf")] {
            #[expect(
                clippy::disallowed_methods,
                reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
            )]
            std::fs::write(path, b"twelve bytes").expect("the file is written");
        }

        for has_been_shown in [false, true] {
            let shown = SystemDevice::default().show_in_folder(&file);

            assert_eq!(shown, Ok(()));
            wait_for("the folder is shown", SHOWN, || {
                shows(&file, has_been_shown).then_some(())
            });
        }
    }
}

#[cfg(not(target_os = "linux"))]
#[test]
fn shell_131_the_system_shows_no_folder_of_a_file_that_is_gone_and_that_is_a_failure() {
    let folder = tempfile::tempdir().expect("the system gives a temporary directory");

    let shown = SystemDevice::default().show_in_folder(&folder.path().join("gone.pdf"));

    assert!(shown.is_err(), "it was shown");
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
/// (`xtask/src/session.rs`), which this then removes.
#[cfg(target_os = "linux")]
#[expect(
    clippy::disallowed_methods,
    reason = "a test runs on a thread that no async code waits for, so it may block (CODE-07)"
)]
fn shows(file: &Path, _has_been_shown: bool) -> bool {
    std::fs::remove_file(file.with_file_name("shown")).is_ok()
}

/// Whether a window of Finder's marks `file`, which this then closes.
#[cfg(target_os = "macos")]
fn shows(file: &Path, _has_been_shown: bool) -> bool {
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

/// Whether a window of Explorer's shows the folder of `file`, which this then closes, with the file as the
/// one selected item where Explorer `has_been_shown` the folder before: the first time, it selects none.
#[cfg(windows)]
fn shows(file: &Path, has_been_shown: bool) -> bool {
    let mut parts = file.iter().rev().filter_map(std::ffi::OsStr::to_str);
    let (Some(name), Some(folder)) = (parts.next(), parts.next()) else {
        panic!("the file has a name, and stands in a folder that has one");
    };
    let marked = if has_been_shown {
        "@($window.Document.SelectedItems() | ForEach-Object { $_.Path }) -join '|'".to_owned()
    } else {
        format!("$shown + '\\{name}'")
    };
    let script = format!(
        r"foreach ($window in @((New-Object -ComObject Shell.Application).Windows())) {{
  $shown = $window.Document.Folder.Self.Path
  $marked = {marked}
  if ($shown -and $shown.EndsWith('\{folder}') -and $marked.EndsWith('\{name}')) {{ $marked; $window.Quit() }}
}}"
    );
    let marked = crate::support::printed_by("powershell", &["-NoProfile", "-Command", &script]);
    marked.lines().any(|path| is_of(path, file))
}
