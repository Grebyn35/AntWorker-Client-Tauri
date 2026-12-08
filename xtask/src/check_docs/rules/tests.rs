use super::{check, is_kind};
use crate::failure::Failure;
use crate::fixture::{Tree, assert_failures};
use crate::repo::standards;
use crate::walk;

fn run(tree: &Tree) -> Vec<Failure> {
    let files = walk::files(tree.root()).expect("the tree is read");
    let (standards, failures) = standards::read(tree.root());
    assert!(failures.is_empty(), "{failures:?}");
    check(tree.root(), &files, &standards)
}

/// A tree whose file of `CODE` rules is `rules`.
fn with_code(rules: &str) -> Tree {
    let tree = Tree::repository();
    tree.write("docs/standards/code.md", &format!("# Code\n\n{rules}"));
    tree
}

const CHECK_LINE: &str = "the line after the reason starts `- Check: ` and a kind of check: `compiler`, `lint`, `ci: <task>`, `test`, `review` (DOC-08)";

#[test]
fn doc_08_rules_of_the_format_pass() {
    let tree = with_code(
        "Intro of the file.\n\n## A group\n\n### CODE-01 A rule\n\nA statement.\n\n| A | B |\n|---|---|\n| a | b |\n\n- a list of the statement\n- Why: a reason.\n- Check: `ci: check-lines` and `review`.\n  - `review`: the rest.\n\n### CODE-12 Another\nA statement.\n- Why: a reason.\n- Check: `compiler`.\n",
    );
    assert_failures(&run(&tree), &[]);
}

#[test]
fn doc_08_a_heading_of_another_form_fails() {
    let message = "a rule's heading is `### CODE-N Name`, with the prefix of its file (DOC-08)";
    for heading in [
        "### DOC-03 Of another prefix",
        "### CODE-01",
        "### CODE-1a Name",
        "### code-01 Name",
        "### CODE01 Name",
        "### A heading",
    ] {
        let tree = with_code(&format!(
            "{heading}\nA statement.\n- Why: a reason.\n- Check: `test`.\n"
        ));
        assert_failures(
            &run(&tree),
            &[&format!("docs/standards/code.md:3: {message}")],
        );
    }
}

#[test]
fn doc_08_a_rule_with_no_reason_or_no_statement_fails() {
    let tree = with_code(
        "### CODE-01 A\nA statement.\n- Check: `test`.\n\n### CODE-02 B\n\n- Why: a reason.\n- Check: `test`.\n\n### CODE-03 C\nA statement.\n- Why:   \n- Check: `test`.\n\n### CODE-04 D\nA statement.\n```\n- Why: fenced.\n```\n- Check: `test`.\n\n### CODE-05 E\nA statement.\n- Why: \t\n- Check: `test`.\n",
    );
    assert_failures(
        &run(&tree),
        &[
            "docs/standards/code.md:3: the rule has no line `- Why: ` and its reason (DOC-08)",
            "docs/standards/code.md:7: the rule has no statement before its reason (DOC-08)",
            "docs/standards/code.md:12: the rule has no line `- Why: ` and its reason (DOC-08)",
            "docs/standards/code.md:17: the rule has no line `- Why: ` and its reason (DOC-08)",
            "docs/standards/code.md:24: the rule has no line `- Why: ` and its reason (DOC-08)",
        ],
    );
}

#[test]
fn doc_08_a_check_line_that_names_no_kind_first_fails() {
    for line in [
        "- Check: review.",
        "- Check: `reviewed`.",
        "- Check: see `review`.",
        "- Check: `ci:`.",
        "- Check: `ci: two words`.",
        "- Check: `ci: <task>`x",
        "- Checks: `review`.",
        "",
    ] {
        let tree = with_code(&format!(
            "### CODE-01 A\nA statement.\n- Why: a reason.\n{line}\n"
        ));
        assert_failures(
            &run(&tree),
            &[&format!("docs/standards/code.md:6: {CHECK_LINE}")],
        );
    }
}

#[test]
fn doc_08_a_check_line_that_is_not_right_after_the_reason_fails() {
    let tree = with_code("### CODE-01 A\nA statement.\n- Why: a reason.\n\n- Check: `test`.\n");
    assert_failures(
        &run(&tree),
        &[&format!("docs/standards/code.md:6: {CHECK_LINE}")],
    );
    let last = with_code("### CODE-01 A\nA statement.\n- Why: a reason.");
    assert_failures(
        &run(&last),
        &[&format!("docs/standards/code.md:5: {CHECK_LINE}")],
    );
}

