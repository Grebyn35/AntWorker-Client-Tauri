use super::{check, read_retired};
use crate::failure::Failure;
use crate::fixture::{Tree, assert_failures};
use crate::repo;
use crate::walk;

fn run(tree: &Tree) -> Vec<Failure> {
    let files = walk::files(tree.root()).expect("the tree is read");
    let (areas, failures) = repo::areas(tree.root(), &files);
    assert!(failures.is_empty(), "{failures:?}");
    check(tree.root(), &files, &areas)
}

const SPEC: &str = "docs/spec/members.md";

/// A spec of `members` that passes, with the behaviors `behaviors` after the line `retired`.
fn spec(retired: &str, behaviors: &str) -> String {
    format!(
        "# Members\n\n## Purpose\n\nThe list.\n\n## Contract\n\n`GET /v1/members`: MEMBERS-001.\n\n## Boards\n\nNone.\n\n## Behaviors\n\n{retired}\n\n\
         | ID | Behavior | Rules | Test prefix |\n|---|---|---|---|\n{behaviors}\n## Design\n\nNone. Nothing to add.\n\n## Open design questions\n\nNone.\n"
    )
}

const ROWS: &str = "| MEMBERS-001 | One. | DOC-01 | `members_001_` |\n| MEMBERS-003 | Three. | DOC-01 | `members_003_` |\n";

/// A repository that holds `text` as the spec of `members`, which the spec README links.
fn with_spec(text: &str) -> Tree {
    let tree = Tree::repository();
    tree.write(SPEC, text).write(
        "docs/spec/README.md",
        "# Area specs\n\n## Specs\n\n- [members](members.md#purpose)\n",
    );
    tree
}

/// The line of `text` that holds `needle`.
fn line(text: &str, needle: &str) -> usize {
    text.lines()
        .position(|line| line.contains(needle))
        .expect("the text holds it")
        + 1
}

#[test]
fn doc_08_a_spec_of_the_format_passes() {
    let text = spec("ID 002 is retired.", ROWS);
    assert_failures(&run(&with_spec(&text)), &[]);
    let tree = with_spec(&spec("IDs 002, 004 and 005 are retired.", ROWS));
    assert_failures(&run(&tree), &[]);
}

#[test]
fn doc_08_a_spec_of_no_area_fails() {
    let tree = with_spec(&spec("ID 002 is retired.", ROWS));
    tree.write(
        "docs/spec/README.md",
        "## Specs\n\n[a](members.md) [b](others.md)\n",
    );
    tree.write(
        "docs/spec/others.md",
        &spec("ID 002 is retired.", ROWS)
            .replace("MEMBERS-", "OTHERS-")
            .replace("members_", "others_"),
    );
    assert_failures(
        &run(&tree),
        &["docs/spec/others.md: a spec of `others`, which is no area (DOC-08)"],
    );
}

#[test]
fn doc_08_the_sections_follow_the_area_of_the_plan() {
    let without = spec("ID 002 is retired.", ROWS)
        .replace("## Contract\n\n`GET /v1/members`: MEMBERS-001.\n\n", "");
    let tree = with_spec(&without);
    assert_failures(
        &run(&tree),
        &[
            "docs/spec/members.md: the sections are [\"Purpose\", \"Boards\", \"Behaviors\", \"Design\", \"Open design questions\"], where the spec of `members` has [\"Purpose\", \"Contract\", \"Boards\", \"Behaviors\", \"Design\", \"Open design questions\"] (DOC-08)",
        ],
    );
    let shell = spec("ID 002 is retired.", ROWS)
        .replace("MEMBERS-", "SHELL-")
        .replace("members_", "shell_");
    let tree = Tree::repository();
    tree.write("docs/spec/shell.md", &shell)
        .write("docs/spec/README.md", "## Specs\n\n[shell](shell.md)\n");
    assert_failures(
        &run(&tree),
        &[
            "docs/spec/shell.md: the sections are [\"Purpose\", \"Contract\", \"Boards\", \"Behaviors\", \"Design\", \"Open design questions\"], where the spec of `shell` has [\"Purpose\", \"Boards\", \"Behaviors\", \"Design\", \"Open design questions\"] (DOC-08)",
        ],
    );
    tree.remove("docs/plan.md");
    assert_failures(&run(&tree), &[]);
}

#[test]
fn doc_08_sections_out_of_order_or_more_fail() {
    let swapped = spec("ID 002 is retired.", ROWS)
        .replace("## Design\n", "## Notes\n\nA note.\n\n## Design\n");
    let failures = run(&with_spec(&swapped));
    assert_eq!(failures.len(), 1, "{failures:?}");
    assert!(failures[0].message.starts_with(
        "the sections are [\"Purpose\", \"Contract\", \"Boards\", \"Behaviors\", \"Notes\""
    ));
}

#[test]
fn doc_08_an_empty_section_fails() {
    let text =
        spec("ID 002 is retired.", ROWS).replace("## Boards\n\nNone.\n", "## Boards\n\n   \n");
    assert_failures(
        &run(&with_spec(&text)),
        &[&format!(
            "docs/spec/members.md:{}: the section Boards is empty: one with nothing reads `None.` (DOC-08)",
            line(&text, "## Boards")
        )],
    );
}

#[test]
fn doc_08_a_row_of_behaviors_that_the_check_cannot_read_fails() {
    for id in [
        "MEMBER-001",
        "MEMBERS-01",
        "MEMBERS-0001",
        "`MEMBERS-001`",
        "members-001",
        "MEMBERS-001.",
    ] {
        let rows = format!(
            "| {id} | One. | DOC-01 | `members_001_` |\n| MEMBERS-003 | Three. | DOC-01 | `members_003_` |\n"
        );
        let text = spec("IDs 001 and 002 are retired.", &rows);
        let failures = run(&with_spec(&text));
        let expected = format!(
            "docs/spec/members.md:{}: `{}` is no ID of the form MEMBERS-NNN",
            line(&text, "| One."),
            id
        );
        assert_failures(&failures, &[&expected]);
    }
}

