//! `check-pins`: the versions that the repository pins, of its toolchains and its packages
//! (CODE-01), and of what CI's workflows use.

use std::path::Path;

use serde_json::Value;

use crate::failure::Failure;
use crate::source::{self, Lang};
use crate::walk;

/// The file that pins the Rust toolchain.
const TOOLCHAIN: &str = "rust-toolchain.toml";

/// The workspace's manifest, which names the toolchain's version as the workspace's.
const MANIFEST: &str = "Cargo.toml";

/// The file that pins Node.js.
const NODE: &str = ".node-version";

/// The window's packages.
const PACKAGE: &str = "package.json";

/// The lists of `package.json` whose versions are pinned.
const DEPENDENCIES: [&str; 2] = ["dependencies", "devDependencies"];

/// The directory of CI's workflows.
const WORKFLOWS: &str = ".github/workflows";

/// The text that names an image of a runner that moves.
const MOVING: &str = "-latest";

/// Fails on each of [`TOOLCHAIN`], [`MANIFEST`], [`NODE`] and [`PACKAGE`] that is missing or
/// can't be read as text ([`walk::read`]), where the repository's files can't be found
/// ([`walk::files`]), and on each file of [`WORKFLOWS`] whose name ends with `.yml` or `.yaml`
/// that can't be read as text. It fails, too, where:
/// - [`TOOLCHAIN`] holds no one line `channel = "N.N.N"` (each `N` digits of ASCII), outside a
///   comment;
/// - [`MANIFEST`] holds no one line `rust-version = "N.N.N"`, outside a comment, or, where
///   [`TOOLCHAIN`] holds that line of `channel`, the two versions differ;
/// - [`NODE`] holds other than one line `N.N.N`;
/// - [`PACKAGE`] is no JSON, or, where [`NODE`] holds that line, its `engines.node` is no string
///   of the line's text;
/// - a list of [`DEPENDENCIES`] in [`PACKAGE`] is no object, or one of its versions is no string
///   `N.N.N`, or that and `-` and a suffix of letters and digits of ASCII, `.` and `-`;
/// - in a file of [`WORKFLOWS`] whose name ends with `.yml` or `.yaml`, a line whose text, after
///   its spaces and an optional `- `, starts with `uses:` has a value, without its comment and
///   its quotes, that neither starts with `./` nor is `owner/repo` or `owner/repo/path`, then `@`
///   and 40 digits of hexadecimal;
/// - such a file holds [`MOVING`] outside a comment ([`Lang::Hash`]).
pub fn check(root: &Path) -> Vec<Failure> {
    let mut failures = Vec::new();
    let channel = toolchain(root, &mut failures);
    rust_version(root, channel.as_deref(), &mut failures);
    let node = node(root, &mut failures);
    package(root, node.as_deref(), &mut failures);
    match walk::files(root) {
        Ok(files) => {
            for path in files.iter().filter(|path| {
                walk::parent(path) == WORKFLOWS
                    && (path.ends_with(".yml") || path.ends_with(".yaml"))
            }) {
                match walk::read(root, path) {
                    Ok(text) => workflow(path, &text, &mut failures),
                    Err(failure) => failures.push(failure),
                }
            }
        }
        Err(failure) => failures.push(failure),
    }
    failures
}

/// Whether `text` is digits, `.`, digits, `.` and digits, all of ASCII.
fn is_version(text: &str) -> bool {
    let parts: Vec<&str> = text.split('.').collect();
    parts.len() == 3
        && parts
            .iter()
            .all(|part| !part.is_empty() && part.chars().all(|c| c.is_ascii_digit()))
}

/// Each line of `text` that sets `key`, outside a comment ([`Lang::Hash`]): its number, and
/// what follows its `=`.
fn settings_of(text: &str, key: &str) -> Vec<(usize, String)> {
    let comments = source::lex(Lang::Hash, text).comments;
    let mut found = Vec::new();
    for (index, line) in text.lines().enumerate() {
        let code = comments
            .iter()
            .find(|comment| comment.line == index + 1)
            .map_or(line, |comment| &line[..line.len() - comment.text.len() - 1]);
        if let Some((name, value)) = code.split_once('=')
            && name.trim() == key
        {
            found.push((index + 1, value.trim().to_owned()));
        }
    }
    found
}

/// The version that `value` holds between quotes, where it is a full one.
fn quoted_version(value: &str) -> Option<&str> {
    value
        .strip_prefix('"')
        .and_then(|value| value.strip_suffix('"'))
        .filter(|version| is_version(version))
}

/// The version of the channel that [`TOOLCHAIN`] pins, where it pins one.
fn toolchain(root: &Path, failures: &mut Vec<Failure>) -> Option<String> {
    let text = match walk::read(root, TOOLCHAIN) {
        Ok(text) => text,
        Err(failure) => {
            failures.push(failure);
            return None;
        }
    };
    match settings_of(&text, "channel").as_slice() {
        [(line, value)] => {
            let version = quoted_version(value);
            if version.is_none() {
                failures.push(Failure::at(
                    TOOLCHAIN,
                    *line,
                    format!("the channel {value} is no full version \"N.N.N\" (CODE-01)"),
                ));
            }
            version.map(str::to_owned)
        }
        [] => {
            failures.push(Failure::file(
                TOOLCHAIN,
                "no line `channel = \"N.N.N\"` pins the Rust toolchain (CODE-01)",
            ));
            None
        }
        [_, (line, _), ..] => {
            failures.push(Failure::at(TOOLCHAIN, *line, "a second line of `channel`"));
            None
        }
    }
}

