//! The uses between areas, as the imports of the window's files and the paths of the shell's
//! files write them.

use std::path::Path;

use super::{MayUse, SHELL, SHELL_TESTS, WINDOW, WINDOW_FILE};
use crate::failure::Failure;
use crate::source::{self, Kind, Lang, Token};
use crate::types;
use crate::walk;

/// The one file of the window that may import a package of Tauri's (ARCH-01).
const BRIDGE: &str = "src/shell/bridge.ts";

/// The directory of what the window tests share.
const WINDOW_TESTS: &str = "tests/window/";

/// What the names of Tauri's packages for the window start with.
const TAURI_PACKAGES: &str = "@tauri-apps/";

/// Reads each file of `files` whose name ends with `.ts` or `.tsx` under [`WINDOW`] or directly in or
/// under [`WINDOW_TESTS`], as its kind of [`Lang`] reads it ([`Lang::of`]), and each whose name ends with `.rs` under [`SHELL`] or
/// [`SHELL_TESTS`], and fails:
/// - on each of them that can't be read as text ([`walk::read`]);
/// - (ARCH-01) on each import of a file of [`WINDOW`] but [`BRIDGE`] whose specifier starts with
///   [`TAURI_PACKAGES`];
/// - (ARCH-10) on each relative import of the window's composition file, [`WINDOW`]
///   [`WINDOW_FILE`], that is not `./<area>` or `./<area>/index`, nor `./contract` or
///   `./contract/index`, which reach the directory of [`types::TYPESCRIPT_DIR`], the types that
///   are made from the copy of the contract; on each relative import of a
///   file of `src/<area>/` that leads into the directory `src/<other>/` of another, and of a file of
///   [`WINDOW_TESTS`] that leads into the directory `src/<other>/` of any, other than to
///   `src/<other>` or `src/<other>/index`, but on none of a file of [`WINDOW_TESTS`] to a name with
///   `.css` in it, a stylesheet; and on each `pub mod`, or `pub(...) mod`, in an area's
///   index file of the shell, `src-tauri/src/<area>/mod.rs`, so that the compiler refuses code
///   outside the area that names a module of it;
/// - (ARCH-11) on each use, by a file of `src/<area>/`, `src-tauri/src/<area>/` or
///   `src-tauri/tests/<area>/`, of another area that the list doesn't let its area use: an
///   import of the window that leads into `src/<other>/`, or a path of Rust from the crate's root
///   whose next part is `<other>`;
/// - (ARCH-11) on each import of a file of `src/<area>/` that leads into `src/<dir>/`, where
///   `<dir>` is named for no area, as `../lib/index` does from `src/members/`, but for
///   [`types::TYPESCRIPT_DIR`], the types that are made from the copy of the contract, which
///   each area may import as it imports an area that it may use;
/// - on each `import(` of a file of [`WINDOW`] or of [`WINDOW_TESTS`] whose first argument is no string, and, in a file
///   of `src-tauri/src/<area>/` or `src-tauri/tests/<area>/`, on each path of Rust from the
///   crate's root whose next part is `{` or `*`, which the check can't read. In the other files
///   of [`SHELL`] and [`SHELL_TESTS`], such as `src-tauri/src/lib.rs` or the files of
///   `src-tauri/tests/support/`, the check reads no path of Rust.
///
/// An import is the string that follows `from` or `import`, or `import(`, where no `.` stands
/// before them; a template literal with no `${` is a string. A relative one starts with `./` or
/// `../`, and leads where it resolves to from its file's directory. A path of Rust is read from
/// the code, outside comments and strings, where no `::` stands before it, so that one in a
/// type's place, after a single `:`, is read. It is one from the crate's root where it starts
/// with `crate::`, or with `super::` as many times as the module that it stands in is deep
/// ([`depth`]).
pub fn check(root: &Path, files: &[String], areas: &[String], may_use: &MayUse) -> Vec<Failure> {
    let mut failures = Vec::new();
    for path in files {
        let tests = path.starts_with(WINDOW_TESTS);
        let window = Lang::of(path)
            .filter(|lang| (path.starts_with(WINDOW) || tests) && lang.is_typescript());
        let shell =
            (path.starts_with(SHELL) || path.starts_with(SHELL_TESTS)) && path.ends_with(".rs");
        if window.is_none() && !shell {
            continue;
        }
        let text = match walk::read(root, path) {
            Ok(text) => text,
            Err(failure) => {
                failures.push(failure);
                continue;
            }
        };
        if let Some(lang) = window {
            let tokens = source::lex(lang, &text).tokens;
            if tests {
                window_tests_file(path, &tokens, &mut failures);
            } else {
                window_file(root, path, &tokens, areas, may_use, &mut failures);
            }
        } else {
            let tokens = source::lex(Lang::Rust, &text).tokens;
            shell_file(path, &tokens, areas, may_use, &mut failures);
        }
    }
    failures
}

