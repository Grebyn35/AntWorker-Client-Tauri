//! The processes that run a program, on Linux and on Windows, also those that no test started, such
//! as the app that opened itself again.

use std::path::Path;
use std::process::Command;

use test_support::{PROGRAM_BOUND, status_within};

/// The system's number of each process that runs the program at `program`.
///
/// # Panics
///
/// Panics where the system doesn't say which run it.
#[cfg(target_os = "linux")]
#[must_use]
pub fn processes_of(program: &Path) -> Vec<u32> {
    // The system names a program by its path with no `..`.
    let program = program.canonicalize().expect("the program is there");
    std::fs::read_dir("/proc")
        .expect("the system lists its processes")
        .filter_map(|entry| {
            let entry = entry.ok()?;
            let id = entry.file_name().to_str()?.parse().ok()?;
            // A process that has ended meanwhile, and another account's, names no program.
            let runs = std::fs::read_link(entry.path().join("exe")).ok()?;
            (runs == program).then_some(id)
        })
        .collect()
}

/// The system's number of each process that runs the program at `program`.
///
/// # Panics
///
/// Panics where the system doesn't say which run it.
#[cfg(windows)]
#[must_use]
pub fn processes_of(program: &Path) -> Vec<u32> {
    let answer = test_support::output_of(for_each_process(program, "$_.ProcessId"))
        .expect("PowerShell starts");
    assert!(answer.status.success(), "the system lists its processes");
    String::from_utf8_lossy(&answer.stdout)
        .split_whitespace()
        .map(|id| id.parse().expect("a process has a number"))
        .collect()
}

/// Ends each process that runs the program at `program`.
pub fn end_processes_of(program: &Path) {
    // Of a program that no process runs, and of a process that has ended meanwhile, there is nothing
    // to end, so what the system's tool answers is left.
    #[cfg(target_os = "linux")]
    for id in processes_of(program) {
        let mut ends = Command::new("kill");
        ends.args(["-KILL", &id.to_string()]);
        let _ended_already = status_within(ends, PROGRAM_BOUND);
    }
    #[cfg(windows)]
    {
        let ends = for_each_process(program, "Stop-Process -Id $_.ProcessId -Force");
        let _ended_already = status_within(ends, PROGRAM_BOUND);
    }
}

/// A script that does `act` for each process that runs the program at `program`, which `act` names
/// `$_`.
#[cfg(windows)]
fn for_each_process(program: &Path, act: &str) -> Command {
    // The system names a program by its path with no `..`. Tauri's restart starts the app by the path
    // that `canonicalize` gives, which starts with `\\?\` on Windows.
    let script = format!(
        r"$program = [IO.Path]::GetFullPath('{}'); Get-CimInstance Win32_Process | Where-Object {{ ($_.ExecutablePath -replace '^\\\\\?\\') -eq $program }} | ForEach-Object {{ {act} }}",
        program.display()
    );
    let mut command = Command::new("powershell");
    command.args(["-NoProfile", "-Command", &script]);
    command
}
