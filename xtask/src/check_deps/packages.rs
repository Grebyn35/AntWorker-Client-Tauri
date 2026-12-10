//! The window's packages of `check-deps`: each package of `package.json`'s `dependencies` is one
//! that the window's code imports, as [`check`] says (CODE-10).

use std::path::Path;

use serde_json::Value;

use crate::check_tests;
use crate::failure::Failure;
use crate::source::{self, Kind, Lang};
use crate::walk;

/// The window's packages.
const PACKAGE: &str = "package.json";

/// The directory of the window's code.
const WINDOW: &str = "src/";

/// The settings of the window's compiler. Vite's transform takes what an element of JSX imports
/// from the nearest file of this name above the element's file.
const TSCONFIG: &str = "tsconfig.json";

/// The value of `compilerOptions.jsx` of [`TSCONFIG`] under which Vite's transform, in the
/// window's build, makes each file that holds an element of JSX import [`JSX_RUNTIME`], whose
/// text names no `react`.
const REACT_JSX: &str = "react-jsx";

/// What Vite's transform, in the window's build, makes each file that holds an element of JSX
/// import under [`REACT_JSX`].
const JSX_RUNTIME: &str = "react/jsx-runtime";

/// The keys of [`TSCONFIG`] under which a file of the window's code takes settings from another
/// file, which the check doesn't read: `extends`, whose file's settings it takes, and
/// `references`, of which Vite's transform takes the settings of the one that includes the file.
const TSCONFIG_REFUSED: [&str; 2] = ["extends", "references"];

/// What the name of each file of Vite's settings starts with. Vite reads `vite.config.js` and
/// `vite.config.mjs`, where one is there, in place of [`check_tests::VITE_CONFIG`].
const VITE_CONFIG_START: &str = "vite.config.";

/// The names of Vite's settings of its transform: `oxc`, `esbuild`, which Vite turns into those
/// of `oxc`, and `tsconfig`, which names the settings of the compiler that the transform reads in
/// place of each file's nearest [`TSCONFIG`].
const VITE_REFUSED: [&str; 3] = ["oxc", "esbuild", "tsconfig"];

/// What the name of each of Vite's settings of JSX starts with, such as `jsx`, `jsxImportSource`
/// and `jsxInject`.
const VITE_JSX: &str = "jsx";

/// What the name of each pragma of JSX starts with: a comment, such as
/// `/** @jsxImportSource preact */`, that sets what a file's JSX imports.
const PRAGMA: &str = "@jsx";

/// The failures of [`PACKAGE`]'s `dependencies`, among `files`, the repository's files. It fails
/// on each file that it reads and can't read as text ([`walk::read`]): [`PACKAGE`], and, where its
/// `dependencies` are an object, the window's code: each file of [`WINDOW`] whose name ends with
/// `.ts`, `.tsx` or `.css` and that is no file of the window's tests
/// ([`check_tests::window_test`]), and [`TSCONFIG`] and [`check_tests::VITE_CONFIG`] where one of
/// those holds an element of JSX. It fails, too:
/// - where [`PACKAGE`] is no JSON, or its `dependencies` are no object, and on each package of
///   its `dependencies` that the window's code, of the files that it read, doesn't import: no
///   string ([`source::lex`]) of those files is the package's name, or starts with it and `/`,
///   where [`JSX_RUNTIME`] counts as such a string once one of those files holds an element of
///   JSX ([`source::Lexed::elements`]), since Vite's transform, in the window's build, makes each
///   file that holds one import it under the settings that [`jsx_settings`] lets pass;
/// - where one of those files holds an element of JSX: on each failure of [`jsx_settings`], and on
///   each comment ([`source::lex`]) of such a file that holds [`PRAGMA`] in any case, such as
///   `/** @jsxImportSource preact */`, since under it the file's JSX may import what the check
///   doesn't read.
pub fn check(root: &Path, files: &[String]) -> Vec<Failure> {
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
/// a file that holds an element of JSX, after adding to `failures` each failure of reading those
/// files, of the comments of such a file that hold [`PRAGMA`], and of [`jsx_settings`].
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
        if !lexed.elements.is_empty() {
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
        failures.extend(jsx_settings(root, files));
        strings.push(JSX_RUNTIME.to_owned());
    }
    strings
}