/// The area whose directory directly in `dir` holds the file at `path`, where it is one of `areas`.
fn area_of<'a>(path: &str, dir: &str, areas: &'a [String]) -> Option<&'a str> {
    let (first, _) = path.strip_prefix(dir)?.split_once('/')?;
    areas.iter().find(|area| *area == first).map(String::as_str)
}

/// The specifier and the line of each import among `tokens`, or, for an `import(` whose first
/// argument is no string, which the check can't read, the line of the `import`.
fn imports(tokens: &[Token]) -> Vec<Result<(String, usize), usize>> {
    let mut found = Vec::new();
    for (at, token) in tokens.iter().enumerate() {
        let after = |ahead: usize| tokens.get(at + ahead).map(|next| &next.kind);
        let follows_dot = at
            .checked_sub(1)
            .is_some_and(|before| tokens[before].is_punct('.'));
        if follows_dot || !(token.is_ident("from") || token.is_ident("import")) {
            continue;
        }
        match (after(1), after(2)) {
            (Some(Kind::Str(specifier)), _) => found.push(Ok((specifier.clone(), token.line))),
            (Some(Kind::Punct('(')), Some(Kind::Str(specifier))) if token.is_ident("import") => {
                found.push(Ok((specifier.clone(), token.line)));
            }
            (Some(Kind::Punct('(')), _) if token.is_ident("import") => found.push(Err(token.line)),
            _ => {}
        }
    }
    found
}

/// Fails on each import of a file of [`WINDOW_TESTS`] that reaches an area past its index file, and on
/// each that the check can't read.
fn window_tests_file(path: &str, tokens: &[Token], failures: &mut Vec<Failure>) {
    for import in imports(tokens) {
        let (specifier, line) = match import {
            Ok(import) => import,
            Err(line) => {
                failures.push(unread(path, line));
                continue;
            }
        };
        if !specifier.starts_with('.') || specifier.contains(".css") {
            continue;
        }
        let Some(target) = walk::resolve(walk::parent(path), &specifier) else {
            continue;
        };
        let parts: Vec<&str> = target.split('/').collect();
        if let [first, _, file, rest @ ..] = parts.as_slice()
            && format!("{first}/") == WINDOW
            && (*file != "index" || !rest.is_empty())
        {
            failures.push(past_the_index(path, line, &specifier, &target));
        }
    }
}

/// The failure of an `import(` on the line `line`, which names no string.
fn unread(path: &str, line: usize) -> Failure {
    Failure::at(
        path,
        line,
        "an `import(` whose first argument is no string, which the check can't read",
    )
}

/// The failure of the import of `specifier`, which reaches `target`, a file of an area but its index.
fn past_the_index(path: &str, line: usize, specifier: &str, target: &str) -> Failure {
    Failure::at(
        path,
        line,
        format!(
            "imports `{specifier}`, which reaches {target} past the area's index file (ARCH-10)"
        ),
    )
}

fn window_file(
    root: &Path,
    path: &str,
    tokens: &[Token],
    areas: &[String],
    may_use: &MayUse,
    failures: &mut Vec<Failure>,
) {
    let own = area_of(path, WINDOW, areas);
    let composition = path == format!("{WINDOW}{WINDOW_FILE}");
    for import in imports(tokens) {
        let (specifier, line) = match import {
            Ok(import) => import,
            Err(line) => {
                failures.push(unread(path, line));
                continue;
            }
        };
        if specifier.starts_with(TAURI_PACKAGES) && path != BRIDGE {
            failures.push(Failure::at(
                path,
                line,
                format!("imports `{specifier}`: the window reaches the shell through {BRIDGE} alone (ARCH-01)"),
            ));
        }
        if !(specifier.starts_with("./") || specifier.starts_with("../")) {
            continue;
        }
        if composition {
            let area = specifier
                .strip_prefix("./")
                .map(|rest| rest.strip_suffix("/index").unwrap_or(rest));
            let is_area = area.is_some_and(|area| {
                areas.iter().any(|known| known == area)
                    || format!("{WINDOW}{area}/") == types::TYPESCRIPT_DIR
            });
            if !is_area {
                failures.push(Failure::at(
                    path,
                    line,
                    format!("imports `{specifier}`: the composition file imports an area as `./<area>`, and the types as `./contract` (ARCH-10)"),
                ));
            }
            continue;
        }
        let Some(own) = own else { continue };
        let Some(target) = walk::resolve(walk::parent(path), &specifier) else {
            continue;
        };
        let parts: Vec<&str> = target.split('/').collect();
        let other = match parts.as_slice() {
            [first, other, ..] if format!("{first}/") == WINDOW && *other != own => *other,
            _ => continue,
        };
        if parts.len() == 2 && !root.join(&target).is_dir() {
            continue;
        }
        if !(parts.len() == 2 || (parts.len() == 3 && parts[2] == "index")) {
            failures.push(past_the_index(path, line, &specifier, &target));
        }
        if format!("{WINDOW}{other}/") == types::TYPESCRIPT_DIR {
            continue;
        }
        if let Some(refused) = refused_use(own, other, areas, may_use) {
            failures.push(Failure::at(path, line, refused));
        }
    }
}

