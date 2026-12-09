use super::{Test, check, read_tests};
use crate::failure::Failure;
use crate::fixture::{Tree, assert_failures};
use crate::walk;

fn names(tree: &Tree) -> (Vec<String>, Vec<Failure>) {
    let files = walk::files(tree.root()).expect("the tree is read");
    let (tests, failures) = read_tests(tree.root(), &files);
    (
        tests.into_iter().map(|Test { name, .. }| name).collect(),
        failures,
    )
}

const SPEC: &str = "## Behaviors\n\n| ID | Behavior | Rules | Test prefix |\n|---|---|---|---|\n| MEMBERS-001 | One. | DOC-01 | `members_001_` |\n| MEMBERS-002 | Two. | DOC-01 | `members_002_` |\n";

fn unnamed(name: &str) -> String {
    format!(
        "the test `{name}` starts with no behavior's test prefix and with no rule's ID in that form (DOC-09)"
    )
}

#[test]
fn doc_09_a_test_of_rust_is_a_fn_whose_attributes_name_test() {
    let tree = Tree::empty();
    tree.write(
        "src-tauri/tests/a.rs",
        r#"#[test]
fn plain() {}

/// A doc comment.
#[tokio::test(start_paused = true)]
#[expect(
    clippy::unwrap_used,
    reason = "a test"
)]
// A comment.
pub async fn paused() {}

#[should_panic] #[test] fn on_one_line() {}

#[cfg(test)]
mod tests {
    #[::core::prelude::v1::test]
    pub(crate) fn in_a_module() {}

    fn helper() {}
}
"#,
    );
    assert_eq!(
        names(&tree).0,
        ["plain", "paused", "on_one_line", "in_a_module"]
    );
}

#[test]
fn doc_09_a_fn_after_other_code_or_other_attributes_is_no_test() {
    let tree = Tree::empty();
    tree.write(
        "xtask/src/a.rs",
        r##"#[test]
struct Marker;
fn after_a_struct() {}

#[testing]
fn testing() {}

#[tokio::test_helper]
fn helper() {}

#[cfg(test)]
fn under_cfg() {}

const A: &str = "#[test] fn in_a_string() {}";
// #[test]
fn after_a_comment() {}
/* #[test] */ fn after_a_block_comment() {}

#[test]
other fn after_a_name_that_qualifies_nothing() {}
"##,
    );
    assert_eq!(names(&tree).0, Vec::<String>::new());
}

#[test]
fn doc_09_a_window_test_is_the_first_argument_of_test_or_it() {
    let tree = Tree::empty();
    tree.write(
        "src/shell/a.test.ts",
        "import { it, test } from 'vitest';\n\ntest('doc_01_ one', () => {});\nit(\n  \"doc_01_ two\",\n  async () => {},\n);\ntest(`doc_01_ three`, () => {});\nobject.test('not a test');\nfunction test(x: string) {}\n",
    )
    .write("src/shell/b.test.ts", "it('doc_01_ four', () => {});\n")
    .write("src/shell/c.ts", "test('not read', () => {});\n")
    .write(
        "src/components/button.test.tsx",
        "test('doc_01_ five', () => {\n  render(<Button label='a'>don't</Button>);\n});\nit('doc_01_ six', () => {});\n",
    )
    .write("src/components/button.tsx", "test('not read', () => {});\n");
    let (found, failures) = names(&tree);
    assert_eq!(
        found,
        [
            "doc_01_ five",
            "doc_01_ six",
            "doc_01_ one",
            "doc_01_ two",
            "doc_01_ three",
            "doc_01_ four"
        ]
    );
    assert!(failures.is_empty(), "{failures:?}");
}

#[test]
fn doc_09_a_window_test_that_the_check_cannot_read_fails() {
    let tree = Tree::empty();
    tree.write(
        "src/shell/a.test.ts",
        "test(name, () => {});\ntest(`doc_01_ ${x}`, () => {});\ntest.each([1])('doc_01_ %s', () => {});\nit.skip('doc_01_ skipped', () => {});\n",
    );
    let (found, failures) = names(&tree);
    assert!(found.is_empty(), "{found:?}");
    assert_failures(
        &failures,
        &[
            "src/shell/a.test.ts:1: a test whose name is no string: the check reads `test('name', ...)`",
            "src/shell/a.test.ts:2: a test whose name is no string: the check reads `test('name', ...)`",
            "src/shell/a.test.ts:3: `test.` makes tests that the check doesn't read: write each as `test('name', ...)`",
            "src/shell/a.test.ts:4: `it.` makes tests that the check doesn't read: write each as `it('name', ...)`",
        ],
    );
}

#[test]
fn doc_09_tests_outside_the_directories_of_tests_are_not_read() {
    let tree = Tree::empty();
    tree.write("tools/a.rs", "#[test]\nfn tool() {}\n")
        .write("src/a.rs", "#[test]\nfn window_dir() {}\n")
        .write("design/kit/a.test.ts", "test('kit', () => {});\n")
        .write("design/kit/a.test.tsx", "test('kit', () => {});\n")
        .write("src/a.test.jsx", "test('jsx', () => {});\n")
        .write("src-tauri/src/a.rs", "#[test]\nfn shell() {}\n")
        .write("tests/app/lib.rs", "#[test]\nfn app() {}\n")
        .write("tests/window/a.test.ts", "test('window', () => {});\n");
    assert_eq!(names(&tree).0, ["shell", "app"]);
}

