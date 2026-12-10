//! `check-tests`: the map from the behaviors and the rules to the tests (DOC-09).

use std::path::Path;

use crate::failure::Failure;
use crate::repo::{specs, standards};
use crate::source::{self, Kind, Lang, Token};
use crate::walk;

/// The directories whose `*.rs` files hold the shell's tests, the app tests and the checks' tests.
const RUST_DIRS: [&str; 3] = ["src-tauri/", "tests/", "xtask/"];

/// The directory of the checks, whose tests may prove a rule that a task of CI checks.
const XTASK: &str = "xtask/";

/// The directory whose files hold the window's tests ([`window_test`]).
const WINDOW_DIR: &str = "src/";

/// What the name of a file of the window's tests ends with before its extension.
const WINDOW_TEST: &str = ".test";

/// The extensions of the files of the window's tests.
const WINDOW_EXTENSIONS: [&str; 2] = ["ts", "tsx"];

/// The settings of the window's build and of its tests, whose `include` the check reads
/// ([`window_place`]).
pub const VITE_CONFIG: &str = "vite.config.ts";

/// The names that the check refuses wherever they stand in the code of [`VITE_CONFIG`]: settings
/// whose values it doesn't read.
const VITE_CONFIG_REFUSED: [&str; 6] = [
    "exclude",
    "dir",
    "root",
    "projects",
    "typecheck",
    "includeSource",
];

/// The start of the names of the files directly in the repository's root that the check refuses:
/// settings of vitest that it doesn't read.
const VITEST_CONFIG: &str = "vitest.config.";

/// The names that may stand between a test's attributes and its `fn`.
const QUALIFIERS: [&str; 9] = [
    "pub", "crate", "super", "self", "in", "async", "const", "unsafe", "extern",
];

/// The names of the calls that are window tests.
const WINDOW_TESTS: [&str; 2] = ["test", "it"];

/// A test, by its name, as [`read_tests`] reads it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Test {
    pub name: String,
    pub path: String,
    pub line: usize,
}

/// The tests among `files`, read from their source text:
/// - in a file whose name ends with `.rs` under one of [`RUST_DIRS`], each `fn` whose
///   attributes include one whose path is `test` or ends with `::test`, such as `#[test]` or
///   `#[tokio::test(start_paused = true)]`, where only attributes, comments and names of
///   [`QUALIFIERS`] (and the parentheses and strings among them) stand between the attributes
///   and the `fn`;
/// - in a file of the window's tests ([`window_test`]), the first argument of each call of one
///   of [`WINDOW_TESTS`] that follows no `.` and no `function`.
///
/// # Errors
///
/// Each failure is that of a file that can't be read, of a call of one of [`WINDOW_TESTS`] whose
/// first argument is no string or a template literal with a `${`, and of each `test.` or `it.`
/// that a name follows, such as `test.each` or `it.skip`, whose tests the check doesn't read.
pub fn read_tests(root: &Path, files: &[String]) -> (Vec<Test>, Vec<Failure>) {
    let mut tests = Vec::new();
    let mut failures = Vec::new();
    for path in files {
        let rust = path.ends_with(".rs") && RUST_DIRS.iter().any(|dir| path.starts_with(dir));
        let window = window_test(path);
        if !rust && window.is_none() {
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
            for found in window_tests(&tokens) {
                match found {
                    Ok((name, line)) => tests.push(Test {
                        name,
                        path: path.clone(),
                        line,
                    }),
                    Err((line, message)) => failures.push(Failure::at(path, line, message)),
                }
            }
        } else {
            let tokens = source::lex(Lang::Rust, &text).tokens;
            tests.extend(rust_tests(&tokens).into_iter().map(|(name, line)| Test {
                name,
                path: path.clone(),
                line,
            }));
        }
    }
    (tests, failures)
}

/// The kind of the file at `path` ([`Lang::of`]) where it is a file of the window's tests: a
/// file under [`WINDOW_DIR`] whose name ends with [`WINDOW_TEST`], `.` and one of
/// [`WINDOW_EXTENSIONS`], such as `src/shell/logger.test.ts`.
pub fn window_test(path: &str) -> Option<Lang> {
    let named = WINDOW_EXTENSIONS
        .iter()
        .any(|extension| path.ends_with(&format!("{WINDOW_TEST}.{extension}")));
    Lang::of(path).filter(|_| named && path.starts_with(WINDOW_DIR))
}

