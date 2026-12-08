use super::check;
use crate::fixture::{Tree, assert_failures};

const PINNED: &str = "0123456789abcdef0123456789abcdef01234567";

/// A tree whose pins pass the check.
fn pinned() -> Tree {
    let tree = Tree::empty();
    tree.write(
        "rust-toolchain.toml",
        "[toolchain]\nchannel = \"1.100.1\" # the pin\ncomponents = [\"clippy\"]\n",
    )
    .write(
        "Cargo.toml",
        "[workspace.package]\nedition = \"2024\"\nrust-version = \"1.100.1\" # the pin's\n",
    )
    .write(".node-version", "26.14.0\n")
    .write(
        "package.json",
        r#"{
  "engines": { "node": "26.14.0" },
  "dependencies": { "@tauri-apps/api": "2.13.0" },
  "devDependencies": { "vitest": "5.1.2", "next": "1.0.0-rc.1" }
}
"#,
    );
    tree
}

#[test]
fn code_01_pinned_versions_pass() {
    let tree = pinned();
    tree.write(
        ".github/workflows/ci.yml",
        &format!(
            "jobs:\n  ci:\n    runs-on: ubuntu-24.04 # not ubuntu-latest\n    steps:\n      - uses: actions/checkout@{PINNED} # v6\n      - uses: \"owner/repo/path@{PINNED}\"\n      - uses: ./local\n"
        ),
    );
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn code_01_a_channel_that_names_no_full_version_fails() {
    for channel in [
        "\"stable\"",
        "\"1.100\"",
        "\"1.100.1-beta\"",
        "1.100.1",
        "\"1..1\"",
    ] {
        let tree = pinned();
        tree.write(
            "rust-toolchain.toml",
            &format!("[toolchain]\nchannel = {channel}\n"),
        );
        assert_failures(
            &check(tree.root()),
            &[&format!(
                "rust-toolchain.toml:2: the channel {channel} is no full version \"N.N.N\" (CODE-01)"
            )],
        );
    }
}

#[test]
fn code_01_a_rust_version_that_is_not_the_channels_fails() {
    let tree = pinned();
    tree.write(
        "Cargo.toml",
        "[workspace.package]\nrust-version = \"1.100.0\"\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "Cargo.toml:2: the rust-version is 1.100.0, and rust-toolchain.toml pins 1.100.1 (CODE-01)",
        ],
    );
}

#[test]
fn code_01_a_rust_version_that_names_no_full_version_fails() {
    for version in ["\"1.100\"", "1.100.1", "{ workspace = true }"] {
        let tree = pinned();
        tree.write(
            "Cargo.toml",
            &format!("[workspace.package]\nrust-version = {version}\n"),
        );
        assert_failures(
            &check(tree.root()),
            &[&format!(
                "Cargo.toml:2: the rust-version {version} is no full version \"N.N.N\" (CODE-01)"
            )],
        );
    }
}

#[test]
fn code_01_a_manifest_without_one_rust_version_fails() {
    let tree = pinned();
    tree.write(
        "Cargo.toml",
        "[workspace.package]\n# rust-version = \"1.100.1\"\nrust-version.workspace = true\n",
    );
    assert_failures(
        &check(tree.root()),
        &["Cargo.toml: no line `rust-version = \"N.N.N\"` names the toolchain's version (CODE-01)"],
    );
    tree.write(
        "Cargo.toml",
        "[workspace.package]\nrust-version = \"1.100.1\"\nrust-version = \"1.100.1\"\n",
    );
    assert_failures(
        &check(tree.root()),
        &["Cargo.toml:3: a second line of `rust-version`"],
    );
}

#[test]
fn code_01_a_channel_in_a_comment_pins_nothing() {
    let tree = pinned();
    tree.write(
        "rust-toolchain.toml",
        "[toolchain]\n# channel = \"1.100.1\"\n",
    );
    assert_failures(
        &check(tree.root()),
        &["rust-toolchain.toml: no line `channel = \"N.N.N\"` pins the Rust toolchain (CODE-01)"],
    );
}

#[test]
fn code_01_a_second_channel_fails() {
    let tree = pinned();
    tree.write(
        "rust-toolchain.toml",
        "[toolchain]\nchannel = \"1.100.1\"\nchannel = \"1.99.0\"\n",
    );
    assert_failures(
        &check(tree.root()),
        &["rust-toolchain.toml:3: a second line of `channel`"],
    );
}

#[test]
fn code_01_a_node_version_of_another_form_fails() {
    for text in [
        "v26.14.0\n",
        "26.14\n",
        "26.14.0\n26.14.0\n",
        "lts/iron\n",
        "",
    ] {
        let tree = pinned();
        tree.write(".node-version", text);
        assert_failures(
            &check(tree.root()),
            &[".node-version: holds other than one line of a full version N.N.N (CODE-01)"],
        );
    }
}