/// What `vite.config.ts` gives vitest of where the window's tests are, where the check reads them.
const SETTINGS: &str = "export default defineConfig({\n  test: {\n    include: ['src/**/*.test.{ts,tsx}'],\n  },\n});\n";

/// The fixture's repository, with [`SETTINGS`].
fn repository() -> Tree {
    let tree = Tree::repository();
    tree.write("vite.config.ts", SETTINGS);
    tree
}

/// [`repository`], whose CODE-01 names `test` in its `Check` line.
fn with_a_tested_rule() -> Tree {
    let tree = repository();
    tree.replace(
        "docs/standards/code.md",
        "- Check: `review`.",
        "- Check: `test`, and `review`.",
    );
    tree
}

#[test]
fn doc_09_a_test_that_starts_with_a_behaviors_or_a_rules_prefix_passes() {
    let tree = with_a_tested_rule();
    tree.write("docs/spec/members.md", SPEC)
        .write("src-tauri/tests/members.rs", "#[test]\nfn members_001_a() {}\n#[test]\nfn members_002_b() {}\n#[test]\nfn code_01_d() {}\n")
        .write("xtask/src/a.rs", "#[test]\nfn doc_02_c() {}\n");
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn doc_09_a_rule_whose_check_names_test_fails_without_a_test_named_for_it() {
    let tree = with_a_tested_rule();
    tree.write("docs/spec/members.md", SPEC).write(
        "src-tauri/tests/members.rs",
        "#[test]\nfn members_001_a() {}\n#[test]\nfn members_002_b() {}\n// fn code_01_in_a_comment\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "docs/standards/code.md:3: CODE-01's Check names `test`, and no test's name starts with `code_01_` (DOC-09)",
        ],
    );
}

#[test]
fn doc_09_a_test_of_a_rule_whose_check_names_no_test_fails_but_one_of_xtask_for_a_task_of_ci() {
    let tree = repository();
    tree.write("docs/spec/members.md", SPEC)
        .write(
            "src-tauri/tests/members.rs",
            "#[test]\nfn members_001_a() {}\n#[test]\nfn members_002_b() {}\n#[test]\nfn doc_02_shell() {}\n",
        )
        .write("src/members/a.test.ts", "test('doc_02_ window', () => {});\n")
        .write(
            "xtask/src/a.rs",
            "#[test]\nfn doc_02_check() {}\n#[test]\nfn doc_01_review() {}\n",
        );
    let proves = |test: &str, rule: &str| {
        format!(
            "the test `{test}` proves {rule}, whose Check names no `test`: only a test of xtask/ proves a rule whose Check names a task of CI (DOC-09)"
        )
    };
    assert_failures(
        &check(tree.root()),
        &[
            &format!(
                "src-tauri/tests/members.rs:6: {}",
                proves("doc_02_shell", "DOC-02")
            ),
            &format!(
                "src/members/a.test.ts:1: {}",
                proves("doc_02_ window", "DOC-02")
            ),
            &format!("xtask/src/a.rs:4: {}", proves("doc_01_review", "DOC-01")),
        ],
    );
}

#[test]
fn doc_09_a_test_of_another_name_fails() {
    let tree = repository();
    tree.write("docs/spec/members.md", SPEC).write(
        "src-tauri/tests/members.rs",
        "#[test]\nfn members_001_a() {}\n#[test]\nfn members_002_b() {}\n#[test]\nfn probe() {}\n#[test]\nfn doc_1_short() {}\n#[test]\nfn doc_01x() {}\n#[test]\nfn members_003_none() {}\n#[test]\nfn doc_03_fenced() {}\n#[test]\nfn adr_0001_decision() {}\n",
    );
    tree.write(
        "src/members/a.test.ts",
        "test('DOC-01 in capitals', () => {});\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src-tauri/tests/members.rs:6: {}", unnamed("probe")),
            &format!("src-tauri/tests/members.rs:8: {}", unnamed("doc_1_short")),
            &format!("src-tauri/tests/members.rs:10: {}", unnamed("doc_01x")),
            &format!(
                "src-tauri/tests/members.rs:12: {}",
                unnamed("members_003_none")
            ),
            &format!(
                "src-tauri/tests/members.rs:14: {}",
                unnamed("doc_03_fenced")
            ),
            &format!(
                "src-tauri/tests/members.rs:16: {}",
                unnamed("adr_0001_decision")
            ),
            &format!("src/members/a.test.ts:1: {}", unnamed("DOC-01 in capitals")),
        ],
    );
}

#[test]
fn doc_09_a_behavior_with_no_test_fails() {
    let tree = repository();
    tree.write("docs/spec/members.md", SPEC)
        .write("src-tauri/tests/members.rs", "#[test]\nfn members_001_a() {}\n// fn members_002_in_a_comment\nfn members_002_helper() {}\n");
    assert_failures(
        &check(tree.root()),
        &[
            "docs/spec/members.md:6: MEMBERS-002 has no test whose name starts with `members_002_` (DOC-09)",
        ],
    );
}