/// The name and the line of each test of Rust among `tokens`.
fn rust_tests(tokens: &[Token]) -> Vec<(String, usize)> {
    let mut found = Vec::new();
    let mut is_test = false;
    let mut at = 0;
    while at < tokens.len() {
        let token = &tokens[at];
        if token.is_punct('#') && tokens.get(at + 1).is_some_and(|next| next.is_punct('[')) {
            let path: Vec<&str> = tokens[at + 2..]
                .iter()
                .take_while(|token| matches!(token.kind, Kind::Ident(_)) || token.is_punct(':'))
                .filter_map(|token| match &token.kind {
                    Kind::Ident(name) => Some(name.as_str()),
                    _ => None,
                })
                .collect();
            is_test |= path.last() == Some(&"test");
            at = closing_bracket(tokens, at + 1);
            continue;
        }
        if token.is_punct('#') && tokens.get(at + 1).is_some_and(|next| next.is_punct('!')) {
            at = closing_bracket(tokens, at + 2);
            is_test = false;
            continue;
        }
        match &token.kind {
            Kind::Ident(name) if name == "fn" => {
                if let Some(Kind::Ident(test)) = tokens.get(at + 1).map(|next| &next.kind)
                    && is_test
                {
                    found.push((test.clone(), token.line));
                }
                is_test = false;
            }
            Kind::Ident(name) if QUALIFIERS.contains(&name.as_str()) => {}
            Kind::Punct('(' | ')') | Kind::Str(_) => {}
            _ => is_test = false,
        }
        at += 1;
    }
    found
}

/// The index after the `]` that closes the `[` at `open`.
fn closing_bracket(tokens: &[Token], open: usize) -> usize {
    let mut depth = 0usize;
    for (at, token) in tokens.iter().enumerate().skip(open) {
        if token.is_punct('[') {
            depth += 1;
        } else if token.is_punct(']') {
            depth = depth.saturating_sub(1);
            if depth == 0 {
                return at + 1;
            }
        }
    }
    tokens.len()
}

type WindowTest = Result<(String, usize), (usize, String)>;

/// The name and the line of each window test among `tokens`, or why the check can't read one.
fn window_tests(tokens: &[Token]) -> Vec<WindowTest> {
    let mut found = Vec::new();
    for (at, token) in tokens.iter().enumerate() {
        let Kind::Ident(name) = &token.kind else {
            continue;
        };
        if !WINDOW_TESTS.contains(&name.as_str()) {
            continue;
        }
        let before = at.checked_sub(1).map(|before| &tokens[before]);
        if before.is_some_and(|before| before.is_punct('.') || before.is_ident("function")) {
            continue;
        }
        match tokens.get(at + 1) {
            Some(next) if next.is_punct('(') => match tokens.get(at + 2).map(|first| &first.kind) {
                Some(Kind::Str(test)) => found.push(Ok((test.clone(), token.line))),
                _ => found.push(Err((
                    token.line,
                    format!(
                        "a test whose name is no string: the check reads `{name}('name', ...)`"
                    ),
                ))),
            },
            Some(next)
                if next.is_punct('.')
                    && tokens
                        .get(at + 2)
                        .is_some_and(|member| matches!(member.kind, Kind::Ident(_))) =>
            {
                found.push(Err((token.line, format!("`{name}.` makes tests that the check doesn't read: write each as `{name}('name', ...)`"))));
            }
            _ => {}
        }
    }
    found
}

/// Fails where [`walk::files`] fails, with that failure alone. Otherwise it fails with each
/// failure of reading the rules ([`standards::read`]), the specs ([`specs::read`]) and their
/// behaviors ([`specs::Spec::behaviors`]), the tests ([`read_tests`]) and the place of the
/// window's tests ([`window_place`]), and:
/// - on each test whose name starts with no behavior's test prefix ([`specs::prefix_of`]) and with
///   no rule's ID in that form, such as `doc_09_`;
/// - on each behavior that no test's name starts with the test prefix of;
/// - on each rule whose `Check` line names `test` ([`standards::Rule::names`]), and that no test's
///   name starts with the ID of, in that form;
/// - on each test whose name starts with the ID of a rule, in that form, whose `Check` line names
///   no `test`, unless the test is in a file under [`XTASK`] and the line names a task of CI
///   ([`standards::Rule::names_ci`]).
pub fn check(root: &Path) -> Vec<Failure> {
    let files = match walk::files(root) {
        Ok(files) => files,
        Err(failure) => return vec![failure],
    };
    let mut failures = Vec::new();
    let mut prefixes: Vec<String> = Vec::new();
    let (standards, read) = standards::read(root);
    failures.extend(read);
    prefixes.extend(
        standards
            .rules
            .iter()
            .map(|rule| specs::prefix_of(&rule.id)),
    );
    let (specs, read) = specs::read(root, &files);
    failures.extend(read);
    let mut behaviors = Vec::new();
    for spec in &specs {
        let (found, read) = spec.behaviors();
        failures.extend(read);
        behaviors.extend(
            found
                .into_iter()
                .map(|behavior| (spec.path.clone(), behavior)),
        );
    }
    prefixes.extend(behaviors.iter().map(|(_, behavior)| behavior.prefix()));
    let (tests, read) = read_tests(root, &files);
    failures.extend(read);
    failures.extend(window_place(root, &files));
    for test in &tests {
        if !prefixes.iter().any(|prefix| test.name.starts_with(prefix)) {
            failures.push(Failure::at(
                &test.path,
                test.line,
                format!("the test `{}` starts with no behavior's test prefix and with no rule's ID in that form (DOC-09)", test.name),
            ));
        }
    }
    failures.extend(rules(&standards.rules, &tests));
    for (path, behavior) in &behaviors {
        let prefix = behavior.prefix();
        if !tests.iter().any(|test| test.name.starts_with(&prefix)) {
            failures.push(Failure::at(
                path,
                behavior.line,
                format!(
                    "{} has no test whose name starts with `{prefix}` (DOC-09)",
                    behavior.id
                ),
            ));
        }
    }
    failures
}

