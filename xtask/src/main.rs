//! The repository's checks, and what its tasks build beside the app, each run by its name.
//!
//! `xtask <name>` runs one check or one task against the repository whose root is the nearest
//! directory, from the current one up, that holds `xtask/Cargo.toml`. `xtask update-key <file>`
//! makes the key of the updates. A check prints a line for
//! each failure, `path:line: message`, or `path: message` where no line is known. `xtask checks`
//! runs every check of [`CHECKS`] and prints each failure once. The program exits with 1 where
//! there is a failure, and with 2 where it can't run.

mod advisories;
mod builds;
mod check_contract;
mod check_docs;
mod check_layout;
mod check_lines;
mod check_pins;
mod check_tests;
mod failure;
#[cfg(test)]
mod fixture;
mod key;
mod licenses;
mod markdown;
mod notices;
mod output;
mod release;
mod repo;
mod settings;
mod source;
mod walk;
mod window;

use std::env;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use failure::Failure;

/// A check: it reads the repository whose root it is given, and returns its failures.
type Check = fn(&Path) -> Vec<Failure>;

/// A task: it makes something in the repository whose root it is given, or says what failed.
type Task = fn(&Path) -> Result<(), String>;

/// The checks that read the repository's files and run no other program, each by the name that
/// runs it. `checks` runs them all.
const CHECKS: [(&str, Check); 8] = [
    ("check-docs", check_docs::check),
    ("check-tests", check_tests::check),
    ("check-contract", check_contract::check),
    ("check-lines", check_lines::check),
    ("check-layout", check_layout::check),
    ("check-pins", check_pins::check),
    ("check-window", window::check),
    ("check-settings", settings::check),
];

/// The checks that a task of their own runs, each by the name that runs it.
const OTHER_CHECKS: [(&str, Check); 2] = [
    ("check-licenses", licenses::check),
    ("check-advisories", advisories::check),
];

/// The tasks, each by the name that runs it.
const TASKS: [(&str, Task); 5] = [
    ("notices", notices::write),
    ("build-for-update-check", builds::build_for_update_check),
    ("release-ready", release::ready),
    ("release-build", release::build),
    ("release-publish", release::publish),
];

/// The name that makes the key of the updates, which takes the file for the private half after it.
const KEY: &str = "update-key";

/// The name that runs every check of [`CHECKS`].
const ALL: &str = "checks";

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    let (name, file) = match args.as_slice() {
        [name] if name != KEY => (name, None),
        [name, file] if name == KEY => (name, Some(file)),
        _ => return usage(),
    };
    let Some(root) = env::current_dir().ok().and_then(|here| root_from(&here)) else {
        output::print(&["no directory from the current one up holds xtask/Cargo.toml".to_owned()]);
        return ExitCode::from(2);
    };
    let made = file.map(|file| key::make(&root, Path::new(file)));
    let run = TASKS
        .iter()
        .find(|(known, _)| known == name)
        .map(|(_, task)| task(&root));
    if let Some(done) = made.or(run) {
        return match done {
            Ok(()) => ExitCode::SUCCESS,
            Err(failed) => {
                output::print(&[failed]);
                ExitCode::FAILURE
            }
        };
    }
    let checks: Vec<Check> = if name == ALL {
        CHECKS.iter().map(|(_, check)| *check).collect()
    } else {
        let named = CHECKS
            .iter()
            .chain(&OTHER_CHECKS)
            .filter(|(known, _)| known == name);
        named.map(|(_, check)| *check).collect()
    };
    if checks.is_empty() {
        return usage();
    }
    let mut lines: Vec<String> = Vec::new();
    for check in checks {
        for line in check(&root).iter().map(ToString::to_string) {
            if !lines.contains(&line) {
                lines.push(line);
            }
        }
    }
    output::print(&lines);
    if lines.is_empty() {
        ExitCode::SUCCESS
    } else {
        ExitCode::FAILURE
    }
}

/// Prints the names that the program takes, and gives the exit code of a run that can't start.
fn usage() -> ExitCode {
    let checks = CHECKS.iter().chain(&OTHER_CHECKS).map(|(name, _)| *name);
    let names: Vec<&str> = checks
        .chain(TASKS.iter().map(|(name, _)| *name))
        .chain([ALL])
        .collect();
    output::print(&[format!(
        "usage: xtask <{}>, or xtask {KEY} <file>",
        names.join("|")
    )]);
    ExitCode::from(2)
}

/// The repository's root: the nearest directory, from `start` up, that holds `xtask/Cargo.toml`.
fn root_from(start: &Path) -> Option<PathBuf> {
    start
        .ancestors()
        .find(|dir| dir.join("xtask").join("Cargo.toml").is_file())
        .map(Path::to_path_buf)
}

#[cfg(test)]
mod tests {
    use super::root_from;
    use crate::fixture::Tree;

    #[test]
    fn code_03_a_check_finds_the_root_from_a_directory_inside_it() {
        let tree = Tree::empty();
        tree.write("xtask/Cargo.toml", "")
            .write("docs/spec/README.md", "");
        let inside = tree.root().join("docs").join("spec");
        assert_eq!(root_from(&inside).as_deref(), Some(tree.root()));
        assert_eq!(root_from(tree.root()).as_deref(), Some(tree.root()));
    }

    #[test]
    fn code_03_a_nested_checkout_is_its_own_root() {
        let tree = Tree::empty();
        tree.write("xtask/Cargo.toml", "")
            .write(".claude/worktrees/copy/xtask/Cargo.toml", "");
        let copy = tree.root().join(".claude").join("worktrees").join("copy");
        assert_eq!(
            root_from(&copy.join("xtask")).as_deref(),
            Some(copy.as_path())
        );
    }
}
