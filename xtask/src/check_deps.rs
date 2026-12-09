//! `check-deps`: each dependency that a crate's manifest or `package.json` declares is used, and
//! each of the workspace's table is declared, as [`check`] says (CODE-10).

use std::path::Path;

use serde_json::Value;

use crate::check_tests;
use crate::failure::Failure;
use crate::source::{self, Kind, Lang, Token};
use crate::walk;

/// The workspace's manifest.
const WORKSPACE: &str = "Cargo.toml";

/// The workspace's table of dependencies, from which each crate takes its own.
const WORKSPACE_TABLE: &str = "workspace.dependencies";

/// The tables of a crate's manifest that declare its dependencies.
const TABLES: [&str; 3] = ["dependencies", "dev-dependencies", "build-dependencies"];

/// The build script of a crate, from its directory.
const BUILD: &str = "build.rs";

/// The window's packages.
const PACKAGE: &str = "package.json";

/// The directory of the window's code.
const WINDOW: &str = "src/";

/// The settings of the window's compiler, which say what a file of JSX imports.
const TSCONFIG: &str = "tsconfig.json";

/// The value of `compilerOptions.jsx` of [`TSCONFIG`] under which the compiler makes each file of
/// JSX import [`JSX_RUNTIME`], whose text names no `react`.
const REACT_JSX: &str = "react-jsx";

/// What the compiler makes each file of JSX import under [`REACT_JSX`].
const JSX_RUNTIME: &str = "react/jsx-runtime";