#[test]
fn doc_08_text_after_the_check_line_fails() {
    let tree = with_code(
        "### CODE-01 A\nA statement.\n- Why: a reason.\n- Check: `test`.\n  - nested\n\nA paragraph.\n- an item\n",
    );
    assert_failures(
        &run(&tree),
        &[
            "docs/standards/code.md:9: a line after the rule's Check line that is not nested under it (DOC-08)",
            "docs/standards/code.md:10: a line after the rule's Check line that is not nested under it (DOC-08)",
        ],
    );
}

#[test]
fn doc_08_an_id_of_two_rules_fails() {
    let tree = with_code(
        "### CODE-01 A\nA.\n- Why: a.\n- Check: `test`.\n\n### CODE-01 B\nB.\n- Why: b.\n- Check: `test`.\n",
    );
    assert_failures(
        &run(&tree),
        &[
            "docs/standards/code.md:8: CODE-01 is the ID of the rule at docs/standards/code.md:3 too (DOC-08)",
        ],
    );
}

#[test]
fn doc_08_a_file_of_rules_that_the_table_doesnt_name_fails() {
    let tree = Tree::repository();
    tree.write("docs/standards/ui.md", "# UI\n")
        .write("docs/standards/notes.txt", "");
    assert_failures(
        &run(&tree),
        &[
            "docs/standards/ui.md: a file of rules that no row of docs/standards/README.md's table of files names (DOC-08)",
        ],
    );
}

#[test]
fn doc_08_a_kind_with_a_name_takes_a_name_of_no_space() {
    let kinds = [
        "review".to_owned(),
        "ci: <task>".to_owned(),
        "a <x> b".to_owned(),
    ];
    assert!(is_kind("review", &kinds));
    assert!(is_kind("ci: check-docs", &kinds));
    assert!(is_kind("a y b", &kinds));
    assert!(!is_kind("ci: ", &kinds));
    assert!(!is_kind("ci:check", &kinds));
    assert!(!is_kind("a y z b", &kinds));
    assert!(!is_kind("Review", &kinds));
    assert!(!is_kind("ci: <task>", &kinds));
    assert!(!is_kind("ci: a.b", &kinds));
}

#[test]
fn doc_08_a_readme_whose_tables_the_check_cannot_read_fails() {
    let tree = Tree::repository();
    tree.replace(
        "docs/standards/README.md",
        "| `CODE` | [code.md](code.md) |",
        "| CODE | code.md |",
    );
    tree.replace("docs/standards/README.md", "| `lint` |", "| lint |");
    let (standards, failures) = standards::read(tree.root());
    assert_failures(
        &failures,
        &[
            "docs/standards/README.md:8: `CODE` is no prefix in code font",
            "docs/standards/README.md:19: `lint` is no kind of check in code font",
        ],
    );
    let prefixes: Vec<&str> = standards
        .files
        .iter()
        .map(|file| file.prefix.as_str())
        .collect();
    assert_eq!(
        prefixes,
        ["DOC"],
        "a row that the check reads still gives its file"
    );
    assert_eq!(
        standards.kinds,
        ["compiler", "ci: <task>", "test", "review"]
    );
    let tree = Tree::repository();
    tree.replace(
        "docs/standards/README.md",
        "| `CODE` | [code.md](code.md) |",
        "| `CODE` | [code.md](../code.md) |",
    );
    assert_failures(
        &standards::read(tree.root()).1,
        &[
            "docs/standards/README.md:8: `[code.md](../code.md)` is no link to a file of docs/standards",
        ],
    );
    let tree = Tree::repository();
    tree.replace(
        "docs/standards/README.md",
        "| Check | Meaning |",
        "| Check | Meaning | More |",
    );
    assert_failures(
        &standards::read(tree.root()).1,
        &[
            "docs/standards/README.md:17: a table's second line is no delimiter row of as many cells as its header",
        ],
    );
    let tree = Tree::repository();
    tree.replace(
        "docs/standards/README.md",
        "| Prefix | File | Covers |",
        "| Prefix | Path | Covers |",
    );
    let (standards, failures) = standards::read(tree.root());
    assert_failures(
        &failures,
        &[
            "docs/standards/README.md: the README holds no one table of the columns [\"Prefix\", \"File\", \"Covers\"]",
        ],
    );
    assert!(standards.rules.is_empty());
}
