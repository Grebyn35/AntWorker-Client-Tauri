use super::*;
use crate::fixture::Tree;

/// A repository in which the four places name the commands that are given.
fn repository(built: &str, handled: &str, granted: &str, sent: &str) -> Tree {
    let tree = Tree::empty();
    tree.write(
        "src-tauri/build.rs",
        &format!("const SHELL_COMMANDS: &[&str] = &[{built}];\n"),
    )
    .write(
        "src-tauri/src/shell/mod.rs",
        &format!("fn plugin() {{ tauri::generate_handler![{handled}]; }}\n"),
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
                format!("main.json: {CAPABILITY_FORMS}")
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
    let error = fs::read_to_string(tree.root().join("src-tauri/src/other/mod.rs"))
        .expect_err("the file is no text");

    assert_eq!(
        check(tree.root()),
        [Failure::file(
            "src-tauri/src",
            format!("other/mod.rs: {error}")
        )]
    );
}

#[test]
fn sec_05_a_line_that_sets_markup_from_a_string_fails() {
    let tree = repository("", "", "", "");
    tree.write(
        "src/shell/page.ts",
        "const a = 1;\nelement.innerHTML = name;\nnew Function(name)();\n",
    );

    let failures = check(tree.root());

    assert_eq!(failures.len(), 2, "{failures:?}");
    assert!(
        failures[0]
            .to_string()
            .starts_with("src/shell/page.ts:2: `innerHTML`")
    );
    assert!(
        failures[1]
            .to_string()
            .starts_with("src/shell/page.ts:3: `new Function`")
    );
}

#[test]
fn sec_05_a_line_of_a_tsx_file_that_sets_markup_from_a_string_fails() {
    let tree = repository("", "", "", "");
    tree.write(
        "src/components/a.tsx",
        "const a = <p>{name}</p>;\nconst b = <div dangerouslySetInnerHTML={{ __html: name }} />;\n",
    );

    let failures: Vec<String> = check(tree.root()).iter().map(ToString::to_string).collect();

    assert_eq!(
        failures,
        [
            "src/components/a.tsx:2: `dangerouslySetInnerHTML` sets markup from a string, or runs one as code (SEC-05)"
        ]
    );
}

#[test]
fn sec_05_a_file_of_script_of_the_window_whose_lines_the_check_doesnt_read_fails() {
    let tree = repository("", "", "", "");
    tree.write("src/components/a.js", "export const a = 1;\n")
        .write(
            "src/components/b.jsx",
            "<div dangerouslySetInnerHTML={x} />;\n",
        )
        .write("src/c.mjs", "export const c = 1;\n")
        .write("src/shell/d.cjs", "module.exports = 1;\n")
        .write("src/shell/h.mts", "export const h = 1;\n")
        .write("src/shell/i.cts", "export const i = 1;\n")
        .write("src/components/e.json", "{}\n")
        .write("src/components/f.js.map", "{}\n")
        .write("src/components/g.css", ".g {}\n");

    let mut failures: Vec<String> = check(tree.root()).iter().map(ToString::to_string).collect();
    failures.sort();

    assert_eq!(
        failures,
        [
            "src/c.mjs",
            "src/components/a.js",
            "src/components/b.jsx",
            "src/shell/d.cjs",
            "src/shell/h.mts",
            "src/shell/i.cts"
        ]
        .map(|path| format!("{path}: {NO_TYPESCRIPT}"))
    );
}

#[test]
fn sec_05_a_file_of_the_window_that_is_no_text_fails() {
    let tree = repository("", "", "", "");
    tree.write_bytes("src/shell/page.ts", b"element.innerHTML = name;\n\xff\n")
        .write_bytes("src/shell/view.tsx", b"const a = <p />;\n\xff\n");

    let mut failures: Vec<String> = check(tree.root()).iter().map(ToString::to_string).collect();
    failures.sort();

    assert_eq!(failures.len(), 2, "{failures:?}");
    for (failure, path) in failures
        .iter()
        .zip(["src/shell/page.ts", "src/shell/view.tsx"])
    {
        assert!(
            failure.starts_with(&format!("{path}: can't be read as text: ")),
            "{failures:?}"
        );
    }
}

#[test]
fn sec_05_a_directory_of_the_window_that_cant_be_read_fails() {
    let tree = repository("", "", "", "");
    fs::remove_dir_all(tree.root().join("src")).expect("the directory is removed");

    let failures = check(tree.root());

    assert!(
        failures.iter().any(|failure| failure
            .to_string()
            .starts_with("src: the directory can't be read: ")),
        "{failures:?}"
    );
}

#[test]
fn sec_05_a_line_that_sets_text_passes() {
    let tree = repository("", "", "", "");
    tree.write(
        "src/shell/page.ts",
        "element.textContent = name;\nelement.replaceChildren(other);\n",
    );

    assert_eq!(check(tree.root()), Vec::new());
}
