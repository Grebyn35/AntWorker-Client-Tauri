//! What the tests of the checks and of the tasks share: a tree of files in a temporary directory,
//! which a test builds and runs a check or a task on, and key pairs as Tauri's signer makes them.

use std::fs;
use std::path::Path;
use std::process::Command;
use std::sync::OnceLock;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use minisign::KeyPair;
use test_support::output_of;

use crate::failure::Failure;

/// A tree of files in a directory of its own, removed when the value is dropped.
pub struct Tree {
    dir: tempfile::TempDir,
}

impl Tree {
    /// A tree that holds no file.
    pub fn empty() -> Self {
        Self {
            dir: tempfile::tempdir().expect("the system gives a temporary directory"),
        }
    }

    /// A tree that holds a repository whose documents pass the checks: [`REPOSITORY`].
    pub fn repository() -> Self {
        let tree = Self::empty();
        for (path, text) in REPOSITORY {
            tree.write(path, text);
        }
        tree
    }

    /// The tree's root.
    pub fn root(&self) -> &Path {
        self.dir.path()
    }

    /// Writes `text` to the file at `path`, relative to the root, with the directories it needs.
    pub fn write(&self, path: &str, text: &str) -> &Self {
        self.write_bytes(path, text.as_bytes())
    }

    /// Writes `bytes` to the file at `path`, relative to the root, with the directories it needs.
    pub fn write_bytes(&self, path: &str, bytes: &[u8]) -> &Self {
        let file = self.dir.path().join(path);
        fs::create_dir_all(file.parent().expect("a file is in a directory"))
            .expect("the directory is made");
        fs::write(file, bytes).expect("the file is written");
        self
    }

    /// Makes the directory at `path`, relative to the root, with the directories it needs.
    pub fn make_dir(&self, path: &str) -> &Self {
        fs::create_dir_all(self.dir.path().join(path)).expect("the directory is made");
        self
    }

    /// Why the file at `path`, relative to the root, can't be read as text, as the system's
    /// reading of it says.
    pub fn text_error(&self, path: &str) -> String {
        fs::read_to_string(self.dir.path().join(path))
            .expect_err("the file can't be read as text")
            .to_string()
    }

    /// Why the file at `path`, relative to the root, can't be written, as the system's writing of
    /// it says.
    pub fn write_error(&self, path: &str) -> String {
        fs::write(self.dir.path().join(path), b"")
            .expect_err("the file can't be written")
            .to_string()
    }

    /// Removes the file at `path`, relative to the root.
    pub fn remove(&self, path: &str) -> &Self {
        fs::remove_file(self.dir.path().join(path)).expect("the file is removed");
        self
    }

    /// Replaces the one place in the file at `path` where `old` stands with `new`.
    pub fn replace(&self, path: &str, old: &str, new: &str) -> &Self {
        let text = fs::read_to_string(self.dir.path().join(path)).expect("the file is read");
        assert_eq!(text.matches(old).count(), 1, "{path} holds {old:?} once");
        self.write(path, &text.replace(old, new))
    }

    /// Writes each file of [`REPOSITORY`] in the tree again, as it holds it, with a carriage
    /// return before each line feed, as a file of Windows ends its lines.
    pub fn windows_line_ends(&self) -> &Self {
        for (path, _) in REPOSITORY {
            let text = fs::read_to_string(self.dir.path().join(path)).expect("the file is read");
            self.write(path, &text.replace('\n', "\r\n"));
        }
        self
    }

    /// Runs git with `arguments` in the root, with a name and an email of its own for a commit,
    /// and asserts that it ends well, within the bound of [`output_of`].
    pub fn git(&self, arguments: &[&str]) -> &Self {
        let mut git = Command::new("git");
        git.args([
            "-c",
            "user.name=A test",
            "-c",
            "user.email=test@example.com",
        ])
        .args(arguments)
        .current_dir(self.dir.path());
        let status = output_of(git).expect("git runs").status;
        assert!(status.success(), "git {arguments:?}");
        self
    }
}

/// Each failure as the check prints it.
pub fn lines(failures: &[Failure]) -> Vec<String> {
    failures.iter().map(ToString::to_string).collect()
}

/// The file of each failure, in the order of `failures`.
pub fn paths(failures: &[Failure]) -> Vec<String> {
    failures
        .iter()
        .map(|failure| failure.path.clone())
        .collect()
}

/// Asserts that `failures` are exactly `expected`, in any order.
pub fn assert_failures(failures: &[Failure], expected: &[&str]) {
    let mut got = lines(failures);
    got.sort();
    let mut want = owned(expected);
    want.sort();
    assert_eq!(got, want);
}

/// `texts` as `String`s, the form in which a task takes its arguments.
pub fn owned(texts: &[&str]) -> Vec<String> {
    texts.iter().map(|text| (*text).to_owned()).collect()
}

/// The text of the build's settings, with the identifier `com.acme.notes` and `public` as the
/// public half of the key of the updates, written as `just update-key` reads it: the text
/// `"pubkey": ""` where `public` is empty.
pub fn settings_holding(public: &str) -> String {
    format!(
        r#"{{ "identifier": "com.acme.notes", "plugins": {{ "updater": {{ "pubkey": "{public}" }} }} }}"#
    )
}

