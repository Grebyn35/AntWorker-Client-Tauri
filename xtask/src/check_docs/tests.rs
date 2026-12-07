use super::check;
use crate::fixture::{Tree, assert_failures};

/// An ADR of `number` whose status is `status`, with a link and an ID that resolve to nothing.
fn adr(number: u32, status: &str) -> String {
    format!(
        "# ADR-{number:04}: A decision\n\n## Context\n\nDOC-77 and [gone](gone.md), `Gone-1.dc.html`.\n\n## Decision\n\nWhat.\n\n## Consequences\n\nThen.\n\n## Status\n\n{status}\n"
    )
}

#[test]
fn doc_12_a_repository_whose_documents_follow_the_rules_passes() {
    assert_failures(&check(Tree::repository().root()), &[]);
}

#[test]
fn doc_12_an_accepted_adr_keeps_its_text_and_a_proposed_one_is_read() {
    let tree = Tree::repository();
    tree.write("design/export/Desk-01-Window.dc.html", "");
    tree.write("docs/adr/0002-b.md", &adr(2, "Accepted."))
        .write("docs/adr/0003-c.md", &adr(3, "Superseded by ADR-0002."))
        .write("docs/adr/0004-d.md", &adr(4, "Proposed."));
    assert_failures(
        &check(tree.root()),
        &[
            "docs/adr/0004-d.md:5: the link to `gone.md` names docs/adr/gone.md, which doesn't exist (DOC-12)",
            "docs/adr/0004-d.md:5: `Gone-1.dc.html` names no board of design/export (DOC-12)",
            "docs/adr/0004-d.md:5: `DOC-77` is no rule: no file of rules gives it a heading (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_an_adr_whose_status_is_unread_is_read_and_fails() {
    let tree = Tree::repository();
    tree.write("docs/adr/0002-b.md", &adr(2, "Accepted, mostly."));
    let failures = check(tree.root());
    assert_eq!(failures.len(), 3, "{failures:?}");
}

#[test]
fn doc_12_failures_of_reading_the_rules_and_the_areas_are_reported() {
    let tree = Tree::repository();
    tree.replace(
        "docs/standards/README.md",
        "| Check | Meaning |",
        "| Kind | Meaning |",
    );
    tree.replace(
        "docs/plan.md",
        "| `shell` | The device |",
        "| shell | The device |",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "docs/standards/README.md: the README holds no one table of the columns [\"Check\", \"Meaning\"]",
            "docs/plan.md:14: the cell `shell` is no area's name in code font",
        ],
    );
}

#[test]
fn doc_05_a_document_outside_the_set_fails_through_the_check() {
    let tree = Tree::repository();
    tree.write("docs/notes.md", "[gone](gone.md) DOC-77\n");
    assert_failures(
        &check(tree.root()),
        &["docs/notes.md: a document that DOC-05 doesn't list: the set of documents is closed"],
    );
}

#[test]
fn doc_08_documents_whose_lines_end_with_a_carriage_return_are_read_alike() {
    let tree = Tree::empty();
    for (path, text) in crate::fixture::REPOSITORY {
        tree.write(path, &text.replace('\n', "\r\n"));
    }
    tree.write(
        "docs/adr/0002-b.md",
        &adr(2, "Proposed.").replace('\n', "\r\n"),
    );
    assert_failures(
        &check(tree.root()),
        &[
            "docs/adr/0002-b.md:5: the link to `gone.md` names docs/adr/gone.md, which doesn't exist (DOC-12)",
            "docs/adr/0002-b.md:5: `DOC-77` is no rule: no file of rules gives it a heading (DOC-12)",
        ],
    );
}
