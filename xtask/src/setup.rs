//! `setup`: the check of a machine before `just setup` installs anything (OPS-02). It holds the
//! machine's Rust and Node.js to the versions that the repository pins, and on Linux looks for
//! the libraries of the system that the shell builds against.

use std::path::Path;
use std::process::Command;

use crate::builds::read;

/// The libraries that the shell builds against on Linux, each by the name that `pkg-config`
/// knows it by.
const LIBRARIES: [&str; 2] = ["webkit2gtk-4.1", "gtk+-3.0"];

/// The versions that the repository pins.
#[derive(Debug)]
pub struct Pins {
    /// The `channel` of `rust-toolchain.toml`.
    pub rust: String,
    /// The line of `.node-version`.
    pub node: String,
}

/// What a machine answers.
#[derive(Debug)]
pub struct Machine {
    /// What `rustc --version` prints, run in the repository, where it runs.
    pub rustc: Option<String>,
    /// What `node --version` prints, where it runs.
    pub node: Option<String>,
    /// Each library of [`LIBRARIES`] that `pkg-config --exists` doesn't find, on Linux. None
    /// on another system.
    pub missing: Vec<String>,
}

/// What `machine` lacks of `pins`, each as a line that says how it is had. It lacks Rust where
/// the second word of `rustc`'s answer is not the pinned channel, Node.js where `node`'s answer
/// is not `v` and the pinned version, and each library of `machine.missing`.
pub fn lacks(pins: &Pins, machine: &Machine) -> Vec<String> {
    let mut lines = Vec::new();
    let rust = machine
        .rustc
        .as_deref()
        .and_then(|answer| answer.split_whitespace().nth(1));
    if rust != Some(pins.rust.as_str()) {
        lines.push(format!(
            "Rust is {}, and rust-toolchain.toml pins {}: install Rust through rustup (https://rustup.rs), which reads that file.",
            rust.unwrap_or("not found"),
            pins.rust
        ));
    }
    let node = machine
        .node
        .as_deref()
        .map(str::trim)
        .and_then(|answer| answer.strip_prefix('v'));
    if node != Some(pins.node.as_str()) {
        lines.push(format!(
            "Node.js is {}, and .node-version pins {}: install that version, with the npm that comes with it.",
            node.unwrap_or("not found"),
            pins.node
        ));
    }
    if !machine.missing.is_empty() {
        lines.push(format!(
            "pkg-config finds no {}: install the packages that tools/linux/packages.txt lists, or run the tasks in a container, with `just container` and then `just in-container <task>` (docs/operations/ci.md).",
            machine.missing.join(" and no ")
        ));
    }
    lines
}

/// The pins, as the two files hold them: what stands between the quotes of the first line of
/// `rust-toolchain.toml` that starts with `channel`, and the first line of `.node-version`.
fn pins(root: &Path) -> Result<Pins, String> {
    let toolchain = read(&root.join("rust-toolchain.toml"))?;
    let rust = toolchain
        .lines()
        .find(|line| line.trim_start().starts_with("channel"))
        .and_then(|line| line.split('"').nth(1))
        .ok_or("rust-toolchain.toml pins no channel")?;
    let node = read(&root.join(".node-version"))?;
    Ok(Pins {
        rust: rust.to_owned(),
        node: node.lines().next().unwrap_or_default().trim().to_owned(),
    })
}

/// What `program` prints to its standard output with `arguments`, run in `root`, where it runs
/// and succeeds.
fn answer(root: &Path, program: &str, arguments: &[&str]) -> Option<String> {
    let output = Command::new(program)
        .args(arguments)
        .current_dir(root)
        .output()
        .ok()?;
    output
        .status
        .success()
        .then(|| String::from_utf8_lossy(&output.stdout).into_owned())
}

