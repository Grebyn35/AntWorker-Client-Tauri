//! `check-deps`: each dependency that a crate's manifest declares, and each of the `dependencies`
//! of `package.json`, is used, and each of the workspace's table is declared, as [`check`] says
//! (CODE-10).

use std::path::Path;

use crate::failure::Failure;
use crate::source::{self, Lang, Token};
use crate::walk;

mod packages;

/// The workspace's manifest.
const WORKSPACE: &str = "Cargo.toml";

/// The workspace's table of dependencies, from which each crate takes its own.
const WORKSPACE_TABLE: &str = "workspace.dependencies";

/// The tables of a crate's manifest that declare its dependencies.
const TABLES: [&str; 3] = ["dependencies", "dev-dependencies", "build-dependencies"];

/// The build script of a crate, from its directory.
const BUILD: &str = "build.rs";

/// The directory of a crate that holds what its build script includes, from the crate's
/// directory, as `src-tauri/build/address.rs` is of `src-tauri/build.rs`.
const BUILD_DIR: &str = "build/";

/// A dependency that a table of a manifest declares.
struct Declared {
    /// The name that the table gives it.
    name: String,
    /// The table's name.
    table: String,
    /// The table of `tables` of [`declared`] that the table is read as: its own name, or, for a
    /// table of a target ([`target_table`]), the name after the target.
    kind: String,
    line: usize,
}

/// Fails where the repository's files can't be found ([`walk::files`]), with that failure alone,
/// and otherwise on each file that it reads and can't read as text ([`walk::read`]): each crate's
/// manifest, a file named `Cargo.toml` other than [`WORKSPACE`], each file whose name ends with
/// `.rs` in the directory of a crate whose manifest it read, and [`WORKSPACE`]. It fails, too, on
/// each line of the manifests that [`declared`] fails on, and:
/// - on each dependency that a crate's manifest declares in a table of [`TABLES`], or in one of
///   a target that is read as one of them ([`target_table`]), whose name, with `_` for each `-`,
///   no Rust file of the crate's directory that it read names ([`names`]), or, for one of
///   `build-dependencies`, neither the [`BUILD`] of that directory nor a file of its directory
///   [`BUILD_DIR`];
/// - on each dependency of [`WORKSPACE`]'s table [`WORKSPACE_TABLE`] that no crate's manifest
///   declares in a table of [`TABLES`], or in one of a target that is read as one of them;
/// - on each failure of the window's packages, as [`packages::check`] says.
pub fn check(root: &Path) -> Vec<Failure> {
    let files = match walk::files(root) {
        Ok(files) => files,
        Err(failure) => return vec![failure],
    };
    let mut failures = Vec::new();
    let mut taken: Vec<String> = Vec::new();
    for manifest in files
        .iter()
        .filter(|path| walk::name(path) == WORKSPACE && path.as_str() != WORKSPACE)
    {
        failures.extend(crate_dependencies(root, &files, manifest, &mut taken));
    }
    failures.extend(workspace(root, &taken));
    failures.extend(packages::check(root, &files));
    failures
}

/// The failures of the crate whose manifest is at `manifest`, as [`check`] says, after adding
/// the name of each dependency that it declares to `taken`.
fn crate_dependencies(
    root: &Path,
    files: &[String],
    manifest: &str,
    taken: &mut Vec<String>,
) -> Vec<Failure> {
    let dir = format!("{}/", walk::parent(manifest));
    let text = match walk::read(root, manifest) {
        Ok(text) => text,
        Err(failure) => return vec![failure],
    };
    let (dependencies, mut failures) = declared(manifest, &text, &TABLES);
    let mut code: Vec<(&str, Vec<Token>)> = Vec::new();
    for path in files
        .iter()
        .filter(|path| path.starts_with(&dir) && path.ends_with(".rs"))
    {
        match walk::read(root, path) {
            Ok(text) => code.push((path.as_str(), source::lex(Lang::Rust, &text).tokens)),
            Err(failure) => failures.push(failure),
        }
    }
    let build = format!("{dir}{BUILD}");
    let build_dir = format!("{dir}{BUILD_DIR}");
    for dependency in dependencies {
        taken.push(dependency.name.clone());
        let name = dependency.name.replace('-', "_");
        let for_build = dependency.kind == "build-dependencies";
        let named = code.iter().any(|(path, tokens)| {
            let of_build = *path == build || path.starts_with(&build_dir);
            (!for_build || of_build) && names(tokens, &name)
        });
        if named {
            continue;
        }
        let place = if for_build {
            format!("neither {build} nor a file of {build_dir} names `{name}`")
        } else {
            format!("no Rust file of {dir} names `{name}`")
        };
        failures.push(Failure::at(
            manifest,
            dependency.line,
            format!(
                "`{}` of [{}] is a dependency that no code names: {place} (CODE-10)",
                dependency.name, dependency.table
            ),
        ));
    }
    failures
}