#[test]
fn doc_08_a_table_of_behaviors_with_other_columns_fails() {
    let text = spec("ID 002 is retired.", ROWS).replace(
        "| ID | Behavior | Rules | Test prefix |",
        "| ID | Behavior | Test prefix | Rules |",
    );
    let failures = run(&with_spec(&text));
    assert!(
        failures.iter().any(|failure| failure
            .message
            .starts_with("a table of Behaviors whose columns are not")),
        "{failures:?}"
    );
}

#[test]
fn doc_08_a_test_prefix_other_than_the_ids_fails() {
    for cell in [
        "members_001_",
        "`members_01_`",
        "`members_001`",
        "`MEMBERS_001_`",
        "`members_001_` ",
    ] {
        let rows = format!(
            "| MEMBERS-001 | One. | DOC-01 | {cell} |\n| MEMBERS-003 | Three. | DOC-01 | `members_003_` |\n"
        );
        let text = spec("ID 002 is retired.", &rows);
        let failures = run(&with_spec(&text));
        if cell.trim() == "`members_001_`" {
            assert_failures(&failures, &[]);
            continue;
        }
        assert_failures(
            &failures,
            &[&format!(
                "docs/spec/members.md:{}: the test prefix of MEMBERS-001 is `members_001_` (DOC-08)",
                line(&text, "| One.")
            )],
        );
    }
}

#[test]
fn doc_08_an_id_of_two_rows_fails() {
    let rows = format!("{ROWS}| MEMBERS-001 | Again. | DOC-01 | `members_001_` |\n");
    let text = spec("ID 002 is retired.", &rows);
    assert_failures(
        &run(&with_spec(&text)),
        &[&format!(
            "docs/spec/members.md:{}: a second row of MEMBERS-001 (DOC-08)",
            line(&text, "Again.")
        )],
    );
}

#[test]
fn doc_08_numbers_that_are_neither_or_both_fail() {
    let gap = spec("ID 005 is retired.", ROWS);
    assert_failures(
        &run(&with_spec(&gap)),
        &[
            "docs/spec/members.md: 002 is no behavior's and is not retired (DOC-08)",
            "docs/spec/members.md: 004 is no behavior's and is not retired (DOC-08)",
        ],
    );
    let both = spec("IDs 002 and 003 are retired.", ROWS);
    assert_failures(
        &run(&with_spec(&both)),
        &[&format!(
            "docs/spec/members.md: 003 is a behavior's and is retired at line {} too (DOC-08)",
            line(&both, "retired.")
        )],
    );
    let twice = spec("IDs 002, 004 and 004 are retired.", ROWS);
    assert_failures(
        &run(&with_spec(&twice)),
        &["docs/spec/members.md: 004 is retired twice (DOC-08)"],
    );
}

#[test]
fn doc_08_a_line_of_retired_ids_that_is_not_first_or_not_of_the_form_fails() {
    let message = "retired IDs are named first in Behaviors, as `ID 009 is retired.` or `IDs 014 and 015 are retired.` (DOC-08)";
    for retired in [
        "IDs 002 is retired.",
        "ID 2 is retired.",
        "IDs 002, 004 are retired.",
        "IDs 002 and 004 and 005 are retired.",
        "ID 002 is retired",
        "IDs 002, 004, and 005 are retired.",
    ] {
        let text = spec(retired, ROWS);
        let failures = run(&with_spec(&text));
        assert!(
            failures.contains(&Failure::at(SPEC, line(&text, retired), message)),
            "{retired}: {failures:?}"
        );
    }
    let late = spec("Some text first.", &format!("{ROWS}\nID 002 is retired.\n"));
    let failures = run(&with_spec(&late));
    assert!(
        failures.contains(&Failure::at(SPEC, line(&late, "ID 002"), message)),
        "{failures:?}"
    );
}

#[test]
fn doc_08_the_three_forms_of_retired_ids_are_read() {
    assert_eq!(read_retired("ID 009 is retired."), Some(vec![9]));
    assert_eq!(
        read_retired("IDs 014 and 015 are retired."),
        Some(vec![14, 15])
    );
    assert_eq!(
        read_retired("IDs 003, 014 and 015 are retired."),
        Some(vec![3, 14, 15])
    );
    assert_eq!(
        read_retired("IDs 003, 014, 015 and 016 are retired."),
        Some(vec![3, 14, 15, 16])
    );
    assert_eq!(read_retired("ID 009 and 010 is retired."), None);
}

#[test]
fn doc_08_a_spec_that_the_readme_doesnt_link_fails() {
    let tree = with_spec(&spec("ID 002 is retired.", ROWS));
    tree.write("docs/spec/README.md", "# Area specs\n\n## Specs\n\n[elsewhere](../plan.md)\n\n## Other\n\n[members](members.md)\n");
    assert_failures(
        &run(&tree),
        &[
            "docs/spec/members.md: no link of the section `## Specs` of docs/spec/README.md names the spec (DOC-08)",
        ],
    );
    tree.write(
        "docs/spec/README.md",
        "# Area specs\n\n[members](members.md)\n",
    );
    assert_failures(
        &run(&tree),
        &[
            "docs/spec/README.md: no one section `## Specs` links the specs (DOC-08)",
            "docs/spec/members.md: no link of the section `## Specs` of docs/spec/README.md names the spec (DOC-08)",
        ],
    );
}