fn rust_version(root: &Path, channel: Option<&str>, failures: &mut Vec<Failure>) {
    let text = match walk::read(root, MANIFEST) {
        Ok(text) => text,
        Err(failure) => return failures.push(failure),
    };
    match settings_of(&text, "rust-version").as_slice() {
        [(line, value)] => match (quoted_version(value), channel) {
            (None, _) => failures.push(Failure::at(
                MANIFEST,
                *line,
                format!("the rust-version {value} is no full version \"N.N.N\" (CODE-01)"),
            )),
            (Some(version), Some(channel)) if version != channel => failures.push(Failure::at(
                MANIFEST,
                *line,
                format!("the rust-version is {version}, and {TOOLCHAIN} pins {channel} (CODE-01)"),
            )),
            _ => {}
        },
        [] => failures.push(Failure::file(
            MANIFEST,
            "no line `rust-version = \"N.N.N\"` names the toolchain's version (CODE-01)",
        )),
        [_, (line, _), ..] => failures.push(Failure::at(
            MANIFEST,
            *line,
            "a second line of `rust-version`",
        )),
    }
}

fn node(root: &Path, failures: &mut Vec<Failure>) -> Option<String> {
    let text = match walk::read(root, NODE) {
        Ok(text) => text,
        Err(failure) => {
            failures.push(failure);
            return None;
        }
    };
    let lines: Vec<&str> = text.lines().collect();
    match lines.as_slice() {
        [version] if is_version(version) => Some((*version).to_owned()),
        _ => {
            failures.push(Failure::file(
                NODE,
                "holds other than one line of a full version N.N.N (CODE-01)",
            ));
            None
        }
    }
}

fn package(root: &Path, node: Option<&str>, failures: &mut Vec<Failure>) {
    let text = match walk::read(root, PACKAGE) {
        Ok(text) => text,
        Err(failure) => return failures.push(failure),
    };
    let json: Value = match serde_json::from_str(&text) {
        Ok(json) => json,
        Err(error) => return failures.push(Failure::file(PACKAGE, format!("is no JSON: {error}"))),
    };
    let line_of = |needle: &str| {
        text.lines()
            .position(|line| line.contains(needle))
            .map_or(1, |at| at + 1)
    };
    let engine = json.pointer("/engines/node");
    if let Some(node) = node
        && engine.and_then(Value::as_str) != Some(node)
    {
        let shown = engine.map_or_else(|| "nothing".to_owned(), ToString::to_string);
        failures.push(Failure::at(
            PACKAGE,
            line_of("\"node\""),
            format!("engines.node is {shown}, and {NODE} pins {node} (CODE-01)"),
        ));
    }
    for list in DEPENDENCIES {
        let Some(packages) = json.get(list) else {
            continue;
        };
        let Some(packages) = packages.as_object() else {
            failures.push(Failure::at(
                PACKAGE,
                line_of(&format!("\"{list}\"")),
                format!("{list} is no object"),
            ));
            continue;
        };
        for (name, version) in packages {
            let exact = version.as_str().is_some_and(|version| {
                let (release, suffix) = version.split_once('-').unwrap_or((version, ""));
                is_version(release)
                    && (!version.contains('-')
                        || (!suffix.is_empty()
                            && suffix
                                .chars()
                                .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-')))
            });
            if !exact {
                failures.push(Failure::at(
                    PACKAGE,
                    line_of(&format!("\"{name}\"")),
                    format!("{name} is at {version}, which is no exact version (CODE-01)"),
                ));
            }
        }
    }
}

fn workflow(path: &str, text: &str, failures: &mut Vec<Failure>) {
    let comments = source::lex(Lang::Hash, text).comments;
    for (index, line) in text.lines().enumerate() {
        let number = index + 1;
        let code = comments
            .iter()
            .find(|comment| comment.line == number)
            .map_or(line, |comment| &line[..line.len() - comment.text.len() - 1]);
        if code.contains(MOVING) {
            failures.push(Failure::at(
                path,
                number,
                format!("`{MOVING}` names a runner's image that moves: name its version"),
            ));
        }
        let item = code.trim_start();
        let item = item.strip_prefix("- ").map_or(item, str::trim_start);
        let Some(value) = item.strip_prefix("uses:") else {
            continue;
        };
        let value = value.trim();
        let value = ['"', '\'']
            .iter()
            .find_map(|quote| {
                value
                    .strip_prefix(*quote)
                    .and_then(|inner| inner.strip_suffix(*quote))
            })
            .unwrap_or(value);
        if !value.starts_with("./") && !is_pinned_action(value) {
            failures.push(Failure::at(
                path,
                number,
                format!("`uses: {value}` is pinned to no commit: write owner/repo@ and the commit's 40 hexadecimal digits"),
            ));
        }
    }
}

/// Whether `value` is `owner/repo` or `owner/repo/path`, `@` and 40 digits of hexadecimal.
fn is_pinned_action(value: &str) -> bool {
    let Some((action, commit)) = value.split_once('@') else {
        return false;
    };
    let parts: Vec<&str> = action.split('/').collect();
    parts.len() >= 2
        && parts.iter().all(|part| !part.is_empty())
        && commit.len() == 40
        && commit.chars().all(|c| c.is_ascii_hexdigit())
}

#[cfg(test)]
mod tests;
