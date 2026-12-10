use super::*;
use crate::fixture::Tree;

mod markup;

/// Why the check fails on a file of `src-tauri/capabilities/` that holds a list of capabilities.
const CAPABILITY_FORMS_FAILURE: &str = "the check reads a file of one capability alone, a JSON object that holds no `capabilities`, where Tauri also reads a list of capabilities from a file that holds a list, or an object that holds `capabilities` (SEC-04)";

/// Why the check fails on an area's `mod.rs` that holds an `invoke_handler` whose list it doesn't
/// read.
const UNREAD_HANDLER: &str = "an `invoke_handler` that `(` and `tauri::generate_handler![` don't follow, whose commands the check doesn't read (SEC-04)";

/// The failure of a build script that sets where the capabilities are read.
const PATTERN: &str = "`capabilities_path_pattern` sets where the capabilities are read, which the check doesn't read: it reads the grants in the files of `src-tauri/capabilities/` (SEC-04)";

/// The failure of a file of the shell's code that adds a capability while the app runs.
const ADDED: &str = "`add_capability` adds a capability while the app runs, which the check doesn't read: it reads the grants in the files of `src-tauri/capabilities/` (SEC-04)";

/// The failure of a file of the shell's code, but an area's `mod.rs`, whose text holds `word`.
fn registers(word: &str) -> String {
    format!(
        "`{word}`, which registers commands or makes their handler, outside an area's `mod.rs`, where the check doesn't read the commands: it reads the list of `tauri::generate_handler![` in `src-tauri/src/<area>/mod.rs` (SEC-04)"
    )
}

/// A repository in which the four places name the commands that are given.
fn repository(built: &str, handled: &str, granted: &str, sent: &str) -> Tree {
    let tree = Tree::empty();
    tree.write(
        "src-tauri/build.rs",
        &format!("const SHELL_COMMANDS: &[&str] = &[{built}];\n"),
    )
    .write(
        "src-tauri/src/shell/mod.rs",
        &format!(
            "fn plugin() {{ builder().invoke_handler(tauri::generate_handler![{handled}]); }}\n"
        ),
    )
    .write(
        "src-tauri/capabilities/main.json",
        &format!("{{\"permissions\": [{granted}]}}"),
    )
    .write("src/shell/bridge.ts", sent);
    tree
}

#[test]
fn sec_04_commands_that_each_place_names_pass() {
    let tree = repository(
        "\"log\", \"update_status\"",
        "log::log, update::update_status,",
        "\"core:event:allow-listen\", \"shell:allow-log\", \"shell:allow-update-status\"",
        "invoke('plugin:shell|log'); invoke('plugin:shell|update_status');",
    );

    assert_eq!(check(tree.root()), Vec::new());
}

#[test]
fn sec_04_a_command_that_the_window_never_sends_fails() {
    let tree = repository(
        "\"log\", \"update_status\"",
        "log::log, update::update_status",
        "\"shell:allow-log\", \"shell:allow-update-status\"",
        "invoke('plugin:shell|log');",
    );

    let failures = check(tree.root());

    assert_eq!(failures.len(), 1, "{failures:?}");
    assert!(failures[0].message.contains("shell|update_status"));
}

#[test]
fn sec_04_a_command_that_is_sent_and_not_granted_fails() {
    let tree = repository("\"log\"", "log::log", "", "invoke('plugin:shell|log');");

    assert_eq!(check(tree.root()).len(), 1);
}

#[test]
fn sec_04_a_grant_of_a_group_of_commands_fails() {
    for group in [
        "\"core:default\"",
        "\"shell:default\"",
        "\"core:event:default\"",
        "{\"identifier\": \"shell:allow-log\"}",
    ] {
        let tree = repository("", "", group, "");
        assert_eq!(check(tree.root()).len(), 1, "{group}");
    }
}

