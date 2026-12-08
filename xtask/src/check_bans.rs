//! `check-bans`: the shell's file of Clippy's settings holds each line of the workspace's
//! (CODE-07). Clippy reads one such file for a crate, so a setting that only the workspace's
//! file held would not hold the shell's crate.

use std::path::Path;

use crate::failure::Failure;
use crate::walk;

/// The file of Clippy's settings that holds every crate but the shell's.
const WORKSPACE: &str = "clippy.toml";

/// The file of Clippy's settings that holds the shell's crate.
const SHELL: &str = "src-tauri/clippy.toml";

/// Fails on each of [`WORKSPACE`] and [`SHELL`] that is missing or can't be read as text
/// ([`walk::read`]), with those failures alone, and otherwise on each line of [`WORKSPACE`] that,
/// without the white space around it, is neither empty nor starts with `#`, and is no line of
/// [`SHELL`] without the white space around it.
pub fn check(root: &Path) -> Vec<Failure> {
    let (workspace, shell) = match (walk::read(root, WORKSPACE), walk::read(root, SHELL)) {
        (Ok(workspace), Ok(shell)) => (workspace, shell),
        (workspace, shell) => {
            return [workspace.err(), shell.err()]
                .into_iter()
                .flatten()
                .collect();
        }
    };
    let held: Vec<&str> = shell.lines().map(str::trim).collect();
    let mut failures = Vec::new();
    for (index, line) in workspace.lines().enumerate() {
        let line = line.trim();
        if !line.is_empty() && !line.starts_with('#') && !held.contains(&line) {
            failures.push(Failure::at(
                WORKSPACE,
                index + 1,
                format!(
                    "`{line}` is no line of {SHELL}, so it doesn't hold the shell's crate (CODE-07)"
                ),
            ));
        }
    }
    failures
}

#[cfg(test)]
mod tests {
    use super::check;
    use crate::fixture::{Tree, assert_failures};

    const WORKSPACE: &str = "# For every crate.\ntoo-many-lines-threshold = 80\n\ndisallowed-methods = [\n    { path = \"std::thread::sleep\", reason = \"a wait\" },\n]\n";

    #[test]
    fn code_07_a_shells_file_with_each_line_of_the_workspaces_passes() {
        let tree = Tree::empty();
        tree.write("clippy.toml", WORKSPACE).write(
            "src-tauri/clippy.toml",
            "# For the shell.\ndisallowed-methods = [\n{ path = \"std::thread::sleep\", reason = \"a wait\" },\n    { path = \"std::fs::read\", reason = \"it blocks\" },\n]\ntoo-many-lines-threshold = 80\n",
        );
        assert_failures(&check(tree.root()), &[]);
    }

    #[test]
    fn code_07_a_line_that_the_shells_file_lacks_fails() {
        let tree = Tree::empty();
        tree.write("clippy.toml", WORKSPACE).write(
            "src-tauri/clippy.toml",
            "# too-many-lines-threshold = 80\ndisallowed-methods = [\n    { path = \"std::thread::sleep\", reason = \"another reason\" },\n]\n",
        );
        assert_failures(
            &check(tree.root()),
            &[
                "clippy.toml:2: `too-many-lines-threshold = 80` is no line of src-tauri/clippy.toml, so it doesn't hold the shell's crate (CODE-07)",
                "clippy.toml:5: `{ path = \"std::thread::sleep\", reason = \"a wait\" },` is no line of src-tauri/clippy.toml, so it doesn't hold the shell's crate (CODE-07)",
            ],
        );
    }

    #[test]
    fn code_07_a_file_that_is_not_there_fails() {
        let tree = Tree::empty();
        tree.write("clippy.toml", WORKSPACE);
        let failures: Vec<String> = check(tree.root())
            .iter()
            .map(|failure| failure.path.clone())
            .collect();
        assert_eq!(failures, ["src-tauri/clippy.toml"]);
    }
}