/// The failures of the settings of the window's tests, read from the code of [`VITE_CONFIG`]
/// ([`source::lex`]) and from the names of the files directly in the repository's root:
/// - where [`VITE_CONFIG`] can't be read, or holds no name `include`;
/// - on each name `include` but the first that `:`, `[`, the string `src/**/*.test.{ts,tsx}` and
///   `]` follow, which is [`WINDOW_DIR`], `**/*`, [`WINDOW_TEST`], `.` and [`WINDOW_EXTENSIONS`]
///   between `{` and `}`, with `,` between them;
/// - on each name of [`VITE_CONFIG_REFUSED`];
/// - on each file directly in the repository's root whose name starts with [`VITEST_CONFIG`].
fn window_place(root: &Path, files: &[String]) -> Vec<Failure> {
    let include = format!(
        "{WINDOW_DIR}**/*{WINDOW_TEST}.{{{}}}",
        WINDOW_EXTENSIONS.join(",")
    );
    let place = format!(
        "the check reads the window's tests in {WINDOW_DIR}, by one `include: ['{include}']` in {VITE_CONFIG} (DOC-09)"
    );
    let mut failures: Vec<Failure> = files
        .iter()
        .filter(|path| path.starts_with(VITEST_CONFIG))
        .map(|path| {
            Failure::file(
                path,
                format!("settings of vitest that the check doesn't read: {place}"),
            )
        })
        .collect();
    let text = match walk::read(root, VITE_CONFIG) {
        Ok(text) => text,
        Err(failure) => {
            failures.push(failure);
            return failures;
        }
    };
    let tokens = source::lex(Lang::TypeScript, &text).tokens;
    let mut named = false;
    let mut read = false;
    for (at, token) in tokens.iter().enumerate() {
        let Kind::Ident(name) = &token.kind else {
            continue;
        };
        if VITE_CONFIG_REFUSED.contains(&name.as_str()) {
            failures.push(Failure::at(
                VITE_CONFIG,
                token.line,
                format!("`{name}`, which the check doesn't read: {place}"),
            ));
        }
        if name != "include" {
            continue;
        }
        named = true;
        let after = |ahead: usize| tokens.get(at + ahead).map(|next| &next.kind);
        let exact = after(1) == Some(&Kind::Punct(':'))
            && after(2) == Some(&Kind::Punct('['))
            && after(3) == Some(&Kind::Str(include.clone()))
            && after(4) == Some(&Kind::Punct(']'));
        if exact && !read {
            read = true;
        } else {
            failures.push(Failure::at(
                VITE_CONFIG,
                token.line,
                format!("an `include` that the check doesn't read: {place}"),
            ));
        }
    }
    if !named {
        failures.push(Failure::file(
            VITE_CONFIG,
            format!("holds no `include`: {place}"),
        ));
    }
    failures
}

/// The failures of `rules` against `tests` that [`check`] names: a rule whose `Check` line names
/// `test` and has no test, and a test of a rule whose `Check` line names none.
fn rules(rules: &[standards::Rule], tests: &[Test]) -> Vec<Failure> {
    let mut failures = Vec::new();
    for rule in rules {
        let prefix = specs::prefix_of(&rule.id);
        let named: Vec<&Test> = tests
            .iter()
            .filter(|test| test.name.starts_with(&prefix))
            .collect();
        if rule.names("test") {
            if named.is_empty() {
                failures.push(Failure::at(
                    &rule.path,
                    rule.line,
                    format!(
                        "{}'s Check names `test`, and no test's name starts with `{prefix}` (DOC-09)",
                        rule.id
                    ),
                ));
            }
            continue;
        }
        for test in named {
            if !(test.path.starts_with(XTASK) && rule.names_ci()) {
                failures.push(Failure::at(
                    &test.path,
                    test.line,
                    format!(
                        "the test `{}` proves {}, whose Check names no `test`: only a test of {XTASK} proves a rule whose Check names a task of CI (DOC-09)",
                        test.name, rule.id
                    ),
                ));
            }
        }
    }
    failures
}

#[cfg(test)]
mod tests;
