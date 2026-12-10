//! The tests of what `check-deps` reads of the window's JSX.

use super::named;
use crate::check_deps::check;
use crate::fixture::{Tree, assert_failures};

/// [`named`], whose window's `dependencies` add packages that a file of JSX and a stylesheet
/// import, whose `tsconfig.json` sets `"jsx": "react-jsx"`, and whose `vite.config.ts` sets
/// nothing of JSX.
fn with_jsx() -> Tree {
    let tree = named();
    tree.write(
        "package.json",
        r#"{ "dependencies": { "@tauri-apps/api": "2.0.0", "lit": "3.0.0", "react": "19.0.0", "react-aria-components": "1.0.0", "tailwindcss": "4.0.0" } }"#,
    )
    .write(
        "tsconfig.json",
        r#"{ "compilerOptions": { "strict": true, "jsx": "react-jsx" } }"#,
    )
    .write(
        "src/components/button.tsx",
        "import { Button } from 'react-aria-components';\nexport const b = <Button>it's</Button>;\n",
    )
    .write("src/components/styles.css", "@import \"tailwindcss\";\n")
    .write(
        "vite.config.ts",
        "import tailwindcss from '@tailwindcss/vite';\nexport default defineConfig({ plugins: [tailwindcss()], test: { environment: 'jsdom' } });\n",
    );
    tree
}

/// The failure of a package of the window's `dependencies` that no file of its code imports.
fn unimported(name: &str) -> String {
    format!(
        "package.json: `{name}` of `dependencies` is a package that no file of the window's code imports (CODE-10)"
    )
}

#[test]
fn code_10_a_package_that_a_file_of_jsx_or_a_stylesheet_imports_passes() {
    assert_failures(&check(with_jsx().root()), &[]);
}

#[test]
fn code_10_a_package_that_a_test_or_the_text_of_jsx_alone_names_fails() {
    let tree = with_jsx();
    tree.remove("src/components/button.tsx")
        .remove("src/components/styles.css")
        .remove("tsconfig.json")
        .write(
            "src/components/button.test.tsx",
            "import { Button } from 'react-aria-components';\nimport 'tailwindcss';\nconst a = <Button />;\n",
        );
    assert_failures(
        &check(tree.root()),
        &[
            &unimported("react"),
            &unimported("react-aria-components"),
            &unimported("tailwindcss"),
        ],
    );

    let tree = with_jsx();
    tree.write(
        "src/components/button.tsx",
        "export const b = <p>'react-aria-components' \"tailwindcss\"</p>;\n",
    )
    .write("src/components/styles.css", "/* \"tailwindcss\" */\n");
    assert_failures(
        &check(tree.root()),
        &[
            &unimported("react-aria-components"),
            &unimported("tailwindcss"),
        ],
    );
}