#[test]
fn sec_04_a_file_of_the_grants_that_holds_a_list_of_capabilities_fails() {
    let capability =
        r#"{"identifier": "main", "windows": ["main"], "permissions": ["shell:default"]}"#;
    let tree = repository("", "", "", "");
    tree.write("src-tauri/capabilities/main.json", capability);

    assert_eq!(
        check(tree.root()),
        [Failure::file(
            "src-tauri/capabilities/main.json",
            "the permission `shell:default` is no grant of one command by its name (SEC-04)"
        )]
    );
    for list in [
        format!("[{capability}]"),
        format!("{{\"capabilities\": [{capability}]}}"),
    ] {
        tree.write("src-tauri/capabilities/main.json", &list);

        assert_eq!(
            check(tree.root()),
            [Failure::file(
                "src-tauri/capabilities",
                format!("main.json: {CAPABILITY_FORMS_FAILURE}")
            )],
            "{list}"
        );
    }
}

#[test]
fn code_14_a_mod_rs_of_the_shells_code_that_is_no_text_fails_with_why_and_a_missing_one_passes() {
    let tree = repository("", "", "", "");
    tree.write("src-tauri/src/lib.rs", "mod other;\nmod shell;\n")
        .write("src-tauri/src/other/a.rs", "fn a() {}\n");
    assert_eq!(check(tree.root()), Vec::new());

    tree.write_bytes("src-tauri/src/other/mod.rs", b"mod a;\n\xff\n");
    let error = tree.text_error("src-tauri/src/other/mod.rs");

    assert_eq!(
        check(tree.root()),
        [Failure::file(
            "src-tauri/src",
            format!("other/mod.rs: {error}")
        )]
    );
}

/// A repository in which the four places name the command `shell|log`.
fn with_log() -> Tree {
    repository(
        "\"log\"",
        "log::log",
        "\"shell:allow-log\"",
        "invoke('plugin:shell|log');",
    )
}

/// The failures of `check` on `tree`, in the order of their files' paths.
fn sorted(tree: &Tree) -> Vec<Failure> {
    let mut failures = check(tree.root());
    failures.sort_by(|a, b| a.path.cmp(&b.path));
    failures
}

#[test]
fn sec_04_a_file_of_the_shells_code_that_registers_commands_outside_an_areas_mod_rs_fails() {
    let tree = with_log();
    tree.write("src-tauri/src/main.rs", "fn main() {\n    app::run();\n}\n");
    assert_eq!(check(tree.root()), Vec::new());

    tree.write(
        "src-tauri/src/lib.rs",
        "fn run() {\n    tauri::Builder::default().invoke_handler(handlers());\n}\n",
    )
    .write(
        "src-tauri/src/shell/inner.rs",
        "fn handlers() {\n    tauri::generate_handler![other];\n}\n",
    )
    .write(
        "src-tauri/src/shell/deep/mod.rs",
        "fn a() {\n    b.invoke_handler(tauri::generate_handler![other]);\n}\n",
    );

    assert_eq!(
        sorted(&tree),
        [
            Failure::file("src-tauri/src/lib.rs", registers("invoke_handler")),
            Failure::file(
                "src-tauri/src/shell/deep/mod.rs",
                registers("invoke_handler")
            ),
            Failure::file(
                "src-tauri/src/shell/inner.rs",
                registers("generate_handler!")
            ),
        ]
    );
}

#[test]
fn sec_04_an_invoke_handler_of_an_areas_mod_rs_that_the_list_doesnt_follow_fails() {
    let tree = with_log();
    tree.write(
        "src-tauri/src/shell/mod.rs",
        "fn plugin() {\n    builder.invoke_handler(\n        tauri::generate_handler![log::log],\n    );\n}\n",
    );
    assert_eq!(check(tree.root()), Vec::new());

    for text in [
        "fn plugin() {\n    builder.invoke_handler(handlers());\n}\n",
        "fn plugin() {\n    builder.invoke_handler (tauri::generate_handler![log::log]);\n}\n",
        "fn plugin() {\n    builder.invoke_handler(tauri::generate_handler!(log::log));\n}\n",
        "fn plugin() {\n    builder.invoke_handler(tauri::generate_handler![log::log]).invoke_handler(more());\n}\n",
    ] {
        tree.write("src-tauri/src/shell/mod.rs", text);

        assert_eq!(
            check(tree.root()),
            [Failure::file(
                "src-tauri/src",
                format!("shell/mod.rs: {UNREAD_HANDLER}")
            )],
            "{text}"
        );
    }
}

