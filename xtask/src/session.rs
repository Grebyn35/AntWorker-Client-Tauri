//! A desktop session of its own for a command, on Linux: a session bus, a store of secrets that is
//! unlocked, an X display that draws to memory, a browser that asks for the page that it is given and
//! shows nothing, and a program for folders that leaves a file in the folder that it is given. The command changes nothing of the session that the person at the
//! machine has. `just device-test` runs the tests of the system's services in one (ADR-0059), and
//! needs none on Windows and macOS, whose services belong to the account.

use std::path::Path;
use std::process::Command;
use std::{env, fs, process};

/// The X server's settings. With `-noreset` the server stays as it is once no program is on it,
/// where it otherwise starts again, and closes the connection of a program that comes meanwhile.
const DISPLAY: &str = "--server-args=-screen 0 1280x800x24 -nolisten tcp -noreset";

/// The line of shell that unlocks the store of secrets with a password, which can't be empty, and
/// runs the command that follows it.
const UNLOCKED: &str = r#"printf session | gnome-keyring-daemon --unlock --components=secrets > /dev/null && exec "$@""#;

/// The browser's entry, and the list that makes it, and the program of [`folders`]' entry, the session's.
const BROWSER: &str = "[Desktop Entry]
Type=Application
Name=Browser
Exec=curl --silent --output /dev/null %u
MimeType=x-scheme-handler/http;x-scheme-handler/https;
";
const LIST: &str = "[Default Applications]
x-scheme-handler/http=browser.desktop
x-scheme-handler/https=browser.desktop
inode/directory=folders.desktop
";

/// The entry of the program for folders, which leaves a copy of the empty file `shown` in the folder that
/// it is given, where one shows the folder. The `%f` stands alone, since `xdg-open` puts the folder in the
/// place of no other.
fn folders(shown: &Path) -> String {
    format!(
        "[Desktop Entry]
Type=Application
Name=Files
Exec=cp {} %f
MimeType=inode/directory;
",
        shown.display()
    )
}

/// The name of the desktop by which `xdg-open` opens a page with the entry of the session's list,
/// where the name of a desktop that it knows has it start that desktop's own launcher.
const DESKTOP: &str = "X-Generic";

/// Runs the command that `command` holds, with its arguments, in a session of its own, whose
/// directory it removes once the command has ended.
///
/// # Errors
///
/// Fails where the session's directory can't be made or removed, where a program of the session
/// doesn't start, and where the command fails.
pub fn run(root: &Path, command: &[String]) -> Result<(), String> {
    // The system's temporary directory keeps the paths of the session's sockets short: a system
    // takes about 100 bytes of one.
    let own = env::temp_dir().join(format!("client-session-{}", process::id()));
    let ended = in_session(root, &own, command);
    let removed = fs::remove_dir_all(&own).map_err(|error| format!("{}: {error}", own.display()));
    match (ended, removed) {
        (Err(ended), Err(removed)) => Err(format!("{ended}\n{removed}")),
        (ended, removed) => ended.and(removed),
    }
}

/// Runs `command` in a session whose files are in the directory `own`, which it makes.
fn in_session(root: &Path, own: &Path, command: &[String]) -> Result<(), String> {
    let [runtime, data, config] = ["runtime", "data", "config"].map(|name| own.join(name));
    let applications = data.join("applications");
    for directory in [&runtime, &applications, &config] {
        fs::create_dir_all(directory)
            .map_err(|error| format!("{}: {error}", directory.display()))?;
    }
    let shown = own.join("shown");
    for (path, text) in [
        (applications.join("browser.desktop"), BROWSER),
        (applications.join("folders.desktop"), &folders(&shown)),
        (config.join("mimeapps.list"), LIST),
        (shown, ""),
    ] {
        fs::write(&path, text).map_err(|error| format!("{}: {error}", path.display()))?;
    }
    let status = Command::new("dbus-run-session")
        .args(["--", "xvfb-run", "--auto-servernum", DISPLAY])
        .args(["sh", "-c", UNLOCKED, "sh"])
        .args(command)
        .current_dir(root)
        .env("XDG_RUNTIME_DIR", runtime)
        .env("XDG_DATA_HOME", data)
        .env("XDG_CONFIG_HOME", config)
        .env("XDG_CURRENT_DESKTOP", DESKTOP)
        .status()
        .map_err(|error| format!("dbus-run-session: {error}"))?;
    if status.success() {
        Ok(())
    } else {
        Err(format!("`{}` failed: {status}", command.join(" ")))
    }
}
