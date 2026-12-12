use std::path::Path;

use super::check;
use crate::fixture::{Tree, assert_failures};

mod jsx;

/// The failure of a line that starts a table, which the check doesn't read.
const TABLE_LINE: &str = "a table's line that the check doesn't read: it reads `[name]` or `[[name]]`, with no `[` or `]` in the name, and after it nothing but a comment that a space or a tab stands before (CODE-10)";

/// The tables of a crate's manifest whose dependencies the check reads, as its failures name
/// them.
const CRATE_TABLES: &str = "[dependencies], [dev-dependencies] or [build-dependencies]";

/// The table of the root's manifest whose dependencies the check reads, as its failures name it.
const ROOT_TABLE: &str = "[workspace.dependencies]";

/// The failure of a key outside the tables whose dependencies the check reads, of a manifest whose
/// tables that the check reads are `tables`.
fn key_outside(tables: &str) -> String {
    format!(
        "a key outside the tables whose dependencies the check reads, with a part that ends with `dependencies`: declare each dependency in {tables} (CODE-10)"
    )
}

/// The failure of the table `name` of a manifest whose tables that the check reads are `tables`,
/// whose dependencies the check doesn't read.
fn unread_table_of(name: &str, tables: &str) -> String {
    format!(
        "the table [{name}], whose dependencies the check doesn't read: declare each in {tables} (CODE-10)"
    )
}

/// The failure of the table `name` of a crate's manifest, whose dependencies the check doesn't
/// read.
fn unread_table(name: &str) -> String {
    unread_table_of(name, CRATE_TABLES)
}

/// The failure of a package of the window's `dependencies` that no file of its code imports.
fn unimported(name: &str) -> String {
    format!(
        "package.json: `{name}` of `dependencies` is a package that no file of the window's code imports (CODE-10)"
    )
}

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
            "app/Cargo.toml:12: `tauri-build` of [build-dependencies] is a dependency that no code names: neither app/build.rs nor a file of app/build/ names `tauri_build` (CODE-10)",
        ],
    );
}