/// Checks this machine against the repository's pins.
///
/// # Errors
///
/// Fails with the lines of [`lacks`], where there are any, and where a file of the pins can't
/// be read.
pub fn check(root: &Path, _arguments: &[String]) -> Result<(), String> {
    let missing = if cfg!(target_os = "linux") {
        LIBRARIES
            .iter()
            .filter(|library| answer(root, "pkg-config", &["--exists", library]).is_none())
            .map(|library| (*library).to_owned())
            .collect()
    } else {
        Vec::new()
    };
    let machine = Machine {
        rustc: answer(root, "rustc", &["--version"]),
        node: answer(root, "node", &["--version"]),
        missing,
    };
    let lines = lacks(&pins(root)?, &machine);
    if lines.is_empty() {
        Ok(())
    } else {
        Err(lines.join("\n"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pins() -> Pins {
        Pins {
            rust: "1.100.1".to_owned(),
            node: "26.14.0".to_owned(),
        }
    }

    fn machine(rustc: Option<&str>, node: Option<&str>, missing: &[&str]) -> Machine {
        Machine {
            rustc: rustc.map(str::to_owned),
            node: node.map(str::to_owned),
            missing: missing
                .iter()
                .map(|library| (*library).to_owned())
                .collect(),
        }
    }

    #[test]
    fn ops_02_a_machine_with_the_pinned_versions_and_the_libraries_lacks_nothing() {
        let machine = machine(
            Some("rustc 1.100.1 (a1b2c3d4e 2026-11-20)\n"),
            Some("v26.14.0\n"),
            &[],
        );

        assert_eq!(lacks(&pins(), &machine), Vec::<String>::new());
    }

    #[test]
    fn ops_02_another_version_of_rust_or_none_is_named_with_the_pin() {
        for (rustc, found) in [
            (Some("rustc 1.99.1 (a1b2c3d4e 2026-10-09)\n"), "1.99.1"),
            (Some("rustc 1.100.10 (a1b2c3d4e 2026-11-20)\n"), "1.100.10"),
            (
                Some("rustc 1.100.1-nightly (a1b2c3d4e 2026-11-20)\n"),
                "1.100.1-nightly",
            ),
            (None, "not found"),
        ] {
            let lines = lacks(&pins(), &machine(rustc, Some("v26.14.0"), &[]));
            assert_eq!(lines.len(), 1, "{rustc:?}");
            assert!(
                lines[0].contains(&format!("Rust is {found}, and")),
                "{lines:?}"
            );
            assert!(lines[0].contains("pins 1.100.1"), "{lines:?}");
        }
    }

    #[test]
    fn ops_02_another_version_of_node_or_none_is_named_with_the_pin() {
        for (node, found) in [
            (Some("v26.14.1\n"), "26.14.1"),
            (Some("v22.14.0\n"), "22.14.0"),
            (Some("26.14.0\n"), "not found"),
            (None, "not found"),
        ] {
            let lines = lacks(&pins(), &machine(Some("rustc 1.100.1 (a 2026)"), node, &[]));
            assert_eq!(lines.len(), 1, "{node:?}");
            assert!(
                lines[0].contains(&format!("Node.js is {found}, and")),
                "{lines:?}"
            );
            assert!(lines[0].contains("pins 26.14.0"), "{lines:?}");
        }
    }

    #[test]
    fn ops_02_each_library_that_the_system_lacks_is_named_with_both_ways_to_have_it() {
        let machine = machine(
            Some("rustc 1.100.1 (a 2026)"),
            Some("v26.14.0"),
            &["webkit2gtk-4.1", "gtk+-3.0"],
        );

        let lines = lacks(&pins(), &machine);

        assert_eq!(lines.len(), 1);
        assert!(
            lines[0].contains("no webkit2gtk-4.1 and no gtk+-3.0"),
            "{lines:?}"
        );
        assert!(lines[0].contains("tools/linux/packages.txt"), "{lines:?}");
        assert!(lines[0].contains("just in-container"), "{lines:?}");
    }

    #[test]
    fn ops_02_a_machine_that_lacks_all_three_is_told_each() {
        let lines = lacks(&pins(), &machine(None, None, &["gtk+-3.0"]));

        assert_eq!(lines.len(), 3);
    }
}
