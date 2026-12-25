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
fn test_07_a_run_whose_last_statement_or_a_later_one_holds_the_same_run_fails_once() {
    let loops = "for (const each of cases) {\n    a();\n    b();\n    c();\n    d();\n  }";
    for steps in [
        &["one();", "two();", "three();", loops][..],
        &["one();", "two();", "three();", "four();", loops, "six();"],
    ] {
        let tree = Tree::empty();
        tree.write("src/members/a.test.tsx", &window_test("a", steps))
            .write("src/members/b.test.tsx", &window_test("b", steps));
        assert_failures(
            &check(tree.root()),
            &[&copy_of(
                "src/members/b.test.tsx:2",
                "src/members/a.test.tsx:2",
            )],
        );
    }
}

#[test]
fn test_07_a_run_that_stands_before_one_that_failed_fails_too() {
    let tree = Tree::empty();
    let earlier = ["prepare();", "one();", "two();", "three();"];
    let loops = format!(
        "for (const each of cases) {{\n    {}\n  }}",
        earlier.join("\n    ")
    );
    let both = [&[loops.as_str()], &STEPS[..]].concat();
    tree.write("src/members/a.test.tsx", &window_test("a", &STEPS))
        .write("src/members/b.test.tsx", &window_test("b", &earlier))
        .write("src/members/c.test.tsx", &window_test("c", &both));
    assert_failures(
        &check(tree.root()),
        &[
            &copy_of("src/members/c.test.tsx:8", "src/members/a.test.tsx:2"),
            &copy_of("src/members/c.test.tsx:3", "src/members/b.test.tsx:2"),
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

/// Fails unless two window tests, or two shell tests where `rust` holds, that hold `steps` alone
/// pass, as where these are fewer statements than a copy.
fn assert_no_copy(rust: bool, steps: &[&str]) {
    let tree = Tree::empty();
    for name in ["a", "b"] {
        if rust {
            let test = format!(
                "#[test]\nfn {name}() {{\n    {}\n}}\n",
                steps.join("\n    ")
            );
            tree.write(&format!("src-tauri/tests/shell/{name}.rs"), &test);
        } else {
            tree.write(
                &format!("src/members/{name}.test.ts"),
                &window_test(name, steps),
            );
        }
    }
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn test_07_a_statement_goes_on_after_a_brace_that_ends_no_line_or_that_a_dot_follows() {
    for last in [
        "if (a) {\n    b();\n  } else {\n    c();\n  }",
        "try {\n    a();\n  } catch {\n    b();\n  }",
        "function a(): { b: string } {\n    c();\n  }",
    ] {
        assert_no_copy(false, &["one();", "two();", last]);
    }
    for last in [
        "match a {\n        b => c,\n    };",
        "match a {\n        b => c,\n    }\n    .d();",
        "if let A { b } = c {\n        d();\n    }",
        "while let A { b } = c {\n        d();\n    }",
    ] {
        assert_no_copy(true, &["one();", "two();", last]);
    }
}

#[test]
fn test_07_a_block_of_each_kind_ends_a_statement() {
    let ends = |path: &str, first: &str, rust: bool| {
        let tree = Tree::empty();
        let steps = [first, "two();", "three();", "four();"].join("\n    ");
        for name in ["a", "b"] {
            let test = if rust {
                format!("#[test]\nfn {name}() {{\n    {steps}\n}}\n")
            } else {
                format!("test('{name}', () => {{\n    {steps}\n}});\n")
            };
            tree.write(&path.replace('*', name), &test);
        }
        assert_eq!(check(tree.root()).len(), 1, "{first}");
    };
    for first in [
        "async function a() { b(); }",
        "class A { b() { c(); } }",
        "for (const a of b) { c(); }",
        "function a() { b(); }",
        "if (a) { b(); }",
        "switch (a) { case b: c(); }",
        "try { a(); } catch { b(); }",
        "while (a) { b(); }",
    ] {
        ends("src/members/*.test.ts", first, false);
    }
    for first in [
        "enum A { B }",
        "fn a() { b(); }",
        "impl A { fn b() {} }",
        "loop { a(); }",
        "match a { b => c }",
        "mod a { fn b() {} }",
        "struct A { b: C }",
        "unsafe { a(); }",
    ] {
        ends("src-tauri/tests/shell/*.rs", first, true);
    }
}

#[test]
fn test_07_a_comment_is_no_part_of_a_statement_wherever_it_stands() {
    let plain = ["one(1);", "two();", "three(3);", "four();"];
    for commented in [
        ["one(1); // Why.", "two();", "three(3);", "four();"],
        ["/* Why. */ one(1);", "two();", "three(3);", "four();"],
        ["one(1);", "two(); /* Why. */", "three(3);", "four();"],
        [
            "one(1);",
            "/* Why,\n   * and how. */ two();",
            "three(3);",
            "four();",
        ],
        ["one(1);", "two();", "three( // Why.\n    3);", "four();"],
        [
            "one(1);",
            "two();",
            "three( /* Why,\n    what,\n    and how. */ 3);",
            "four();",
        ],
    ] {
        let tree = Tree::empty();
        tree.write("src/members/a.test.ts", &window_test("a", &plain))
            .write("src/members/b.test.ts", &window_test("b", &commented));
        assert_eq!(check(tree.root()).len(), 1, "{commented:?}");
    }
}

#[test]
fn test_07_statements_are_equal_whatever_comma_ends_their_lists_and_their_last_has_no_semicolon() {
    let tree = Tree::empty();
    let test = |name: &str, steps: [&str; 4]| {
        format!(
            "#[test]\nfn {name}() {{\n    {}\n}}\n",
            steps.join("\n    ")
        )
    };
    let one = test("a", ["f(1, 2);", "g(A { b: 1 });", "h([1, 2]);", "last()"]);
    let other = test(
        "b",
        [
            "f(\n        1,\n        2,\n    );",
            "g(A {\n        b: 1,\n    });",
            "h([\n        1,\n        2,\n    ]);",
            "last()",
        ],
    );
    tree.write("src-tauri/tests/shell/a.rs", &one)
        .write("src-tauri/tests/shell/b.rs", &other);
    assert_eq!(check(tree.root()).len(), 1);
}

#[test]
fn test_07_two_texts_that_differ_in_white_space_alone_are_two() {
    for (one, other) in [
        ("press('Send');", "press('Se nd');"),
        ("press('a b');", "press('a  b');"),
        ("press(`Hello ${name}`);", "press(`Hello${name}`);"),
        ("press(/a b/);", "press(/ab/);"),
        ("draw(<p>Log out</p>);", "draw(<p>Logout</p>);"),
    ] {
        let tree = Tree::empty();
        for (name, first) in [("a", one), ("b", other)] {
            tree.write(
                &format!("src/members/{name}.test.tsx"),
                &window_test(name, &[&[first], &STEPS[1..]].concat()),
            );
        }
        assert_failures(&check(tree.root()), &[]);
    }
}

#[test]
fn test_07_what_no_function_can_hold_is_no_step() {
    let tree = Tree::empty();
    let uses = "use a::b;\n    use c::d;\n    use e::f;\n    use g::h;";
    let members = "id: string;\n  readonly name: string;\n  role?: string;\n  'e-mail': string;";
    for name in ["a", "b"] {
        tree.write(
            &format!("xtask/src/{name}.rs"),
            &format!("mod tests {{\n    {uses}\n}}\n"),
        )
        .write(
            &format!("tests/window/{name}.ts"),
            &format!("interface A {{\n  {members}\n}}\n"),
        );
    }
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn test_07_a_block_with_an_attribute_or_a_label_or_none_before_its_brace_is_a_step_of_its_own() {
    for block in [
        "#[cfg(windows)]\n    for a in b {\n        c();\n    }",
        "'a: for a in b {\n        c();\n    }",
        "{\n        a();\n    }",
        "pub(crate) fn a() {\n        b();\n    }",
        "pub fn a() {\n        b();\n    }",
    ] {
        let tree = Tree::empty();
        for name in ["a", "b"] {
            let steps = ["one();", block, "three();", "four();"].join("\n    ");
            tree.write(
                &format!("src-tauri/tests/shell/{name}.rs"),
                &format!("#[test]\nfn {name}() {{\n    {steps}\n}}\n"),
            );
        }
        assert_eq!(check(tree.root()).len(), 1, "{block}");
    }
}

#[test]
fn test_07_a_line_that_starts_as_a_comment_does_counts_by_the_code_on_it() {
    for (one, other) in [
        ("/* Why. */ one(1);", "/* Why. */ one(9);"),
        ("/* Why.\n  */ one(1);", "/* Why.\n  */ one(9);"),
        ("*first += 1; // Why.", "*third += 7; // Why."),
    ] {
        let tree = Tree::empty();
        for (name, first) in [("a", one), ("b", other)] {
            let steps = [first, "two();", "three();", "four();"];
            let test = format!(
                "#[test]\nfn {name}() {{\n    {}\n}}\n",
                steps.join("\n    ")
            );
            tree.write(&format!("src-tauri/tests/shell/{name}.rs"), &test);
        }
        assert_failures(&check(tree.root()), &[]);
    }
}

#[test]
fn test_07_a_file_of_the_tests_that_is_no_text_fails() {
    let tree = Tree::empty();
    tree.write_bytes("src/members/a.test.ts", &[0xff, 0xfe]);
    assert_eq!(check(tree.root()).len(), 1);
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

#[test]
fn test_07_the_tests_of_the_checks_at_a_files_end_are_read_and_the_code_before_them_is_not() {
    let tree = Tree::empty();
    let code = "fn a() {\n    one();\n    two();\n    three();\n    four();\n}\n";
    let inline = format!("{code}#[cfg(test)]\nmod tests {{\n    #[test]\n{code}}}\n");
    tree.write("xtask/src/a.rs", &inline)
        .write("xtask/src/b.rs", &inline);
    assert_failures(
        &check(tree.root()),
        &[&copy_of("xtask/src/b.rs:11", "xtask/src/a.rs:11")],
    );
}