/// The failures of [`WORKSPACE`]'s table [`WORKSPACE_TABLE`], of which no crate takes a
/// dependency that `taken` lacks.
fn workspace(root: &Path, taken: &[String]) -> Vec<Failure> {
    let text = match walk::read(root, WORKSPACE) {
        Ok(text) => text,
        Err(failure) => return vec![failure],
    };
    let (dependencies, mut failures) = declared(WORKSPACE, &text, &[WORKSPACE_TABLE]);
    for dependency in dependencies {
        if !taken.contains(&dependency.name) {
            failures.push(Failure::at(
                WORKSPACE,
                dependency.line,
                format!(
                    "`{}` of [{WORKSPACE_TABLE}] is a dependency that no crate takes (CODE-10)",
                    dependency.name
                ),
            ));
        }
    }
    failures
}

/// The dependencies that the tables of `tables` declare in `text`, the manifest at `path`, and a
/// failure for each line that the check fails on, as the list below says.
///
/// A line whose text, trimmed, starts with `[` starts a table, which goes on to the next such
/// line. Its header is the line's text before its comment, if it holds one, as
/// [`source::hash_comment_start`] finds it, trimmed. The table's name is the header without the
/// `[[` at its start and the `]]` at its end, where it starts with `[[`, and otherwise without the
/// one `[` at its start and the one `]` at its end, trimmed. In a table of `tables`, or in one of
/// a target that is read as one of them ([`target_table`]), each line
/// whose text, trimmed, is neither empty nor starts with `#` declares the dependency whose name
/// is its text up to its first `=` or `.`, trimmed: a name of letters and digits of ASCII, `-`
/// and `_`. The check fails:
/// - on a line of such a table whose name is no such name, such as a line that goes on from the
///   one before it;
/// - on a line that starts a table whose header doesn't end with `]`, such as
///   `[dependencies]# a comment`, where no space or tab stands before the `#`, or with `]]` where
///   it starts with `[[`, or whose table's name holds `[` or `]`, such as `[dependencies[]` or
///   `[]dependencies]`;
/// - on a table whose name holds a part, between `.`, that ends with `dependencies` once it is
///   trimmed and each `"` and `'` at its ends is cut ([`of_dependencies`]), and that is no table
///   of `tables`, and no table of a target that is read as one of them, whose dependencies the
///   check doesn't read: such as `[target.x86_64-pc-windows-msvc.dependencies]`,
///   `["dependencies"]` or `[dependencies.serde]` in a crate's manifest, `[workspace.dependencies]`
///   there too, and `[dependencies]` or `[target.'cfg(windows)'.dependencies]` in [`WORKSPACE`],
///   whose `tables` are [`WORKSPACE_TABLE`] alone;
/// - on a line outside a table of `tables`, and outside one of a target that is read as one of
///   them, whose text, trimmed, is neither empty nor starts with `#`, and that holds a key that
///   holds such a part ([`of_dependencies`]): a key is the text before an `=` of the line, from
///   the `{`, `,` or `=` before it, or from the line's start. Such are `dependencies.serde = "1"`
///   before the first table, `dependencies = { base64 = "0.23" }` under `[workspace]`, and
///   `'cfg(windows)' = { dependencies = { x = "1" } }` under `[target]`, which Cargo reads as
///   tables of dependencies.
///
/// A failure of the last two kinds names the tables of `tables` ([`table_names`]), in which the
/// check reads the dependencies that a manifest declares.
fn declared(path: &str, text: &str, tables: &[&str]) -> (Vec<Declared>, Vec<Failure>) {
    let mut dependencies = Vec::new();
    let mut failures = Vec::new();
    // The table that the line is in, with the table of `tables` that it is read as.
    let mut table: Option<(String, String)> = None;
    for (index, line) in text.lines().enumerate() {
        let number = index + 1;
        let trimmed = line.trim();
        if trimmed.starts_with('[') {
            table = None;
            let Some(name) = table_name(line) else {
                failures.push(Failure::at(
                    path,
                    number,
                    "a table's line that the check doesn't read: it reads `[name]` or `[[name]]`, with no `[` or `]` in the name, and after it nothing but a comment that a space or a tab stands before (CODE-10)",
                ));
                continue;
            };
            let kind = if tables.contains(&name) {
                Some(name)
            } else {
                target_table(name).filter(|kind| tables.contains(kind))
            };
            if of_dependencies(name) && kind.is_none() {
                failures.push(Failure::at(
                    path,
                    number,
                    format!("the table [{name}], whose dependencies the check doesn't read: declare each in {} (CODE-10)", table_names(tables)),
                ));
            }
            table = kind.map(|kind| (name.to_owned(), kind.to_owned()));
            continue;
        }
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let Some((table, kind)) = &table else {
            let mut keys = trimmed.match_indices('=').map(|(at, _)| {
                let before = &trimmed[..at];
                before
                    .rfind(['{', ',', '='])
                    .map_or(before, |from| &before[from + 1..])
            });
            if keys.any(of_dependencies) {
                failures.push(Failure::at(
                    path,
                    number,
                    format!("a key outside the tables whose dependencies the check reads, with a part that ends with `dependencies`: declare each dependency in {} (CODE-10)", table_names(tables)),
                ));
            }
            continue;
        };
        let name = trimmed.split(['=', '.']).next().unwrap_or_default().trim();
        let is_name = !name.is_empty()
            && name
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
        if is_name {
            dependencies.push(Declared {
                name: name.to_owned(),
                table: table.clone(),
                kind: kind.clone(),
                line: number,
            });
        } else {
            failures.push(Failure::at(
                path,
                number,
                format!("a line of [{table}] that declares no dependency that the check reads: one dependency to a line, `name = ...` (CODE-10)"),
            ));
        }
    }
    (dependencies, failures)
}

