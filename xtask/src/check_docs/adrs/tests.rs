use super::check;
use crate::failure::Failure;
use crate::fixture::{Tree, adr, assert_failures};
use crate::repo::adrs;
use crate::walk;

fn run(tree: &Tree) -> Vec<Failure> {
    let files = walk::files(tree.root()).expect("the tree is read");
    check(tree.root(), &files, &adrs::read(tree.root(), &files))
}

#[test]
fn doc_10_adrs_of_the_format_pass() {
    let tree = Tree::repository();
    tree.write(
        "docs/adr/0001-a-decision.md",
        &adr(1, "Why.", "Superseded by ADR-0003."),
    )
    .write("docs/adr/0002-b2-decision.md", &adr(2, "Why.", "Proposed."))
    .write("docs/adr/0003-c.md", &adr(3, "Why.", "Accepted."));
    assert_failures(&run(&tree), &[]);
}

#[test]
fn doc_10_a_file_of_another_name_fails() {
    let message = "an ADR's file is named `NNNN-<slug>.md`, with a slug of lowercase words that `-` joins (DOC-10)";
    for name in [
        "2-b.md",
        "0002_b.md",
        "0002-B.md",
        "0002-.md",
        "0002-b--c.md",
        "00002-b.md",
        "0002.md",
    ] {
        let tree = Tree::repository();
        tree.write(&format!("docs/adr/{name}"), &adr(2, "Why.", "Proposed."));
        let failures = run(&tree);
        assert!(
            failures.contains(&Failure::file(&format!("docs/adr/{name}"), message)),
            "{name}: {failures:?}"
        );
    }
}

#[test]
fn doc_10_a_first_line_of_another_form_fails() {
    for first in [
        "# ADR-0002: ",
        "# ADR-0003: A decision",
        "# ADR-2: A decision",
        "ADR-0002: A decision",
        "# ADR-0002 A decision",
    ] {
        let tree = Tree::repository();
        tree.write(
            "docs/adr/0002-b.md",
            &adr(2, "Why.", "Proposed.").replacen("# ADR-0002: A decision", first, 1),
        );
        assert_failures(
            &run(&tree),
            &[
                "docs/adr/0002-b.md:1: the first line is `# ADR-0002: ` and the ADR's title (DOC-10)",
            ],
        );
    }
}

#[test]
fn doc_10_sections_of_another_order_fail() {
    let tree = Tree::repository();
    let swapped = adr(2, "Why.", "Proposed.").replace(
        "## Decision\n\nWhat.\n\n## Consequences",
        "## Consequences\n\nThen.\n\n## Decision",
    );
    tree.write("docs/adr/0002-b.md", &swapped);
    assert_failures(
        &run(&tree),
        &[
            "docs/adr/0002-b.md: the sections are [\"Context\", \"Consequences\", \"Decision\", \"Status\"], where an ADR has [\"Context\", \"Decision\", \"Consequences\", \"Status\"] (DOC-10)",
        ],
    );
    let more = adr(2, "Why.", "Proposed.").replace("## Status", "## Notes\n\nA note.\n\n## Status");
    tree.write("docs/adr/0002-b.md", &more);
    assert_eq!(run(&tree).len(), 1);
}

#[test]
fn doc_10_a_status_of_another_text_fails() {
    for (status, message) in [
        (
            "Accepted",
            "the status `Accepted` is none of `Proposed.`, `Accepted.` and `Superseded by ADR-NNNN.` (DOC-10)",
        ),
        (
            "Accepted. Later superseded.",
            "the status `Accepted. Later superseded.` is none of `Proposed.`, `Accepted.` and `Superseded by ADR-NNNN.` (DOC-10)",
        ),
        (
            "Superseded by ADR-9.",
            "the status `Superseded by ADR-9.` is none of `Proposed.`, `Accepted.` and `Superseded by ADR-NNNN.` (DOC-10)",
        ),
        (
            "Superseded by ADR-0007.",
            "the status names ADR-0007, which is no other ADR (DOC-10)",
        ),
        (
            "Superseded by ADR-0002.",
            "the status names ADR-0002, which is no other ADR (DOC-10)",
        ),
    ] {
        let tree = Tree::repository();
        tree.write("docs/adr/0002-b.md", &adr(2, "Why.", status));
        assert_failures(&run(&tree), &[&format!("docs/adr/0002-b.md: {message}")]);
    }
}

#[test]
fn doc_10_a_status_over_several_lines_is_read_as_one() {
    let tree = Tree::repository();
    tree.write(
        "docs/adr/0002-b.md",
        &adr(2, "Why.", "Superseded by\nADR-0001."),
    );
    assert_failures(&run(&tree), &[]);
}

#[test]
fn doc_10_a_number_of_two_adrs_or_a_gap_fails() {
    let tree = Tree::repository();
    tree.write("docs/adr/0001-again.md", &adr(1, "Why.", "Proposed."))
        .write("docs/adr/0004-d.md", &adr(4, "Why.", "Proposed."));
    let failures = run(&tree);
    assert_failures(
        &failures,
        &[
            "docs/adr/0001-again.md: a second ADR of the number 0001 (DOC-10)",
            "docs/adr: no ADR has the number 0002: the numbers run from 0001 with no gap (DOC-10)",
            "docs/adr: no ADR has the number 0003: the numbers run from 0001 with no gap (DOC-10)",
        ],
    );
}

#[test]
fn doc_10_an_adr_that_cant_be_read_fails_with_what_the_reading_gave() {
    let tree = Tree::repository();
    tree.write_bytes("docs/adr/0002-b.md", b"# ADR-0002: \xff\n");
    let error = tree.text_error("docs/adr/0002-b.md");

    assert_failures(
        &run(&tree),
        &[&format!(
            "docs/adr/0002-b.md: can't be read as text: {error}"
        )],
    );
}