/// Why the area `own` may not use `other`, where it may not: `other` is no area, or the list
/// doesn't let `own` use it.
fn refused_use(own: &str, other: &str, areas: &[String], may_use: &MayUse) -> Option<String> {
    if !areas.iter().any(|area| area == other) {
        Some(format!(
            "uses `{other}`, which is no area of the plan (ARCH-11)"
        ))
    } else if !may_use.allows(own, other) {
        Some(format!(
            "`{own}` uses `{other}`, which the list doesn't let it use (ARCH-11)"
        ))
    } else {
        None
    }
}

fn shell_file(
    path: &str,
    tokens: &[Token],
    areas: &[String],
    may_use: &MayUse,
    failures: &mut Vec<Failure>,
) {
    let (dir, own) = match (
        area_of(path, SHELL, areas),
        area_of(path, SHELL_TESTS, areas),
    ) {
        (Some(own), _) => (SHELL, own),
        (_, Some(own)) => (SHELL_TESTS, own),
        _ => return,
    };
    let module = path
        .strip_prefix(dir)
        .and_then(|rest| rest.strip_suffix(".rs"))
        .unwrap_or_default();
    let mut segments: Vec<&str> = module.split('/').collect();
    if segments.last() == Some(&"mod") {
        segments.pop();
    }
    if dir == SHELL && segments.len() == 1 {
        index_of_shell(path, tokens, failures);
    }
    let depths = depth(tokens, segments.len());
    for (at, token) in tokens.iter().enumerate() {
        let follows_path = at
            .checked_sub(2)
            .is_some_and(|before| is_path_sep(tokens, before));
        if follows_path {
            continue;
        }
        let mut next = at;
        let mut supers = 0usize;
        while tokens
            .get(next)
            .is_some_and(|token| token.is_ident("super"))
            && is_path_sep(tokens, next + 1)
        {
            supers += 1;
            next += 3;
        }
        let at_root = if token.is_ident("crate") && is_path_sep(tokens, at + 1) {
            next = at + 3;
            true
        } else {
            supers > 0 && supers == depths[at]
        };
        if !at_root {
            continue;
        }
        match tokens.get(next).map(|token| &token.kind) {
            Some(Kind::Ident(other)) if other != own => {
                if areas.iter().any(|area| area == other) && !may_use.allows(own, other) {
                    failures.push(Failure::at(
                        path,
                        token.line,
                        format!("`{own}` uses `{other}`, which the list doesn't let it use (ARCH-11)"),
                    ));
                }
            }
            Some(Kind::Punct('{' | '*')) => failures.push(Failure::at(
                path,
                token.line,
                "a path from the crate's root to `{` or `*`, which the check can't read: name each area as `crate::<area>`",
            )),
            _ => {}
        }
    }
}

/// How deep the module is that each of `tokens` stands in, in a file whose module is `file` deep:
/// `file` is the number of parts of the file's path under `src-tauri/src/` or `src-tauri/tests/`,
/// without `.rs` and without a last part `mod`, and each `mod <name> {` adds one up to the `}`
/// that closes its `{`.
fn depth(tokens: &[Token], file: usize) -> Vec<usize> {
    let mut braces = 0usize;
    let mut inline: Vec<usize> = Vec::new();
    let mut depths = Vec::with_capacity(tokens.len());
    for (at, token) in tokens.iter().enumerate() {
        if token.is_punct('{') {
            let module = at >= 2
                && tokens[at - 2].is_ident("mod")
                && matches!(tokens[at - 1].kind, Kind::Ident(_));
            if module {
                inline.push(braces);
            }
            braces += 1;
        } else if token.is_punct('}') {
            braces = braces.saturating_sub(1);
            if inline.last() == Some(&braces) {
                inline.pop();
            }
        }
        depths.push(file + inline.len());
    }
    depths
}

/// Whether the tokens at `at` are `::`.
fn is_path_sep(tokens: &[Token], at: usize) -> bool {
    tokens.get(at).is_some_and(|token| token.is_punct(':'))
        && tokens.get(at + 1).is_some_and(|token| token.is_punct(':'))
}

/// Fails on each `pub mod` and `pub(...) mod` of an area's index file of the shell.
fn index_of_shell(path: &str, tokens: &[Token], failures: &mut Vec<Failure>) {
    for (at, token) in tokens.iter().enumerate() {
        if !token.is_ident("pub") {
            continue;
        }
        let mut next = at + 1;
        if tokens.get(next).is_some_and(|token| token.is_punct('(')) {
            while tokens.get(next).is_some_and(|token| !token.is_punct(')')) {
                next += 1;
            }
            next += 1;
        }
        if tokens.get(next).is_some_and(|token| token.is_ident("mod")) {
            failures.push(Failure::at(
                path,
                token.line,
                "a public module in an area's index file, which lets code outside the area reach past it (ARCH-10)",
            ));
        }
    }
}
