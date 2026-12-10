//! The tests of what the check of the window's code refuses of its markup (SEC-05).

use std::fs;

use super::repository;
use crate::window::check;

/// The failure of a file of script whose lines the check doesn't read.
const NO_TYPESCRIPT_FAILURE: &str = "a file of script whose lines the check doesn't read: write the window's code in `.ts` or `.tsx` files (SEC-05)";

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
        .map(|path| format!("{path}: {NO_TYPESCRIPT_FAILURE}"))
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

#[test]
fn sec_05_a_file_whose_ending_is_in_capitals_is_read_or_refused_as_in_lowercase() {
    let tree = repository("", "", "", "");
    tree.write("src/a.TS", "const a = 1;\nelement.innerHTML = name;\n")
        .write(
            "src/c.Tsx",
            "const c = <p>{name}</p>;\nconst d = <iframe srcdoc={name} />;\n",
        )
        .write("src/b.Js", "export const b = 1;\n");

    let mut failures: Vec<String> = check(tree.root()).iter().map(ToString::to_string).collect();
    failures.sort();

    assert_eq!(
        failures,
        [
            "src/a.TS:2: `innerHTML` sets markup from a string, or runs one as code (SEC-05)"
                .to_owned(),
            format!("src/b.Js: {NO_TYPESCRIPT_FAILURE}"),
            "src/c.Tsx:2: `srcdoc` sets markup from a string, or runs one as code (SEC-05)"
                .to_owned(),
        ]
    );
}