/// Two key pairs as Tauri's signer makes them, the first with the password `the password` and the
/// second with an empty one: for each, the text of the private half's file, and the public half
/// as the build's settings hold it. They are made once, since making one encrypts it through
/// scrypt.
pub fn key_pairs() -> &'static [(String, String); 2] {
    static PAIRS: OnceLock<[(String, String); 2]> = OnceLock::new();
    PAIRS.get_or_init(|| {
        let pair = |password: &str| {
            let made =
                KeyPair::generate_encrypted_keypair(Some(password.to_owned())).expect("a key pair");
            let private = STANDARD.encode(made.sk.to_box(None).expect("a box").to_string());
            let public = STANDARD.encode(made.pk.to_box().expect("a box").to_string());
            (private, public)
        };
        [pair("the password"), pair("")]
    })
}

/// The architecture decision record (ADR) of [`REPOSITORY`]: ADR-0001, accepted.
pub const ADR: &str = "# ADR-0001: A decision\n\n## Context\n\nWhy.\n\n## Decision\n\nWhat.\n\n## Consequences\n\nThen.\n\n## Status\n\nAccepted.\n";

/// [`ADR`], with `number` in its first line, `context` for its Context's text `Why.`, and
/// `status` for its status.
pub fn adr(number: u32, context: &str, status: &str) -> String {
    let rest = ADR
        .strip_prefix("# ADR-0001")
        .expect("the ADR starts with its number");
    let (before, after) = rest
        .split_once("Why.")
        .expect("the ADR's Context is `Why.`");
    let between = after
        .strip_suffix("Accepted.\n")
        .expect("the ADR ends with its status");
    format!("# ADR-{number:04}{before}{context}{between}{status}\n")
}

/// The standards' README of [`REPOSITORY`].
pub const STANDARDS_README: &str = "# Standards

## Files

| Prefix | File | Covers |
|---|---|---|
| `DOC` | [docs.md](docs.md) | Documents |
| `CODE` | [code.md](code.md) | Code |

## Rule format

```
### DOC-03 Not a rule
```

| Check | Meaning |
|---|---|
| `compiler` | The code doesn't compile |
| `lint` | A lint fails |
| `ci: <task>` | A task fails CI |
| `test` | A test fails |
| `review` | A reviewer checks it |
";

/// A repository whose documents pass the checks: the files that the checks read, each as small
/// as it can be. Its areas are `members`, which holds operations and frames, `workspaces`, and
/// `shell`, which holds none.
pub const REPOSITORY: [(&str, &str); 12] = [
    ("docs/standards/README.md", STANDARDS_README),
    (
        "docs/standards/docs.md",
        "# Documents

## Format

### DOC-01 Documents say what is
A statement.
- Why: a reason.
- Check: `review`.

### DOC-02 Links resolve
A statement, with [the plan](../plan.md#the-areas).

A second paragraph.
- Why: a reason (ADR-0001).
- Check: `ci: check-docs`.
  - `review`: the rest.
",
    ),
    (
        "docs/standards/code.md",
        "# Code

### CODE-01 Files are short
A statement.
- Why: a reason.
- Check: `review`.
",
    ),
    (
        "docs/plan.md",
        "# The plan

## The areas

| Area | Holds | Operations | Frames |
|---|---|---|---|
| `members` | Members | `GET /v1/members`<br>`DELETE /v1/members/{id}` | `member.joined` |
| `workspaces` | Workspaces | `GET /v1/workspaces` | |

Areas with no operation:

| Area | Holds |
|---|---|
| `shell` | The device |
",
    ),
    (
        "docs/architecture.md",
        "# Architecture

## The code, by area

| Area | May use |
|---|---|
| `shell` | None |
| `workspaces` | `shell` |
| Each other area | `shell`, `workspaces` |

## Glossary

The documents assume that a developer knows these acronyms, and don't spell them out: API and CI. These names are written in capitals, and are no acronyms to spell out: MIT.
",
    ),
    (
        "docs/spec/README.md",
        "# Area specs\n\n## Specs\n\nNone yet.\n",
    ),
    ("docs/adr/0001-a-decision.md", ADR),
    (
        "contract/openapi.json",
        r##"{
  "paths": {
    "/v1/members": { "get": {} },
    "/v1/members/{id}": { "delete": {}, "parameters": [] },
    "/v1/workspaces": { "get": {}, "post": {} }
  },
  "components": {
    "schemas": {
      "Frame": { "oneOf": [{ "$ref": "#/components/schemas/Joined" }, { "$ref": "#/components/schemas/Left" }] },
      "Joined": { "properties": { "event": { "enum": ["member.joined"] } } },
      "Left": { "properties": { "event": { "const": "member.left" } } }
    }
  }
}
"##,
    ),
    (
        "contract/unused.json",
        r#"{
  "operations": [{ "operation": "POST /v1/workspaces", "reason": "No screen creates one." }],
  "frames": [{ "frame": "member.left", "reason": "The list is read again." }]
}
"#,
    ),
    (
        "README.md",
        "# A repository\n\n[The plan](docs/plan.md) of a client of an API, under MIT.\n",
    ),
    (
        "docs/operations/ci.md",
        "# CI\n\n## The checks\n\n| Check | Task | Enforces |\n|---|---|---|\n| The documents | `check-docs` | DOC-02 |\n",
    ),
    ("justfile", "# Checks the documents.\ncheck-docs:\n    true\n"),
];