#[test]
fn code_01_a_node_version_with_a_carriage_return_passes() {
    let tree = pinned();
    tree.write(".node-version", "26.14.0\r\n");
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn code_01_engines_that_differ_from_the_node_version_fail() {
    let tree = pinned();
    tree.replace(
        "package.json",
        "\"node\": \"26.14.0\"",
        "\"node\": \">=26\"",
    );
    assert_failures(
        &check(tree.root()),
        &["package.json:2: engines.node is \">=26\", and .node-version pins 26.14.0 (CODE-01)"],
    );
    tree.replace("package.json", "\"node\": \">=26\"", "\"node\": 26");
    assert_failures(
        &check(tree.root()),
        &["package.json:2: engines.node is 26, and .node-version pins 26.14.0 (CODE-01)"],
    );
    tree.replace("package.json", "\"node\": 26", "\"other\": 26");
    assert_failures(
        &check(tree.root()),
        &["package.json:1: engines.node is nothing, and .node-version pins 26.14.0 (CODE-01)"],
    );
}

#[test]
fn code_01_a_range_a_tag_or_an_address_as_a_version_fails() {
    for version in [
        "^2.13.0",
        "~2.13.0",
        ">=2.13.0",
        "2.13.x",
        "2.13",
        "*",
        "latest",
        "github:a/b",
        "2.13.0 - 2.14.0",
        "2.13.0-",
        "npm:a@1.0.0",
    ] {
        let tree = pinned();
        tree.replace(
            "package.json",
            "\"vitest\": \"5.1.2\"",
            &format!("\"vitest\": \"{version}\""),
        );
        assert_failures(
            &check(tree.root()),
            &[&format!(
                "package.json:4: vitest is at \"{version}\", which is no exact version (CODE-01)"
            )],
        );
    }
}

#[test]
fn code_01_a_version_that_is_no_string_fails() {
    let tree = pinned();
    tree.replace(
        "package.json",
        "\"@tauri-apps/api\": \"2.13.0\"",
        "\"@tauri-apps/api\": 2",
    );
    assert_failures(
        &check(tree.root()),
        &["package.json:3: @tauri-apps/api is at 2, which is no exact version (CODE-01)"],
    );
}

#[test]
fn code_01_a_package_json_that_is_no_json_fails() {
    let tree = pinned();
    tree.write("package.json", "{ \"engines\": ");
    let failures = check(tree.root());
    assert_eq!(failures.len(), 1, "{failures:?}");
    assert!(
        failures[0]
            .to_string()
            .starts_with("package.json: is no JSON"),
        "{failures:?}"
    );
}

#[test]
fn code_01_missing_pins_fail() {
    let tree = Tree::empty();
    let failures: Vec<String> = check(tree.root())
        .iter()
        .map(|failure| failure.path.clone())
        .collect();
    assert_eq!(
        failures,
        [
            "rust-toolchain.toml",
            "Cargo.toml",
            ".node-version",
            "package.json"
        ]
    );
}

#[test]
fn code_01_an_action_pinned_to_a_tag_or_a_short_commit_fails() {
    for value in [
        "actions/checkout@v6".to_owned(),
        "actions/checkout@0123456".to_owned(),
        format!(
            "actions/checkout@{}",
            PINNED.to_uppercase().replace('A', "G")
        ),
        format!("checkout@{PINNED}"),
        format!("actions//checkout@{PINNED}"),
        "actions/checkout".to_owned(),
        format!("docker://alpine@{PINNED}"),
    ] {
        let tree = pinned();
        tree.write(
            ".github/workflows/ci.yml",
            &format!("steps:\n  - name: get\n    uses: '{value}' # pinned\n"),
        );
        assert_failures(
            &check(tree.root()),
            &[&format!(
                ".github/workflows/ci.yml:3: `uses: {value}` is pinned to no commit: write owner/repo@ and the commit's 40 hexadecimal digits"
            )],
        );
    }
}

#[test]
fn code_01_a_moving_image_fails_wherever_it_stands_outside_a_comment() {
    let tree = pinned();
    tree.write(
        ".github/workflows/release.yaml",
        "jobs:\n  a:\n    runs-on: ${{ matrix.os }}\n    strategy:\n      matrix:\n        os: [windows-latest, \"macos-15\"]\n    # ubuntu-latest is named in a comment\n    steps:\n      - run: echo it's done # on ubuntu-latest\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            ".github/workflows/release.yaml:6: `-latest` names a runner's image that moves: name its version",
        ],
    );
}

#[test]
fn code_01_a_file_beside_the_workflows_is_not_read() {
    let tree = pinned();
    tree.write(".github/workflows/notes.txt", "uses: a@v1 ubuntu-latest\n")
        .write(".github/actions/x/action.yml", "runs-on: ubuntu-latest\n");
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn code_01_a_uses_line_in_a_comment_or_of_another_indent_is_read_as_it_stands() {
    let tree = pinned();
    tree.write(
        ".github/workflows/ci.yml",
        &format!("steps:\n  # - uses: actions/checkout@v6\n  -   uses: actions/checkout@{PINNED}\n  -   uses: actions/setup-node@v4\n"),
    );
    assert_failures(
        &check(tree.root()),
        &[
            ".github/workflows/ci.yml:4: `uses: actions/setup-node@v4` is pinned to no commit: write owner/repo@ and the commit's 40 hexadecimal digits",
        ],
    );
}