#[test]
fn sec_04_a_build_script_that_sets_where_the_capabilities_are_read_fails() {
    let tree = repository("", "", "", "");
    assert_eq!(check(tree.root()), Vec::new());

    tree.write(
        "src-tauri/build.rs",
        "const SHELL_COMMANDS: &[&str] = &[];\nfn main() {\n    Attributes::new().capabilities_path_pattern(\"./capabilities/app/*.json\");\n}\n",
    );

    assert_eq!(
        check(tree.root()),
        [Failure::file("src-tauri/build.rs", PATTERN)]
    );
}

#[test]
fn sec_04_a_capability_that_the_shells_code_adds_while_the_app_runs_fails() {
    let tree = repository("", "", "", "");
    tree.write(
        "src-tauri/src/lib.rs",
        "fn a(app: &App) {\n    app.run();\n}\n",
    );
    assert_eq!(check(tree.root()), Vec::new());

    tree.write(
        "src-tauri/src/lib.rs",
        "fn a(app: &App) {\n    app.add_capability(capability());\n}\n",
    )
    .write(
        "src-tauri/src/shell/mod.rs",
        "fn plugin() {\n    builder().invoke_handler(tauri::generate_handler![]);\n    app.add_capability(c);\n}\n",
    );

    assert_eq!(
        sorted(&tree),
        [
            Failure::file("src-tauri/src/lib.rs", ADDED),
            Failure::file("src-tauri/src/shell/mod.rs", ADDED),
        ]
    );
}

#[test]
fn code_14_a_file_of_the_commands_that_is_no_text_fails_with_why() {
    for (path, failures) in [
        ("src-tauri/build.rs", &[("src-tauri/build.rs", "")][..]),
        (
            "src/shell/bridge.ts",
            &[
                ("src/shell/bridge.ts", ""),
                ("src/shell/bridge.ts", "can't be read as text: "),
            ],
        ),
        (
            "src-tauri/capabilities/main.json",
            &[("src-tauri/capabilities", "main.json: ")],
        ),
        (
            "src-tauri/src/shell/log.rs",
            &[("src-tauri/src/shell/log.rs", "can't be read as text: ")],
        ),
    ] {
        let tree = repository("", "", "", "");
        tree.write_bytes(path, b"const A: u8 = 1;\n\xff\n");
        let error = tree.text_error(path);

        assert_eq!(
            check(tree.root()),
            failures
                .iter()
                .map(|(place, why)| Failure::file(place, format!("{why}{error}")))
                .collect::<Vec<_>>(),
            "{path}"
        );
    }
}

#[test]
fn code_14_a_directory_of_the_commands_that_cant_be_read_fails_with_why() {
    for directory in ["src-tauri/src", "src-tauri/capabilities"] {
        let tree = repository("", "", "", "");
        let path = tree.root().join(directory);
        fs::remove_dir_all(&path).expect("the directory is removed");
        let error = fs::read_dir(&path).expect_err("the directory is gone");

        assert_eq!(
            check(tree.root()),
            [Failure::file(directory, error.to_string())],
            "{directory}"
        );
    }
}

#[test]
fn code_14_a_file_of_the_grants_that_is_no_json_fails_with_why() {
    let tree = repository("", "", "", "");
    tree.write("src-tauri/capabilities/main.json", "{\"permissions\": [");

    assert_eq!(
        check(tree.root()),
        [Failure::file(
            "src-tauri/capabilities",
            "main.json: EOF while parsing a list at line 1 column 17"
        )]
    );
}
