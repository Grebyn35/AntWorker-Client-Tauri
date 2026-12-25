//! The tests of what `check-copies` takes for a statement, and for two that are equal.
//!
//! The formatters decide what a statement looks like, so they say best whether the reading of it holds:
//! each block of the repository's tests, put some loops deeper, formatted by Biome or rustfmt at
//! several widths, and read again, says the same. A change of the reading is tried so, by a throwaway
//! test that writes the blocks to a directory outside the repository.

use super::{STEPS, copy_of, window_test};
use crate::check_copies::check;
use crate::fixture::{Tree, assert_failures};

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

/// Fails unless the check finds `found` copies in two files, at `path` with `a` and `b` in the place
/// of its `*`, that hold `text` with the same in the place of its `*`.
fn assert_found(path: &str, text: &str, found: usize) {
    let tree = Tree::empty();
    for name in ["a", "b"] {
        tree.write(&path.replace('*', name), &text.replace('*', name));
    }
    assert_eq!(check(tree.root()).len(), found, "{text}");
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
fn test_07_statements_are_equal_whether_or_not_parentheses_hold_their_element() {
    let tree = Tree::empty();
    let one = [
        "const view = <Dialog title=\"A\" />;",
        "draw(view);",
        "const shown = () => <p>{f(1)}</p>;",
        "draw(shown());",
    ];
    let other = [
        "const view = (\n    <Dialog title=\"A\" />\n  );",
        "draw(\n    view,\n  );",
        "const shown = () => (\n    <p>{f(1)}</p>\n  );",
        "draw(shown());",
    ];
    tree.write("src/members/a.test.tsx", &window_test("a", &one))
        .write("src/members/b.test.tsx", &window_test("b", &other));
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
        ("press(`${count} rows`);", "press(`${count}rows`);"),
        ("press(/a (b)/);", "press(/a(b)/);"),
        ("press(`Sent  ${n}`);", "press(`Sent ${n}`);"),
        ("draw(<p>Sent (1)</p>);", "draw(<p>Sent ( 1 )</p>);"),
        ("draw(<p>Hello {name}</p>);", "draw(<p>Hello{name}</p>);"),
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
fn test_07_what_no_function_can_hold_is_no_copy() {
    let uses =
        "use a::b;\n    pub(crate) use c::d;\n    #[cfg(windows)]\n    use e::f;\n    use g::h;";
    let members = "id: string;\n  readonly name: string;\n  role?: string;\n  open(): void;";
    for (path, text) in [
        ("xtask/src/*.rs", format!("mod tests {{\n    {uses}\n}}\n")),
        (
            "src-tauri/tests/shell/*.rs",
            format!("fn *() {{\n    {uses}\n    *();\n}}\n"),
        ),
        (
            "tests/window/*.ts",
            format!("export interface A {{\n  {members}\n}}\n"),
        ),
        (
            "tests/window/*.ts",
            format!("type A = {{\n  {members}\n}};\n"),
        ),
        (
            "tests/window/*.ts",
            format!("export function *(one: {{\n  {members}\n}}): void {{}}\n"),
        ),
    ] {
        assert_found(path, &text, 0);
    }
}

#[test]
fn test_07_a_statement_of_each_form_is_a_step_of_its_own() {
    for step in [
        "std::fs::remove_file(a);",
        "#[cfg(windows)]\n    for a in b {\n        c();\n    }",
        "'a: for a in b {\n        c();\n    }",
        "{\n        a();\n    }",
        "pub(crate) const fn a() {\n        b();\n    }",
        "trait A {\n        fn b();\n    }",
        "tokio::select! {\n        a => b,\n    }",
        "let a = B {\n        c: 1,\n    };",
        "let Some(a) = b else {\n        return;\n    };",
    ] {
        let text =
            format!("#[test]\nfn *() {{\n    one();\n    {step}\n    three();\n    four();\n}}\n");
        assert_found("src-tauri/tests/shell/*.rs", &text, 1);
    }
    for step in [
        "outer: for (const a of b) {\n    c();\n  }",
        "const a = {\n    b: 1,\n  };",
        "const a = b\n    ? {\n        c: 1,\n      }\n    : null;",
    ] {
        let text = format!("test('*', () => {{\n  one();\n  {step}\n  three();\n  four();\n}});\n");
        assert_found("src/members/*.test.ts", &text, 1);
    }
    let cases = "switch (a) {\n    case 'b':\n      c();\n      break;\n    case 'd':\n      e();\n      break;\n    default:\n      f();\n  }";
    assert_found(
        "src/members/*.test.ts",
        &format!("test('*', () => {{\n  {cases}\n}});\n"),
        1,
    );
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

/// Fails unless a test of four steps, whose first is `one`, and one whose first is `other` are found
/// to be a copy, in window tests, or in shell tests where `rust` holds.
fn assert_equal(rust: bool, one: &str, other: &str) {
    let tree = Tree::empty();
    for (name, first) in [("a", one), ("b", other)] {
        let steps = [first, "two();", "three();", "four();"];
        if rust {
            tree.write(
                &format!("src-tauri/tests/shell/{name}.rs"),
                &format!(
                    "#[test]\nfn {name}() {{\n    {}\n}}\n",
                    steps.join("\n    ")
                ),
            );
        } else {
            tree.write(
                &format!("src/members/{name}.test.tsx"),
                &window_test(name, &steps),
            );
        }
    }
    assert_eq!(check(tree.root()).len(), 1, "{one}\n{other}");
}

#[test]
fn test_07_a_statement_of_the_window_is_equal_however_biome_breaks_it() {
    for (one, other) in [
        (
            "await act(async () => shell.answer(one));",
            "await act(async () =>\n    shell.answer(one),\n  );",
        ),
        (
            "const a = <Page b={c} d>Log out</Page>;",
            "const a = (\n    <Page\n      b={c}\n      d\n    >\n      Log out\n    </Page>\n  );",
        ),
        ("const a = b.c?.d?.e;", "const a = b.c\n    ?.d\n    ?.e;"),
        (
            "const a: Record<string, string[]> = {};",
            "const a: Record<\n    string,\n    string[]\n  > = {};",
        ),
        (
            "const a: { b: string } = c;",
            "const a: {\n    b: string;\n  } = c;",
        ),
        ("const a = b as C | D;", "const a = b as\n    | C\n    | D;"),
        (
            "expect({ ...a, b }).toBe(c);",
            "expect({\n    ...a,\n    b,\n  }).toBe(c);",
        ),
        ("const a = b > c;", "const a =\n    b >\n    c;"),
        ("three(1, 3);", "three(1, /* Why. */ 3);"),
    ] {
        assert_equal(false, one, other);
    }
}

#[test]
fn test_07_a_statement_of_rust_is_equal_however_rustfmt_breaks_it() {
    for (one, other) in [
        ("let a = b < c;", "let a = b\n        < c;"),
        (
            "let a: HashMap<String, Vec<u8>> = b;",
            "let a: HashMap<\n        String,\n        Vec<u8>,\n    > = b;",
        ),
        (
            "let a = b.find(|one| one.c);",
            "let a = b.find(|one| {\n        one.c\n    });",
        ),
        (
            "let a = match b {\n        c => d(e),\n        _ => return f,\n    };",
            "let a = match b {\n        c => {\n            d(e)\n        }\n        _ => {\n            return f;\n        }\n    };",
        ),
        ("three(1, 3);", "three(1, /* Why. */ 3);"),
    ] {
        assert_equal(true, one, other);
    }
}

#[test]
fn test_07_the_steps_of_a_block_are_read_whatever_its_statement_holds_before_it() {
    let steps = "one();\n    two();\n    three();\n    four();";
    for around in [
        "test.each(cases)('*', async ({ type, words }) => {\n    STEPS\n});\n",
        "for (const { type, name } of cases_*) {\n    STEPS\n}\n",
        "give_*({\n  type: 'a',\n  read: () => {\n    STEPS\n  },\n});\n",
        "class A_* {\n  type(words) {\n    STEPS\n  }\n}\n",
        "switch (a_*) {\n  case 'a': {\n    STEPS\n  }\n}\n",
        "switch (a_*) {\n  default: {\n    STEPS\n  }\n}\n",
    ] {
        assert_found("src/members/*.test.ts", &around.replace("STEPS", steps), 1);
    }
    let tail = "fn name_*() {\n    one();\n    two();\n    if a {\n        b();\n    }\n    &held.name\n}\n";
    assert_found("src-tauri/tests/shell/*.rs", tail, 1);
}

#[test]
fn test_07_the_members_of_a_type_wherever_it_stands_and_the_arms_of_a_match_are_no_steps() {
    let members = "id: string;\n  name?: string;\n  open(): void;\n  [key: string]: unknown;";
    for around in [
        "function read_*<Row extends {\n  MEMBERS\n}>(row: Row): void {}\n",
        "function is_*(row: unknown): row is {\n  MEMBERS\n} {\n  return true;\n}\n",
        "const a_* = b satisfies {\n  MEMBERS\n};\n",
        "type Reads_* = (one: number) => {\n  MEMBERS\n};\n",
    ] {
        assert_found("tests/window/*.ts", &around.replace("MEMBERS", members), 0);
    }
    let arms = "Some(1) => {\n            b();\n        }\n        Some(2) => {\n            c();\n        }\n        Some(3) => {\n            d();\n        }\n        Some(4) => {\n            e();\n        }";
    assert_found(
        "src-tauri/tests/shell/*.rs",
        &format!(
            "fn name_*() {{\n    match a {{\n        {arms}\n        None => f_*(),\n    }}\n}}\n"
        ),
        0,
    );
}