#[test]
fn code_10_settings_of_jsx_that_the_check_doesnt_read_fail() {
    let no_jsx = "tsconfig.json: `compilerOptions` have no `\"jsx\": \"react-jsx\"`, under which the check counts each file of the window's code that holds an element of JSX as importing `react/jsx-runtime` (CODE-10)";
    let source = format!(
        "tsconfig.json: `compilerOptions` have a `jsxImportSource`, which sets what JSX imports, {UNREAD}"
    );
    let source = source.as_str();
    for (settings, failures) in [
        (
            r#"{ "compilerOptions": { "strict": true } }"#,
            &[no_jsx][..],
        ),
        (r#"{ "compilerOptions": { "jsx": "preserve" } }"#, &[no_jsx]),
        (r#"{ "jsx": "react-jsx" }"#, &[no_jsx]),
        (
            r#"{ "compilerOptions": { "jsx": "react-jsx", "jsxImportSource": "preact" } }"#,
            &[source],
        ),
        (
            r#"{ "compilerOptions": { "jsx": "react", "jsxImportSource": "react" } }"#,
            &[no_jsx, source],
        ),
    ] {
        let tree = with_jsx();
        tree.write("tsconfig.json", settings);
        assert_failures(&check(tree.root()), failures);
    }

    let tree = with_jsx();
    tree.write("tsconfig.json", "{ // a comment\n}");
    let failures = check(tree.root());
    assert_eq!(failures.len(), 1, "{failures:?}");
    assert!(
        failures[0]
            .to_string()
            .starts_with("tsconfig.json: no JSON: "),
        "{failures:?}"
    );
    tree.remove("tsconfig.json");
    let failures = check(tree.root());
    assert_eq!(failures.len(), 1, "{failures:?}");
    assert!(
        failures[0].to_string().starts_with("tsconfig.json: "),
        "{failures:?}"
    );

    let tree = with_jsx();
    tree.remove("src/components/button.tsx")
        .write(
            "src/components/button.ts",
            "import { Button } from 'react-aria-components';\nimport 'react';\n",
        )
        .write(
            "tsconfig.json",
            r#"{ "compilerOptions": { "jsxImportSource": "preact" } }"#,
        );
    assert_failures(&check(tree.root()), &[]);
}

/// What a failure of a setting of JSX that the check doesn't read says after what it is.
const UNREAD: &str = "which the check doesn't read: it counts each file of the window's code that holds an element of JSX as importing `react/jsx-runtime` (CODE-10)";

#[test]
fn code_10_a_file_whose_name_ends_with_tsx_and_that_holds_no_element_of_jsx_imports_no_runtime() {
    let tree = with_jsx();
    tree.write(
        "src/components/button.tsx",
        "import { Button } from 'react-aria-components';\n// @jsxImportSource preact\nexport const b = Button;\nexport const less = (a: number, c: number) => a < c;\nexport const f = <T,>(x: T) => x;\n",
    )
    .write(
        "tsconfig.json",
        r#"{ "extends": "./base.json", "compilerOptions": { "jsxImportSource": "preact" } }"#,
    )
    .write("src/tsconfig.json", "{}")
    .write("vite.config.ts", "export default { oxc: { jsx: 'preserve' } };\n")
    .write("vite.config.js", "export default {};\n");

    assert_failures(&check(tree.root()), &[&unimported("react")]);

    tree.write(
        "src/components/button.tsx",
        "import { Button } from 'react-aria-components';\nexport const b = <></>;\n",
    );
    let failures = check(tree.root());
    assert!(
        !failures
            .iter()
            .any(|failure| failure.to_string() == unimported("react")),
        "{failures:?}"
    );
}

#[test]
fn code_10_settings_of_the_compiler_that_another_file_holds_fail() {
    for (key, settings) in [
        (
            "extends",
            r#"{ "extends": "./tsconfig.base.json", "compilerOptions": { "jsx": "react-jsx" } }"#,
        ),
        (
            "references",
            r#"{ "compilerOptions": { "jsx": "react-jsx" }, "references": [{ "path": "./tsconfig.app.json" }] }"#,
        ),
    ] {
        let tree = with_jsx();
        tree.write("tsconfig.json", settings);
        assert_failures(
            &check(tree.root()),
            &[&format!(
                "tsconfig.json: `{key}`, under which a file takes settings of another file, {UNREAD}"
            )],
        );
    }

    let tree = with_jsx();
    tree.write("src/components/tsconfig.json", "{}")
        .write("src/tsconfig.json", "{}")
        .write("tests/window/tsconfig.json", "{}")
        .write("src/tsconfig.json.bak", "{}");
    let nested = |path: &str| {
        format!("{path}: settings of the compiler for the files under its directory, {UNREAD}")
    };
    assert_failures(
        &check(tree.root()),
        &[
            &nested("src/components/tsconfig.json"),
            &nested("src/tsconfig.json"),
        ],
    );
}

#[test]
fn code_10_settings_of_vites_transform_fail() {
    let tree = with_jsx();
    tree.write(
        "vite.config.ts",
        "export default defineConfig({\n  oxc: { jsx: { importSource: 'preact' } },\n  esbuild: { jsxImportSource: 'preact', jsxInject: `import React from 'react'` },\n  tsconfig: './tsconfig.app.json',\n  build: { rolldownOptions: { transform: { 'jsx': 'react' } } },\n  ['oxc']: {},\n  test: { environment: 'jsdom', jsxy: 1 },\n});\n",
    )
    .write("vite.config.mjs", "export default {};\n")
    .write("vite.config.cts", "export default {};\n")
    .write("tools/vite.config.js", "export default {};\n");
    let name = |line: usize, name: &str| {
        format!("vite.config.ts:{line}: `{name}`, which may set what JSX imports, {UNREAD}")
    };
    let file =
        |path: &str| format!("{path}: settings of Vite, which may set what JSX imports, {UNREAD}");
    assert_failures(
        &check(tree.root()),
        &[
            &name(2, "oxc"),
            &name(2, "jsx"),
            &name(3, "esbuild"),
            &name(3, "jsxImportSource"),
            &name(3, "jsxInject"),
            &name(4, "tsconfig"),
            &name(5, "jsx"),
            &name(6, "oxc"),
            &name(7, "jsxy"),
            &file("vite.config.cts"),
            &file("vite.config.mjs"),
        ],
    );

    tree.remove("vite.config.ts");
    let failures = check(tree.root());
    assert!(
        failures
            .iter()
            .any(|failure| failure.to_string().starts_with("vite.config.ts: ")),
        "{failures:?}"
    );
}

#[test]
fn code_10_a_pragma_of_jsx_in_a_file_of_the_windows_code_fails() {
    let tree = with_jsx();
    tree.write(
        "src/components/button.tsx",
        "/** @jsxImportSource preact */\nimport { Button } from 'react-aria-components';\n// @JSXRuntime classic\nexport const b = <Button>{/* @jsx h */}</Button>;\n",
    )
    .write(
        "src/components/button.test.tsx",
        "/** @jsxImportSource preact */\nconst a = <p />;\n",
    );
    let pragma = "a comment that holds `@jsx`, which may set what the file's JSX imports, which the check doesn't read: it counts the file as importing `react/jsx-runtime` (CODE-10)";
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src/components/button.tsx:1: {pragma}"),
            &format!("src/components/button.tsx:3: {pragma}"),
            &format!("src/components/button.tsx:4: {pragma}"),
        ],
    );
}