/// The failures of the settings that say what an element of JSX of the window's code imports,
/// which [`check`] reads where a file of that code holds one:
/// - where [`TSCONFIG`] is no JSON, where it has no `compilerOptions` whose `jsx` is the string
///   [`REACT_JSX`], where its `compilerOptions` have a `jsxImportSource`, and on each key of
///   [`TSCONFIG_REFUSED`] that its top level has;
/// - on each file of [`WINDOW`] named [`TSCONFIG`], whose settings Vite's transform takes in
///   place of the root's for the files under its directory;
/// - on each file directly in the repository's root whose name starts with
///   [`VITE_CONFIG_START`] and that is not [`check_tests::VITE_CONFIG`];
/// - where [`check_tests::VITE_CONFIG`] can't be read, and on each name and each string of its
///   code ([`source::lex`]) that is one of [`VITE_REFUSED`] or starts with [`VITE_JSX`],
///   wherever it stands, such as `oxc` and `jsx` of `oxc: { jsx: { importSource: 'preact' } }`.
fn jsx_settings(root: &Path, files: &[String]) -> Vec<Failure> {
    let mut failures = vite_settings(root, files);
    let unread = unread();
    failures.extend(
        files
            .iter()
            .filter(|path| path.starts_with(WINDOW) && walk::name(path) == TSCONFIG)
            .map(|path| {
                Failure::file(
                    path,
                    format!("settings of the compiler for the files under its directory, {unread}"),
                )
            }),
    );
    let settings: Value = match walk::read(root, TSCONFIG)
        .map(|text| serde_json::from_str(&text).map_err(|error| error.to_string()))
    {
        Ok(Ok(settings)) => settings,
        Ok(Err(error)) => {
            failures.push(Failure::file(TSCONFIG, format!("no JSON: {error}")));
            return failures;
        }
        Err(failure) => {
            failures.push(failure);
            return failures;
        }
    };
    for key in TSCONFIG_REFUSED {
        if settings.get(key).is_some() {
            failures.push(Failure::file(
                TSCONFIG,
                format!("`{key}`, under which a file takes settings of another file, {unread}"),
            ));
        }
    }
    let options = settings.get("compilerOptions");
    if options
        .and_then(|options| options.get("jsx"))
        .and_then(Value::as_str)
        != Some(REACT_JSX)
    {
        failures.push(Failure::file(
            TSCONFIG,
            format!("`compilerOptions` have no `\"jsx\": \"{REACT_JSX}\"`, under which the check counts each file of the window's code that holds an element of JSX as importing `{JSX_RUNTIME}` (CODE-10)"),
        ));
    }
    if options.is_some_and(|options| options.get("jsxImportSource").is_some()) {
        failures.push(Failure::file(
            TSCONFIG,
            format!(
                "`compilerOptions` have a `jsxImportSource`, which sets what JSX imports, {unread}"
            ),
        ));
    }
    failures
}

/// What a failure of [`jsx_settings`] says after what it is.
fn unread() -> String {
    format!(
        "which the check doesn't read: it counts each file of the window's code that holds an element of JSX as importing `{JSX_RUNTIME}` (CODE-10)"
    )
}

/// The failures of Vite's settings, as [`jsx_settings`] says.
fn vite_settings(root: &Path, files: &[String]) -> Vec<Failure> {
    let unread = unread();
    let mut failures: Vec<Failure> = files
        .iter()
        .filter(|path| {
            !path.contains('/')
                && path.starts_with(VITE_CONFIG_START)
                && *path != check_tests::VITE_CONFIG
        })
        .map(|path| {
            Failure::file(
                path,
                format!("settings of Vite, which may set what JSX imports, {unread}"),
            )
        })
        .collect();
    let text = match walk::read(root, check_tests::VITE_CONFIG) {
        Ok(text) => text,
        Err(failure) => {
            failures.push(failure);
            return failures;
        }
    };
    for token in source::lex(Lang::TypeScript, &text).tokens {
        let (Kind::Ident(name) | Kind::Str(name)) = &token.kind else {
            continue;
        };
        if VITE_REFUSED.contains(&name.as_str()) || name.starts_with(VITE_JSX) {
            failures.push(Failure::at(
                check_tests::VITE_CONFIG,
                token.line,
                format!("`{name}`, which may set what JSX imports, {unread}"),
            ));
        }
    }
    failures
}
