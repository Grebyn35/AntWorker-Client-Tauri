use super::check;
use crate::fixture::{Tree, assert_failures};

fn run(tree: &Tree, documents: &[&str]) -> Vec<crate::failure::Failure> {
    check(tree.root(), documents)
}

#[test]
fn doc_08_tables_and_headings_of_their_shape_pass() {
    let tree = Tree::empty();
    tree.write(
        "docs/guides/a.md",
        "# A\n\n## B\n\n### C\n\nText.\n\n| A | B \\| C |\n|---|:---:|\n| 1 | 2 |\n\n```\n## Not a heading\n| not | a table\n```\n\n## D\n\n| A |\n|---|\n| 1 |\n",
    );
    assert_failures(&run(&tree, &["docs/guides/a.md"]), &[]);
}

#[test]
fn doc_08_a_table_without_its_delimiter_row_fails() {
    let tree = Tree::empty();
    tree.write("docs/guides/a.md", "# A\n\n| A | B |\n| 1 | 2 |\n");
    assert_failures(
        &run(&tree, &["docs/guides/a.md"]),
        &[
            "docs/guides/a.md:4: a table's second line is no delimiter row of as many cells as its header",
        ],
    );
}

#[test]
fn doc_08_a_row_of_another_number_of_cells_fails() {
    let tree = Tree::empty();
    tree.write(
        "docs/guides/a.md",
        "# A\n\n| A | B |\n|---|---|\n| 1 | 2 \\| 3 |\n| 1 | 2 | 3 |\n",
    );
    assert_failures(
        &run(&tree, &["docs/guides/a.md"]),
        &["docs/guides/a.md:6: a table row of 3 cells under a header of 2"],
    );
}

#[test]
fn doc_08_each_line_of_a_table_that_no_pipe_ends_fails() {
    let tree = Tree::empty();
    tree.write(
        "docs/guides/a.md",
        "# A\n\n| A | B\n|---|---|\n| 1 | 2 \\|\n",
    );
    let failures = run(&tree, &["docs/guides/a.md"]);
    let lines: Vec<String> = failures.iter().map(ToString::to_string).collect();
    assert!(
        lines.contains(
            &"docs/guides/a.md:3: a line of a table that no `|` ends (DOC-08)".to_owned()
        ),
        "{lines:?}"
    );
    assert!(
        lines.contains(
            &"docs/guides/a.md:5: a line of a table that no `|` ends (DOC-08)".to_owned()
        ),
        "{lines:?}"
    );
}

#[test]
fn doc_08_a_line_right_under_a_table_fails_and_a_blank_one_or_the_end_passes() {
    let tree = Tree::empty();
    tree.write(
        "docs/guides/a.md",
        "# A\n\n| A |\n|---|\n| 1 |\nText.\n\n| A |\n|---|\n| 1 |\n\nText.\n\n| A |\n|---|\n| 1 |",
    );
    assert_failures(
        &run(&tree, &["docs/guides/a.md"]),
        &["docs/guides/a.md:6: a line right under a table: a blank line follows a table (DOC-08)"],
    );
}

#[test]
fn doc_08_a_table_with_no_row_fails_outside_a_spec_and_the_changelog() {
    let tree = Tree::empty();
    let text = "# A\n\n## B\n\n| A |\n|---|\n";
    for path in [
        "docs/guides/a.md",
        "docs/spec/README.md",
        "docs/spec/members.md",
        "CHANGELOG.md",
    ] {
        tree.write(path, text);
    }
    let failure = "a table with no row under its delimiter row (DOC-08)";
    assert_failures(
        &run(
            &tree,
            &[
                "docs/guides/a.md",
                "docs/spec/README.md",
                "docs/spec/members.md",
                "CHANGELOG.md",
            ],
        ),
        &[
            &format!("docs/guides/a.md:5: {failure}"),
            &format!("docs/spec/README.md:5: {failure}"),
        ],
    );
}

#[test]
fn doc_08_a_heading_with_no_text_before_the_next_of_its_level_fails_outside_a_spec_and_the_changelog()
 {
    let tree = Tree::empty();
    let text = "# A\n\n## B\n\n## C\n\n### D\n\nText.\n\n## E\n\n```\n```\n\n## F\n";
    for path in ["docs/guides/a.md", "docs/spec/members.md", "CHANGELOG.md"] {
        tree.write(path, text);
    }
    let failure = "a heading with no text under it before the next heading of its level (DOC-08)";
    assert_failures(
        &run(
            &tree,
            &["docs/guides/a.md", "docs/spec/members.md", "CHANGELOG.md"],
        ),
        &[
            &format!("docs/guides/a.md:3: {failure}"),
            &format!("docs/guides/a.md:16: {failure}"),
        ],
    );
}

#[test]
fn doc_08_a_document_that_the_check_isnt_given_is_not_read() {
    let tree = Tree::empty();
    tree.write("docs/adr/0002-a.md", "# A\n\n## B\n\n| A |\n|---|\n");
    assert_failures(&run(&tree, &[]), &[]);
}