/// The names of `tables`, each between `[` and `]`, joined by `, ` and, before the last, ` or `:
/// `[dependencies], [dev-dependencies] or [build-dependencies]` for [`TABLES`].
fn table_names(tables: &[&str]) -> String {
    let names: Vec<String> = tables.iter().map(|table| format!("[{table}]")).collect();
    match names.split_last() {
        Some((last, rest)) if !rest.is_empty() => format!("{} or {last}", rest.join(", ")),
        _ => names.concat(),
    }
}

/// The name of the table that `line` starts, as [`declared`] reads it, or nothing where the line
/// is one that it fails on as a table's line that it doesn't read.
fn table_name(line: &str) -> Option<&str> {
    let header = source::hash_comment_start(line)
        .map_or(line, |at| &line[..at])
        .trim();
    header
        .strip_prefix("[[")
        .map_or_else(
            || {
                header
                    .strip_prefix('[')
                    .and_then(|rest| rest.strip_suffix(']'))
            },
            |rest| rest.strip_suffix("]]"),
        )
        .map(str::trim)
        .filter(|name| !name.contains(['[', ']']))
}

/// Whether `name`, a table's name or a line's key, holds a part, between `.`, that ends with
/// `dependencies` once it is trimmed and each `"` and `'` at its ends is cut.
fn of_dependencies(name: &str) -> bool {
    name.split('.').any(|part| {
        part.trim()
            .trim_matches(|c| c == '"' || c == '\'')
            .ends_with("dependencies")
    })
}

/// The table of [`TABLES`] that a table of a target is read as, where `name` is the name of such
/// a table: `target.`, then text between two `'` that holds no `'`, or between two `"` that holds
/// no `"`, then `.` and a table of [`TABLES`], such as `target.'cfg(windows)'.dependencies`,
/// which is read as `dependencies`.
fn target_table(name: &str) -> Option<&'static str> {
    let rest = name.strip_prefix("target.")?;
    TABLES.into_iter().find(|table| {
        rest.strip_suffix(table)
            .and_then(|target| target.strip_suffix('.'))
            .is_some_and(|target| {
                ['\'', '"'].into_iter().any(|quote| {
                    target
                        .strip_prefix(quote)
                        .and_then(|inner| inner.strip_suffix(quote))
                        .is_some_and(|inner| !inner.is_empty() && !inner.contains(quote))
                })
            })
    })
}

/// Whether `tokens` name the crate `name`: a name of it that `::` follows, or that `use` or
/// `crate` stands right before.
fn names(tokens: &[Token], name: &str) -> bool {
    tokens.iter().enumerate().any(|(at, token)| {
        if !token.is_ident(name) {
            return false;
        }
        let path = tokens.get(at + 1).is_some_and(|next| next.is_punct(':'))
            && tokens.get(at + 2).is_some_and(|next| next.is_punct(':'));
        let used = at
            .checked_sub(1)
            .and_then(|before| tokens.get(before))
            .is_some_and(|before| before.is_ident("use") || before.is_ident("crate"));
        path || used
    })
}

#[cfg(test)]
mod tests;
