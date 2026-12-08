use super::{CI, check};
use crate::fixture::{Tree, assert_failures};
use crate::repo::standards;

/// The rules of the fixture's repository, with CODE-01's `Check` line naming `lint` and
/// `ci: check-docs`, and the table of the checks that lists them.
fn tree() -> Tree {
    let tree = Tree::repository();
    tree.replace(
        "docs/standards/code.md",
        "- Check: `review`.",
        "- Check: `lint`, `ci: check-docs`, and `review`.",
    )
    .write(
        CI,
        "# CI\n\n## The checks\n\n| Check | Task | Enforces |\n|---|---|---|\n| The documents | `check-docs` | DOC-02, CODE-01 |\n| The lints | `lint` | CODE-01 |\n",
    )
    .write("justfile", "set shell := [\"sh\"]\nversion := \"1\"\n\n# Checks.\ncheck-docs:\n    true\n\nlint target=\"\": check-docs\n    true\n");
    tree
}

fn run(tree: &Tree) -> Vec<crate::failure::Failure> {
    let (standards, read) = standards::read(tree.root());
    assert!(read.is_empty(), "{read:?}");
    check(tree.root(), &standards)
}

#[test]
fn doc_12_a_table_with_a_row_of_each_task_that_lists_its_rules_passes() {
    assert_failures(&run(&tree()), &[]);
}

#[test]
fn doc_12_a_rule_that_a_row_doesnt_list_or_a_rule_that_doesnt_name_the_row_fails() {
    let tree = tree();
    tree.replace(
        CI,
        "| `check-docs` | DOC-02, CODE-01 |",
        "| `check-docs` | DOC-02 |",
    )
    .replace(CI, "| `lint` | CODE-01 |", "| `lint` | CODE-01, DOC-02 |");
    assert_failures(
        &run(&tree),
        &[
            "docs/operations/ci.md:7: the row of `check-docs` doesn't list CODE-01, whose Check names it (DOC-12)",
            "docs/operations/ci.md:8: the row of `lint` lists DOC-02, whose Check doesn't name it (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_a_task_that_a_rule_names_and_no_row_does_fails() {
    let tree = tree();
    tree.replace(CI, "| The lints | `lint` | CODE-01 |\n", "");
    assert_failures(
        &run(&tree),
        &[
            "docs/operations/ci.md:5: no row names `lint`, which the Check of CODE-01 names (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_a_row_whose_task_or_whose_rules_the_check_cant_read_fails() {
    let tree = tree();
    tree.replace(
        CI,
        "| The lints | `lint` | CODE-01 |\n",
        "| The lints | `lint` | CODE-01 |\n| A task | `version` | CODE-01 |\n| Two | `lint`, `check-docs` | CODE-01 |\n| Words | `lint` | CODE-01 and DOC-02 |\n| Spaces | `lint` | CODE-01 ,  DOC-02 |\n| Two | `lint` | CODE-01,  DOC-02 |\n",
    );
    assert_failures(
        &run(&tree),
        &[
            "docs/operations/ci.md:9: `version` is no task of the justfile in code font (DOC-12)",
            "docs/operations/ci.md:10: `lint`, `check-docs` is no task of the justfile in code font (DOC-12)",
            "docs/operations/ci.md:11: CODE-01 and DOC-02 is not one ID or more of a rule's form, with one `, ` between each two and nothing else (DOC-12)",
            "docs/operations/ci.md:12: CODE-01 ,  DOC-02 is not one ID or more of a rule's form, with one `, ` between each two and nothing else (DOC-12)",
            "docs/operations/ci.md:13: CODE-01,  DOC-02 is not one ID or more of a rule's form, with one `, ` between each two and nothing else (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_a_document_without_the_section_or_its_table_fails() {
    let tree = tree();
    tree.write(CI, "# CI\n\n## Other\n\nText.\n");
    assert_failures(
        &run(&tree),
        &[
            "docs/operations/ci.md: no one section `## The checks` with one table of the columns [\"Check\", \"Task\", \"Enforces\"] (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_a_table_of_the_section_that_cant_be_read_fails_with_its_own_failure() {
    let tree = tree();
    tree.replace(
        CI,
        "| The lints | `lint` | CODE-01 |\n",
        "| The lints | `lint` | CODE-01 |\n\n| A | B |\n| a | b |\n",
    );
    assert_failures(
        &run(&tree),
        &[
            "docs/operations/ci.md:11: a table's second line is no delimiter row of as many cells as its header",
        ],
    );
}
