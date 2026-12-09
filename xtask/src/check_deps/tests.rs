use super::check;
use crate::fixture::{Tree, assert_failures};
use crate::walk;

/// The failure of a line that starts a table, which the check doesn't read.
const TABLE_LINE: &str = "a table's line that the check doesn't read: it reads `[name]` or `[[name]]`, with no `[` or `]` in the name, and after it nothing but a comment that a space or a tab stands before (CODE-10)";

/// A repository whose crate `app` and whose window name each dependency that they declare.
fn named() -> Tree {
    let tree = Tree::empty();
    tree.write(
        "Cargo.toml",
        "[workspace]\nmembers = [\"app\"]\n\n[workspace.dependencies]\n# A comment.\nserde_json = { version = \"1\" }\ntempfile = \"3\"\ntauri-build = \"2\"\n\n[workspace.lints.rust]\nunsafe_code = \"deny\"\n",
    )
    .write(
        "app/Cargo.toml",
        "[package]\nname = \"app\"\nedition.workspace = true\n\n[dependencies]\nserde_json = { workspace = true }\n\n[dev-dependencies]\ntempfile.workspace = true\n\n[build-dependencies]\ntauri-build = { workspace = true }\n",
    )
    .write("app/src/main.rs", "fn main() {\n    let _ = serde_json::json!(1);\n}\n")
    .write("app/tests/a.rs", "use tempfile;\n")
    .write("app/build.rs", "fn main() {\n    tauri_build::build();\n}\n")
    .write(
        "package.json",
        r#"{ "dependencies": { "@tauri-apps/api": "2.0.0", "lit": "3.0.0" }, "devDependencies": { "vite": "8.0.0" } }"#,
    )
    .write(
        "src/a.ts",
        "import { invoke } from '@tauri-apps/api/core';\nimport { html } from \"lit\";\n",
    );
    tree
}

#[test]
fn code_10_each_dependency_that_its_code_names_passes() {
    assert_failures(&check(named().root()), &[]);
}

#[test]
fn code_10_a_dependency_of_a_crate_that_no_code_names_fails_in_each_table() {
    let tree = named();
    tree.write(
        "app/src/main.rs",
        "// serde_json::json!\nfn main() {\n    let serde_json = 1;\n}\n",
    )
    .write("app/tests/a.rs", "const A: &str = \"tempfile::\";\n")
    .write("app/src/b.rs", "fn a() {\n    tauri_build::build();\n}\n")
    .write("app/build.rs", "fn main() {}\n");
    assert_failures(
        &check(tree.root()),
        &[
            "app/Cargo.toml:6: `serde_json` of [dependencies] is a dependency that no code names: no Rust file of app/ names `serde_json` (CODE-10)",
            "app/Cargo.toml:9: `tempfile` of [dev-dependencies] is a dependency that no code names: no Rust file of app/ names `tempfile` (CODE-10)",
            "app/Cargo.toml:12: `tauri-build` of [build-dependencies] is a dependency that no code names: app/build.rs doesn't name `tauri_build` (CODE-10)",
        ],
    );
}

#[test]
fn code_10_a_dependency_named_by_another_crate_only_fails() {
    let tree = named();
    tree.write(
        "other/Cargo.toml",
        "[package]\nname = \"other\"\n\n[dependencies]\nserde_json = { workspace = true }\n",
    )
    .write("other/src/lib.rs", "pub fn a() {}\n");
    assert_failures(
        &check(tree.root()),
        &[
            "other/Cargo.toml:5: `serde_json` of [dependencies] is a dependency that no code names: no Rust file of other/ names `serde_json` (CODE-10)",
        ],
    );
}

#[test]
fn code_10_a_dependency_of_the_workspace_that_no_crate_takes_fails() {
    let tree = named();
    tree.replace(
        "Cargo.toml",
        "tempfile = \"3\"\n",
        "tempfile = \"3\"\nbase64 = \"0.23\"\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "Cargo.toml:8: `base64` of [workspace.dependencies] is a dependency that no crate takes (CODE-10)",
        ],
    );
}

#[test]
fn code_10_a_package_that_no_file_of_the_windows_code_imports_fails() {
    let tree = named();
    tree.write(
        "src/a.ts",
        "import { invoke } from '@tauri-apps/api-other';\n",
    )
    .write("src/a.test.ts", "import { html } from 'lit';\n");
    assert_failures(
        &check(tree.root()),
        &[
            "package.json: `@tauri-apps/api` of `dependencies` is a package that no file of the window's code imports (CODE-10)",
            "package.json: `lit` of `dependencies` is a package that no file of the window's code imports (CODE-10)",
        ],
    );
}