#[test]
fn doc_09_a_test_of_a_window_proves_a_behavior_too() {
    let tree = repository();
    tree.write("docs/spec/members.md", SPEC)
        .write(
            "src/members/list.test.ts",
            "test('members_001_ shows the list', () => {});\n",
        )
        .write(
            "src/members/row.test.tsx",
            "it('members_002_ shows two', () => {\n  render(<Row>it's</Row>);\n});\n",
        );
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn doc_09_rows_of_behaviors_that_the_check_cannot_read_fail() {
    let tree = repository();
    tree.write(
        "docs/spec/members.md",
        &SPEC.replace("| MEMBERS-002 |", "| MEMBERS-2 |"),
    )
    .write(
        "src-tauri/tests/members.rs",
        "#[test]\nfn members_001_a() {}\n",
    );
    assert_failures(
        &check(tree.root()),
        &["docs/spec/members.md:6: `MEMBERS-2` is no ID of the form MEMBERS-NNN"],
    );
}

#[test]
fn doc_09_a_row_of_the_rules_that_the_check_cannot_read_leaves_the_others() {
    let tree = repository();
    tree.replace(
        "docs/standards/README.md",
        "| `CODE` | [code.md](code.md) |",
        "| CODE | code.md |",
    );
    tree.write(
        "xtask/src/a.rs",
        "#[test]\nfn doc_02_a() {}\n#[test]\nfn code_01_b() {}\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "docs/standards/README.md:8: `CODE` is no prefix in code font",
            &format!("xtask/src/a.rs:4: {}", unnamed("code_01_b")),
        ],
    );
}

#[test]
fn doc_09_files_whose_lines_end_with_a_carriage_return_are_read_alike() {
    let tree = Tree::repository();
    tree.windows_line_ends()
        .write("docs/spec/members.md", &SPEC.replace('\n', "\r\n"))
        .write("vite.config.ts", &SETTINGS.replace('\n', "\r\n"))
        .write(
            "src-tauri/tests/members.rs",
            "#[test]\r\nfn members_001_a() {}\r\n#[test]\r\nfn probe() {}\r\n",
        )
        .write(
            "src/members/a.test.ts",
            "it('members_002_ b', () => {});\r\n",
        );
    assert_failures(
        &check(tree.root()),
        &[&format!(
            "src-tauri/tests/members.rs:4: {}",
            unnamed("probe")
        )],
    );
}

#[test]
fn doc_09_settings_of_vitest_that_the_check_cannot_read_fail() {
    let place = "the check reads the window's tests in src/, by one `include: ['src/**/*.test.{ts,tsx}']` in vite.config.ts (DOC-09)";
    let tree = repository();
    tree.write(
        "vite.config.ts",
        "export default defineConfig({\n  root: 'web',\n  test: {\n    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],\n    exclude: ['src/members/**'],\n    dir: 'src',\n    projects: [],\n    typecheck: { only: true },\n    includeSource: ['src/**/*.ts'],\n  },\n});\n// exclude, root\nconst a = 'dir';\n",
    );
    let name = |name: &str| format!("`{name}`, which the check doesn't read: {place}");
    assert_failures(
        &check(tree.root()),
        &[
            &format!("vite.config.ts:2: {}", name("root")),
            &format!("vite.config.ts:4: an `include` that the check doesn't read: {place}"),
            &format!("vite.config.ts:5: {}", name("exclude")),
            &format!("vite.config.ts:6: {}", name("dir")),
            &format!("vite.config.ts:7: {}", name("projects")),
            &format!("vite.config.ts:8: {}", name("typecheck")),
            &format!("vite.config.ts:9: {}", name("includeSource")),
        ],
    );

    let tree = repository();
    tree.write(
        "vite.config.ts",
        "export default {\n  test: { include: [\"src/**/*.test.{ts,tsx}\"] },\n  other: { include: ['src/**/*.test.{ts,tsx}'] },\n};\n",
    )
    .write("vitest.config.mts", "export default {};\n");
    assert_failures(
        &check(tree.root()),
        &[
            &format!("vite.config.ts:3: an `include` that the check doesn't read: {place}"),
            &format!("vitest.config.mts: settings of vitest that the check doesn't read: {place}"),
        ],
    );

    let tree = repository();
    tree.write(
        "vite.config.ts",
        "export default { test: { include: ['src/**/*.test.ts'] } };\n",
    );
    assert_failures(
        &check(tree.root()),
        &[&format!(
            "vite.config.ts:1: an `include` that the check doesn't read: {place}"
        )],
    );

    let tree = repository();
    tree.write("vite.config.ts", "export default { test: {} };\n");
    assert_failures(
        &check(tree.root()),
        &[&format!("vite.config.ts: holds no `include`: {place}")],
    );
    tree.remove("vite.config.ts");
    assert_eq!(check(tree.root()).len(), 1);
}
