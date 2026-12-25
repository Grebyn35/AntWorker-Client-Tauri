//! The tests of `check-copies`.

use super::check;
use crate::fixture::{Tree, assert_failures};

/// The failure of a run at `place` that `earlier` holds too.
fn copy_of(place: &str, earlier: &str) -> String {
    format!(
        "{place}: 4 statements in a row that {earlier} holds too: one function of the tests holds them, which both call (TEST-07)"
    )
}

/// A window test named `name` whose body holds `steps`, each a line of its own.
fn window_test(name: &str, steps: &[&str]) -> String {
    format!(
        "test('{name}', async () => {{\n  {}\n}});\n",
        steps.join("\n  ")
    )
}

const STEPS: [&str; 4] = [
    "const shell = drawn();",
    "await press('Send');",
    "moveClock(1);",
    "expect(shell.sent()).toBe(1);",
];

#[test]
fn test_07_two_window_tests_that_hold_four_equal_statements_in_a_row_fail_at_the_later() {
    let tree = Tree::empty();
    tree.write("src/members/a.test.tsx", &window_test("a", &STEPS))
        .write("src/members/b.test.ts", &window_test("b", &STEPS));
    assert_failures(
        &check(tree.root()),
        &[&copy_of(
            "src/members/b.test.ts:2",
            "src/members/a.test.tsx:2",
        )],
    );
}

#[test]
fn test_07_three_equal_statements_or_four_that_differ_in_one_value_pass() {
    let tree = Tree::empty();
    let mut other = STEPS;
    other[2] = "moveClock(2);";
    tree.write("src/members/a.test.tsx", &window_test("a", &STEPS))
        .write("src/members/b.test.tsx", &window_test("b", &STEPS[1..]))
        .write("src/members/c.test.tsx", &window_test("c", &other));
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn test_07_a_statement_that_takes_an_object_apart_is_one_and_not_two() {
    let tree = Tree::empty();
    let mut taken = STEPS;
    taken[0] = "const { shell } = drawn();";
    tree.write("src/members/a.test.tsx", &window_test("a", &taken[..3]))
        .write("src/members/b.test.tsx", &window_test("b", &taken[..3]));
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn test_07_a_longer_run_fails_once_and_so_does_each_run_of_one_file() {
    let tree = Tree::empty();
    let longer = [
        &STEPS[..],
        &["await gone();", "expect(rows()).toEqual([]);"],
    ]
    .concat();
    let twice = window_test("a", &longer) + &window_test("b", &longer) + &window_test("c", &STEPS);
    tree.write("src/members/a.test.tsx", &twice);
    assert_failures(
        &check(tree.root()),
        &[
            &copy_of("src/members/a.test.tsx:10", "src/members/a.test.tsx:2"),
            &copy_of("src/members/a.test.tsx:18", "src/members/a.test.tsx:2"),
        ],
    );
}

#[test]
fn test_07_the_support_of_the_window_tests_and_a_test_beside_it_hold_no_equal_run() {
    let tree = Tree::empty();
    let support = format!("export function sent() {{\n  {}\n}}\n", STEPS.join("\n  "));
    tree.write("src/members/a.test.tsx", &window_test("a", &STEPS))
        .write("tests/window/sent.ts", &support);
    assert_failures(
        &check(tree.root()),
        &[&copy_of(
            "tests/window/sent.ts:2",
            "src/members/a.test.tsx:2",
        )],
    );
}

#[test]
fn test_07_a_run_in_the_block_of_a_loop_counts_and_one_inside_a_run_that_failed_doesnt() {
    let tree = Tree::empty();
    let loops = format!(
        "for (const each of cases) {{\n    {}\n  }}",
        STEPS.join("\n    ")
    );
    let around = ["one();", &loops, "two();", "three();"];
    tree.write("src/members/a.test.tsx", &window_test("a", &around))
        .write("src/members/b.test.tsx", &window_test("b", &around))
        .write("src/members/c.test.tsx", &window_test("c", &[&loops]));
    assert_failures(
        &check(tree.root()),
        &[
            &copy_of("src/members/b.test.tsx:2", "src/members/a.test.tsx:2"),
            &copy_of("src/members/c.test.tsx:3", "src/members/a.test.tsx:4"),
        ],
    );
}

#[test]
fn test_07_one_test_that_takes_the_same_steps_again_passes() {
    let tree = Tree::empty();
    let again = [&STEPS[1..], &STEPS[1..], &STEPS[1..]].concat();
    tree.write("src/members/a.test.tsx", &window_test("a", &again));
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn test_07_rust_statements_are_equal_however_they_are_broken_over_lines_and_whatever_comment_stands_among_them()
 {
    let tree = Tree::empty();
    let one = "#[test]\nfn a() {\n    let app = start(&[\"one\", \"two\"]);\n    if app.runs() {\n        app.end();\n    } else {\n        fail();\n    }\n    app.wait();\n    assert!(app.gone());\n}\n";
    let other = "#[test]\nfn b() {\n    prepare();\n    // Why.\n    let app = start(&[\n        \"one\",\n        \"two\",\n    ]);\n    if app.runs() {\n        app.end();\n    } else {\n        fail();\n    }\n    /* How. */\n    app.wait();\n    assert!(app.gone());\n}\n";
    tree.write("src-tauri/tests/shell/a.rs", one)
        .write("tests/app/app/shell/b.rs", other);
    assert_failures(
        &check(tree.root()),
        &[&copy_of(
            "tests/app/app/shell/b.rs:5",
            "src-tauri/tests/shell/a.rs:3",
        )],
    );
}

#[test]
fn test_07_the_code_that_is_no_test_is_not_read() {
    let tree = Tree::empty();
    let code = format!("export function a() {{\n  {}\n}}\n", STEPS.join("\n  "));
    let rust = "fn a() {\n    one();\n    two();\n    three();\n    four();\n}\n";
    tree.write("src/members/a.ts", &code)
        .write("src/members/b.ts", &code)
        .write("src-tauri/src/shell/a.rs", rust)
        .write("src-tauri/src/shell/b.rs", rust)
        .write("xtask/src/a.rs", rust)
        .write("xtask/src/b.rs", rust);
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn test_07_the_tests_of_the_checks_are_read() {
    let tree = Tree::empty();
    let rust = "#[test]\nfn a() {\n    one();\n    two();\n    three();\n    four();\n}\n";
    tree.write("xtask/src/a/tests.rs", rust)
        .write("xtask/src/b/tests/more.rs", rust);
    assert_failures(
        &check(tree.root()),
        &[&copy_of(
            "xtask/src/b/tests/more.rs:3",
            "xtask/src/a/tests.rs:3",
        )],
    );
}