#[test]
fn code_10_a_table_or_a_line_of_dependencies_that_the_check_doesnt_read_fails() {
    let tree = named();
    tree.replace(
        "app/Cargo.toml",
        "[build-dependencies]",
        "[target.x86_64-pc-windows-msvc.dependencies]\nwindows = \"0.1\"\n\n[dependencies.serde]\nversion = \"1\"\n\n[build-dependencies]",
    )
    .replace(
        "app/Cargo.toml",
        "serde_json = { workspace = true }\n",
        "serde_json = { workspace = true, features = [\n    \"std\",\n] }\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "app/Cargo.toml:7: a line of [dependencies] that declares no dependency that the check reads: one dependency to a line, `name = ...` (CODE-10)",
            "app/Cargo.toml:8: a line of [dependencies] that declares no dependency that the check reads: one dependency to a line, `name = ...` (CODE-10)",
            "app/Cargo.toml:13: the table [target.x86_64-pc-windows-msvc.dependencies], whose dependencies the check doesn't read: declare each in [dependencies], [dev-dependencies] or [build-dependencies] (CODE-10)",
            "app/Cargo.toml:16: the table [dependencies.serde], whose dependencies the check doesn't read: declare each in [dependencies], [dev-dependencies] or [build-dependencies] (CODE-10)",
        ],
    );
}

#[test]
fn code_10_a_dependency_of_a_targets_table_is_read_as_one_of_the_table_after_the_target() {
    let tree = named();
    tree.replace(
        "app/Cargo.toml",
        "[build-dependencies]",
        "[target.'cfg(windows)'.dependencies]\nwindows-registry = { workspace = true }\nlibc = \"0.2\"\n\n[target.\"cfg(unix)\".dev-dependencies]\nnix = \"0.29\"\n\n[target.'cfg(windows)'.build-dependencies]\nembed-resource = \"3\"\n\n[build-dependencies]",
    )
    .write(
        "app/src/system.rs",
        "#[cfg(windows)]\nfn a() {\n    let _ = windows_registry::CURRENT_USER;\n}\n",
    )
    .write("app/src/b.rs", "fn b() {\n    embed_resource::compile();\n}\n");
    assert_failures(
        &check(tree.root()),
        &[
            "app/Cargo.toml:13: `libc` of [target.'cfg(windows)'.dependencies] is a dependency that no code names: no Rust file of app/ names `libc` (CODE-10)",
            "app/Cargo.toml:16: `nix` of [target.\"cfg(unix)\".dev-dependencies] is a dependency that no code names: no Rust file of app/ names `nix` (CODE-10)",
            "app/Cargo.toml:19: `embed-resource` of [target.'cfg(windows)'.build-dependencies] is a dependency that no code names: app/build.rs doesn't name `embed_resource` (CODE-10)",
        ],
    );
}

#[test]
fn code_10_a_targets_table_of_another_form_fails() {
    let tree = named();
    tree.replace(
        "app/Cargo.toml",
        "[build-dependencies]",
        "[target.''.dependencies]\na = \"1\"\n\n[target.'cfg(a)\".dependencies]\nb = \"1\"\n\n[target.'cfg(a)'.dependencies.serde]\nversion = \"1\"\n\n[target . 'cfg(a)' . dependencies]\nc = \"1\"\n\n[target.'cfg(a)'.'dependencies']\nd = \"1\"\n\n[build-dependencies]",
    );
    let table = |name: &str| {
        format!(
            "the table [{name}], whose dependencies the check doesn't read: declare each in [dependencies], [dev-dependencies] or [build-dependencies] (CODE-10)"
        )
    };
    assert_failures(
        &check(tree.root()),
        &[
            &format!("app/Cargo.toml:11: {}", table("target.''.dependencies")),
            &format!(
                "app/Cargo.toml:14: {}",
                table("target.'cfg(a)\".dependencies")
            ),
            &format!(
                "app/Cargo.toml:17: {}",
                table("target.'cfg(a)'.dependencies.serde")
            ),
            &format!(
                "app/Cargo.toml:20: {}",
                table("target . 'cfg(a)' . dependencies")
            ),
            &format!(
                "app/Cargo.toml:23: {}",
                table("target.'cfg(a)'.'dependencies'")
            ),
        ],
    );
}