#[test]
fn code_10_a_build_dependency_that_a_file_of_the_build_scripts_directory_names_passes() {
    let tree = named();
    tree.write(
        "app/build.rs",
        "#[path = \"build/a.rs\"]\nmod a;\nfn main() {}\n",
    )
    .write(
        "app/build/a.rs",
        "pub fn a() {\n    tauri_build::build();\n}\n",
    );
    assert_failures(&check(tree.root()), &[]);
    tree.remove("app/build/a.rs").write(
        "app/builds/a.rs",
        "pub fn a() {\n    tauri_build::build();\n}\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "app/Cargo.toml:12: `tauri-build` of [build-dependencies] is a dependency that no code names: neither app/build.rs nor a file of app/build/ names `tauri_build` (CODE-10)",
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
fn code_10_a_dependency_of_the_workspace_that_a_crate_takes_in_a_targets_table_alone_passes() {
    let tree = named();
    tree.replace(
        "Cargo.toml",
        "tempfile = \"3\"\n",
        "tempfile = \"3\"\nwindows-registry = \"0.6\"\nobjc2-foundation = \"0.3\"\n",
    )
    .replace(
        "app/Cargo.toml",
        "[build-dependencies]",
        "[target.'cfg(windows)'.dependencies]\nwindows-registry = { workspace = true }\n\n[target.'cfg(target_os = \"macos\")'.dependencies]\nobjc2-foundation = { workspace = true }\n\n[build-dependencies]",
    )
    .write(
        "app/src/system.rs",
        "fn a() {\n    let _ = windows_registry::CURRENT_USER;\n    let _ = objc2_foundation::NSLocale::currentLocale();\n}\n",
    );
    assert_failures(&check(tree.root()), &[]);

    tree.replace(
        "app/Cargo.toml",
        "[target.'cfg(windows)'.dependencies]\nwindows-registry = { workspace = true }\n",
        "",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "Cargo.toml:8: `windows-registry` of [workspace.dependencies] is a dependency that no crate takes (CODE-10)",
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
        &[&unimported("@tauri-apps/api"), &unimported("lit")],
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
            &format!(
                "app/Cargo.toml:13: {}",
                unread_table("target.x86_64-pc-windows-msvc.dependencies")
            ),
            &format!("app/Cargo.toml:16: {}", unread_table("dependencies.serde")),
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
            "app/Cargo.toml:19: `embed-resource` of [target.'cfg(windows)'.build-dependencies] is a dependency that no code names: neither app/build.rs nor a file of app/build/ names `embed_resource` (CODE-10)",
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
    assert_failures(
        &check(tree.root()),
        &[
            &format!(
                "app/Cargo.toml:11: {}",
                unread_table("target.''.dependencies")
            ),
            &format!(
                "app/Cargo.toml:14: {}",
                unread_table("target.'cfg(a)\".dependencies")
            ),
            &format!(
                "app/Cargo.toml:17: {}",
                unread_table("target.'cfg(a)'.dependencies.serde")
            ),
            &format!(
                "app/Cargo.toml:20: {}",
                unread_table("target . 'cfg(a)' . dependencies")
            ),
            &format!(
                "app/Cargo.toml:23: {}",
                unread_table("target.'cfg(a)'.'dependencies'")
            ),
        ],
    );
}

#[test]
fn code_10_a_key_of_dependencies_outside_the_tables_that_the_check_reads_fails() {
    let tree = named();
    tree.replace(
        "app/Cargo.toml",
        "[package]\n",
        "dependencies.serde = \"1\"\n\n[package]\ndescription = \"it lists no dependencies\"\n",
    )
    .replace(
        "app/Cargo.toml",
        "[build-dependencies]",
        "[target.'cfg(windows)']\ndependencies.x = \"1\"\n\n[target]\n'cfg(unix)' = { dependencies = { x = \"1\" } }\n'cfg(unix)'.dependencies.y = \"1\"\n\n[build-dependencies]",
    )
    .replace(
        "Cargo.toml",
        "members = [\"app\"]\n",
        "members = [\"app\"]\ndependencies.base64 = \"0.23\"\ndependencies = { base64 = \"0.23\" }\nexclude = [\n    \"a.dependencies\"\n]\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            &format!("Cargo.toml:3: {}", key_outside(ROOT_TABLE)),
            &format!("Cargo.toml:4: {}", key_outside(ROOT_TABLE)),
            &format!("app/Cargo.toml:1: {}", key_outside(CRATE_TABLES)),
            &format!("app/Cargo.toml:15: {}", key_outside(CRATE_TABLES)),
            &format!("app/Cargo.toml:18: {}", key_outside(CRATE_TABLES)),
            &format!("app/Cargo.toml:19: {}", key_outside(CRATE_TABLES)),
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
    assert_failures(
        &check(tree.root()),
        &[
            &format!("app/Cargo.toml:11: {TABLE_LINE}"),
            &format!("app/Cargo.toml:14: {}", unread_table("\"dependencies\"")),
            &format!("app/Cargo.toml:17: {}", unread_table("'dev-dependencies'")),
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

/// The failure of the file at `path`, from `tree`'s root, that can't be read as text.
fn no_text(tree: &Tree, path: &str) -> String {
    format!("{path}: can't be read as text: {}", tree.text_error(path))
}

#[test]
fn code_10_a_file_of_code_that_cant_be_read_fails() {
    let tree = named();
    tree.write_bytes("app/src/b.rs", b"fn b() {}\n\xff\n")
        .write_bytes("src/b.ts", b"export const b = 1;\n\xff\n");
    assert_failures(
        &check(tree.root()),
        &[&no_text(&tree, "app/src/b.rs"), &no_text(&tree, "src/b.ts")],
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

#[test]
fn code_10_a_table_of_dependencies_of_the_root_but_the_workspaces_fails() {
    let tree = named();
    tree.replace(
        "Cargo.toml",
        "[workspace.lints.rust]",
        "[package]\nname = \"root\"\n\n[dependencies]\nbase64 = \"0.23\"\n\n[target.'cfg(windows)'.dependencies]\nlibc = \"0.2\"\n\n[workspace.lints.rust]",
    );
    assert_failures(
        &check(tree.root()),
        &[
            &format!(
                "Cargo.toml:13: {}",
                unread_table_of("dependencies", ROOT_TABLE)
            ),
            &format!(
                "Cargo.toml:16: {}",
                unread_table_of("target.'cfg(windows)'.dependencies", ROOT_TABLE)
            ),
        ],
    );
}

#[test]
fn code_10_a_table_of_the_workspaces_dependencies_in_a_crate_fails() {
    let tree = named();
    tree.replace(
        "app/Cargo.toml",
        "[build-dependencies]",
        "[workspace.dependencies]\nlibc = \"0.2\"\n\n[build-dependencies]",
    );
    assert_failures(
        &check(tree.root()),
        &[&format!(
            "app/Cargo.toml:11: {}",
            unread_table("workspace.dependencies")
        )],
    );
}

#[test]
fn code_10_the_manifests_of_the_repository_are_read() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");

    let failures = check(&root);

    let at_manifests: Vec<String> = failures
        .iter()
        .filter(|failure| failure.path.ends_with("Cargo.toml"))
        .map(ToString::to_string)
        .collect();
    assert_eq!(at_manifests, Vec::<String>::new());
}

#[test]
fn code_14_a_manifest_that_is_no_text_fails_with_why() {
    for manifest in ["Cargo.toml", "app/Cargo.toml"] {
        let tree = named();
        tree.write_bytes(manifest, b"[package]\n\xff\n");

        let failures = check(tree.root());

        assert!(
            failures
                .iter()
                .any(|failure| failure.to_string() == no_text(&tree, manifest)),
            "{manifest}: {failures:?}"
        );
    }
}

#[test]
fn code_14_the_windows_packages_that_cant_be_read_or_are_no_json_fail_with_why() {
    let tree = named();
    tree.write_bytes("package.json", b"{ \"dependencies\": {} }\n\xff\n");
    assert_failures(&check(tree.root()), &[&no_text(&tree, "package.json")]);

    tree.write("package.json", "{ \"dependencies\": ");
    assert_failures(
        &check(tree.root()),
        &["package.json: no JSON: EOF while parsing a value at line 1 column 18"],
    );
}