/// What the name of each pragma of JSX starts with: a comment, such as
/// `/** @jsxImportSource preact */`, that sets what a file's JSX imports.
const PRAGMA: &str = "@jsx";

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
/// `.rs` in the directory of a crate whose manifest it read, [`WORKSPACE`], [`PACKAGE`], and,
/// where [`PACKAGE`]'s `dependencies` are an object, the window's code: each file of [`WINDOW`]
/// whose name ends with `.ts`, `.tsx` or `.css` and that is no file of the window's tests
/// ([`check_tests::window_test`]), and [`TSCONFIG`] where the name of one of those ends with
/// `.tsx`. It fails, too, on each line of the manifests that [`declared`] fails on, and:
/// - on each dependency that a crate's manifest declares in a table of [`TABLES`], or in one of
///   a target that is read as one of them ([`target_table`]), whose name, with `_` for each `-`,
///   no Rust file of the crate's directory that it read names ([`names`]), or, for one of
///   `build-dependencies`, no [`BUILD`] of that directory;
/// - on each dependency of [`WORKSPACE`]'s table [`WORKSPACE_TABLE`] that no crate's manifest
///   declares in a table of [`TABLES`];
/// - where [`PACKAGE`] is no JSON, or its `dependencies` are no object, and on each package of
///   its `dependencies` that the window's code, of the files that it read, doesn't import: no
///   string ([`source::lex`]) of those files is the package's name, or starts with it and `/`,
///   where [`JSX_RUNTIME`] counts as such a string once the name of one of those files ends with
///   `.tsx`, since the compiler makes each such file import it under `"jsx": "react-jsx"`;
/// - where the name of a file of the window's code ends with `.tsx`: where [`TSCONFIG`] is no
///   JSON, where it has no `compilerOptions` whose `jsx` is the string [`REACT_JSX`], and where
///   its `compilerOptions` have a `jsxImportSource`, and on each comment ([`source::lex`]) of
///   such a file that holds [`PRAGMA`] in any case, such as `/** @jsxImportSource preact */`,
///   since under each of them a file's JSX may import what the check doesn't read.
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
    failures.extend(window(root, &files));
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
    for dependency in dependencies {
        taken.push(dependency.name.clone());
        let name = dependency.name.replace('-', "_");
        let for_build = dependency.kind == "build-dependencies";
        let named = code
            .iter()
            .any(|(path, tokens)| (!for_build || *path == build) && names(tokens, &name));
        if named {
            continue;
        }
        let place = if for_build {
            format!("{build} doesn't name `{name}`")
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

/// The failures of [`PACKAGE`]'s `dependencies`, as [`check`] says.
fn window(root: &Path, files: &[String]) -> Vec<Failure> {
    let package: Value = match walk::read(root, PACKAGE)
        .map(|text| serde_json::from_str(&text).map_err(|error| error.to_string()))
    {
        Ok(Ok(package)) => package,
        Ok(Err(error)) => return vec![Failure::file(PACKAGE, format!("no JSON: {error}"))],
        Err(failure) => return vec![failure],
    };
    let Some(dependencies) = package.get("dependencies").map(Value::as_object) else {
        return Vec::new();
    };
    let Some(dependencies) = dependencies else {
        return vec![Failure::file(PACKAGE, "`dependencies` is no object")];
    };
    let mut failures = Vec::new();
    let strings = window_strings(root, files, &mut failures);
    let unimported = dependencies
        .keys()
        .filter(|name| {
            !strings.iter().any(|text| {
                text == *name
                    || text
                        .strip_prefix(name.as_str())
                        .is_some_and(|rest| rest.starts_with('/'))
            })
        })
        .map(|name| {
            Failure::file(
                PACKAGE,
                format!(
                    "`{name}` of `dependencies` is a package that no file of the window's code imports (CODE-10)"
                ),
            )
        });
    failures.extend(unimported);
    failures
}

/// The strings of the window's code, as [`check`] reads them, with [`JSX_RUNTIME`] where it read
/// a file whose name ends with `.tsx`, after adding to `failures` each failure of reading those
/// files, of their comments that hold [`PRAGMA`], and of [`TSCONFIG`] ([`jsx_settings`]).
fn window_strings(root: &Path, files: &[String], failures: &mut Vec<Failure>) -> Vec<String> {
    let mut strings: Vec<String> = Vec::new();
    let mut jsx = false;
    for path in files.iter().filter(|path| path.starts_with(WINDOW)) {
        let read = |lang: &Lang| {
            *lang == Lang::Css || (lang.is_typescript() && check_tests::window_test(path).is_none())
        };
        let Some(lang) = Lang::of(path).filter(read) else {
            continue;
        };
        let lexed = match walk::read(root, path) {
            Ok(text) => source::lex(lang, &text),
            Err(failure) => {
                failures.push(failure);
                continue;
            }
        };
        if lang == Lang::Tsx {
            jsx = true;
            let pragmas = lexed
                .comments
                .iter()
                .filter(|comment| comment.text.to_lowercase().contains(PRAGMA));
            failures.extend(pragmas.map(|comment| {
                Failure::at(
                    path,
                    comment.line,
                    format!("a comment that holds `{PRAGMA}`, which may set what the file's JSX imports, which the check doesn't read: it counts the file as importing `{JSX_RUNTIME}` (CODE-10)"),
                )
            }));
        }
        strings.extend(
            lexed
                .tokens
                .into_iter()
                .filter_map(|token| match token.kind {
                    Kind::Str(text) => Some(text),
                    _ => None,
                }),
        );
    }
    if jsx {
        failures.extend(jsx_settings(root));
        strings.push(JSX_RUNTIME.to_owned());
    }
    strings
}

/// The failures of [`TSCONFIG`]'s settings of JSX, as [`check`] says.
fn jsx_settings(root: &Path) -> Vec<Failure> {
    let settings: Value = match walk::read(root, TSCONFIG)
        .map(|text| serde_json::from_str(&text).map_err(|error| error.to_string()))
    {
        Ok(Ok(settings)) => settings,
        Ok(Err(error)) => return vec![Failure::file(TSCONFIG, format!("no JSON: {error}"))],
        Err(failure) => return vec![failure],
    };
    let options = settings.get("compilerOptions");
    let mut failures = Vec::new();
    if options
        .and_then(|options| options.get("jsx"))
        .and_then(Value::as_str)
        != Some(REACT_JSX)
    {
        failures.push(Failure::file(
            TSCONFIG,
            format!("`compilerOptions` have no `\"jsx\": \"{REACT_JSX}\"`, under which the check counts each file of the window's code whose name ends with `.tsx` as importing `{JSX_RUNTIME}` (CODE-10)"),
        ));
    }
    if options.is_some_and(|options| options.get("jsxImportSource").is_some()) {
        failures.push(Failure::file(
            TSCONFIG,
            format!("`compilerOptions` have a `jsxImportSource`, which sets what JSX imports, which the check doesn't read: it counts each file of the window's code whose name ends with `.tsx` as importing `{JSX_RUNTIME}` (CODE-10)"),
        ));
    }
    failures
}

/// The dependencies that the tables of `tables` declare in `text`, the manifest at `path`, and a
/// failure for each line of them that the check doesn't read.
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
///   trimmed and each `"` and `'` at its ends is cut, and that is none of [`TABLES`] and
///   [`WORKSPACE_TABLE`], and no table of a target ([`target_table`]), such as
///   `[target.x86_64-pc-windows-msvc.dependencies]`, `["dependencies"]` or
///   `[dependencies.serde]`, whose dependencies the check doesn't read.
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
            let header = source::hash_comment_start(line)
                .map_or(line, |at| &line[..at])
                .trim();
            let name = header
                .strip_prefix("[[")
                .map_or_else(
                    || {
                        header
                            .strip_prefix('[')
                            .and_then(|rest| rest.strip_suffix(']'))
                    },
                    |rest| rest.strip_suffix("]]"),
                )
                .map(str::trim);
            let Some(name) = name.filter(|name| !name.contains(['[', ']'])) else {
                failures.push(Failure::at(
                    path,
                    number,
                    "a table's line that the check doesn't read: it reads `[name]` or `[[name]]`, with no `[` or `]` in the name, and after it nothing but a comment that a space or a tab stands before (CODE-10)",
                ));
                continue;
            };
            let known =
                TABLES.contains(&name) || name == WORKSPACE_TABLE || target_table(name).is_some();
            let of_dependencies = name.split('.').any(|part| {
                part.trim()
                    .trim_matches(|c| c == '"' || c == '\'')
                    .ends_with("dependencies")
            });
            if of_dependencies && !known {
                failures.push(Failure::at(
                    path,
                    number,
                    format!("the table [{name}], whose dependencies the check doesn't read: declare each in [dependencies], [dev-dependencies] or [build-dependencies] (CODE-10)"),
                ));
            }
            let kind = if tables.contains(&name) {
                Some(name)
            } else {
                target_table(name).filter(|kind| tables.contains(kind))
            };
            table = kind.map(|kind| (name.to_owned(), kind.to_owned()));
            continue;
        }
        let Some((table, kind)) = &table else {
            continue;
        };
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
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