#[test]
fn code_10_a_table_whose_line_holds_a_comment_is_read() {
    let tree = named();
    tree.replace(
        "app/Cargo.toml",
        "[dependencies]\nserde_json = { workspace = true }\n",
        "[dependencies] # the crate's\nserde_json = { workspace = true }\nbase64 = \"0.23\"\n",
    )
    .replace(
        "app/Cargo.toml",
        "[dev-dependencies]",
        "\t[ dev-dependencies ]\t# with [brackets]",
    );
    tree.replace(
        "app/Cargo.toml",
        "tempfile.workspace = true\n",
        "tempfile.workspace = true\nonce_cell = \"1\"\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "app/Cargo.toml:7: `base64` of [dependencies] is a dependency that no code names: no Rust file of app/ names `base64` (CODE-10)",
            "app/Cargo.toml:11: `once_cell` of [dev-dependencies] is a dependency that no code names: no Rust file of app/ names `once_cell` (CODE-10)",
        ],
    );
}

#[test]
fn code_10_a_line_of_a_table_that_the_check_cannot_read_fails() {
    let tree = named();
    tree.replace(
        "app/Cargo.toml",
        "[build-dependencies]",
        "[dependencies]#no space\nbase64 = \"0.23\"\n\n[\"dependencies\"]\nonce_cell = \"1\"\n\n[ 'dev-dependencies' ]\n\n[dependencies\nlog = \"0.4\"\n\n[package] [dependencies]\n\n[build-dependencies]",
    );
    let table = |name: &str| {
        format!(
            "the table [{name}], whose dependencies the check doesn't read: declare each in [dependencies], [dev-dependencies] or [build-dependencies] (CODE-10)"
        )
    };
    assert_failures(
        &check(tree.root()),
        &[
            &format!("app/Cargo.toml:11: {TABLE_LINE}"),
            &format!("app/Cargo.toml:14: {}", table("\"dependencies\"")),
            &format!("app/Cargo.toml:17: {}", table("'dev-dependencies'")),
            &format!("app/Cargo.toml:19: {TABLE_LINE}"),
            &format!("app/Cargo.toml:22: {TABLE_LINE}"),
        ],
    );
}

#[test]
fn code_10_a_table_whose_name_keeps_a_bracket_fails() {
    let tree = named();
    tree.replace(
        "app/Cargo.toml",
        "[build-dependencies]",
        "[dependencies[]\nbase64 = \"0.23\"\n\n[]dependencies]\nonce_cell = \"1\"\n\n[[dependencies]\nlog = \"0.4\"\n\n[[test]]\nname = \"a\"\n\n[build-dependencies]",
    );
    assert_failures(
        &check(tree.root()),
        &[
            &format!("app/Cargo.toml:11: {TABLE_LINE}"),
            &format!("app/Cargo.toml:14: {TABLE_LINE}"),
            &format!("app/Cargo.toml:17: {TABLE_LINE}"),
        ],
    );
}

#[test]
fn code_10_a_file_of_code_that_cant_be_read_fails() {
    let tree = named();
    tree.write_bytes("app/src/b.rs", b"fn b() {}\n\xff\n")
        .write_bytes("src/b.ts", b"export const b = 1;\n\xff\n");
    let failures: Vec<String> = ["app/src/b.rs", "src/b.ts"]
        .iter()
        .map(|path| {
            walk::read(tree.root(), path)
                .expect_err("the file is no text")
                .to_string()
        })
        .collect();
    assert_failures(
        &check(tree.root()),
        &failures.iter().map(String::as_str).collect::<Vec<_>>(),
    );
}

#[test]
fn code_10_dependencies_of_the_window_that_are_no_object_fail() {
    let tree = named();
    tree.write("package.json", "{ \"dependencies\": [] }");
    assert_failures(
        &check(tree.root()),
        &["package.json: `dependencies` is no object"],
    );
}

/// [`named`], whose window's `dependencies` add packages that a file of JSX and a stylesheet
/// import, and whose `tsconfig.json` sets `"jsx": "react-jsx"`.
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
    .write("src/components/styles.css", "@import \"tailwindcss\";\n");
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
    let no_jsx = "tsconfig.json: `compilerOptions` have no `\"jsx\": \"react-jsx\"`, under which the check counts each file of the window's code whose name ends with `.tsx` as importing `react/jsx-runtime` (CODE-10)";
    let source = "tsconfig.json: `compilerOptions` have a `jsxImportSource`, which sets what JSX imports, which the check doesn't read: it counts each file of the window's code whose name ends with `.tsx` as importing `react/jsx-runtime` (CODE-10)";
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
