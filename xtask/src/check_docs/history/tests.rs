use super::check;
use crate::fixture::{Tree, assert_failures};
use crate::walk;

fn run(tree: &Tree) -> Vec<crate::failure::Failure> {
    check(
        tree.root(),
        &walk::files(tree.root()).expect("the tree is read"),
    )
}

/// The failure that the check gives `phrase` at `line` of the file at `path`.
fn told(path: &str, line: usize, phrase: &str) -> String {
    format!(
        "{path}:{line}: `{phrase}` tells what changed: a document or a comment says what is (DOC-01)"
    )
}

#[test]
fn doc_01_each_phrase_in_a_document_fails_in_any_case() {
    let tree = Tree::empty();
    tree.write(
        "docs/operations/ci.md",
        "# CI\n\nPreviously a job.\nIt no longer runs.\nThe key used to sign.\nA LEGACY task.\nIt now uses a cache.\n",
    );
    assert_failures(
        &run(&tree),
        &[
            &told("docs/operations/ci.md", 3, "previously"),
            &told("docs/operations/ci.md", 4, "no longer"),
            &told("docs/operations/ci.md", 5, "used to"),
            &told("docs/operations/ci.md", 6, "legacy"),
            &told("docs/operations/ci.md", 7, "now uses"),
        ],
    );
}

#[test]
fn doc_01_a_phrase_in_code_font_in_a_fenced_block_or_inside_a_word_passes() {
    let tree = Tree::empty();
    tree.write(
        "docs/guides/a-guide.md",
        "# A guide\n\nThe check reads `no longer` and ``used to``.\n\n```\npreviously\n```\n\nIt is unused to it, and legacyish.\n",
    );
    assert_failures(&run(&tree), &[]);
}

#[test]
fn doc_01_the_changelog_and_the_adrs_hold_history_and_the_other_documents_dont() {
    let tree = Tree::empty();
    let text = "# A document\n\nThe task previously ran.\n";
    tree.write("CHANGELOG.md", text)
        .write("docs/adr/0002-a-decision.md", text)
        .write("docs/plan.md", text)
        .write(".claude/skills/handoff/SKILL.md", text)
        .write("design/README.md", text);
    assert_failures(
        &run(&tree),
        &[
            &told("docs/plan.md", 3, "previously"),
            &told(".claude/skills/handoff/SKILL.md", 3, "previously"),
            &told("design/README.md", 3, "previously"),
        ],
    );
}

#[test]
fn doc_01_a_phrase_or_a_date_in_a_comment_of_each_kind_of_file_fails() {
    let tree = Tree::empty();
    tree.write(
        "src-tauri/src/a.rs",
        "/// It no longer waits.\nfn a() {}\n// Written on 2026-01-02.\n",
    )
    .write("src/a.ts", "/* legacy */\nexport const a = 1;\n")
    .write("justfile", "# The task used to build.\n")
    .write("src/a.css", "/* Changed 2025-12-31 */\n");
    let date = "a comment holds a date: a comment says what is, and git holds when it was written (DOC-01)";
    assert_failures(
        &run(&tree),
        &[
            &told("src-tauri/src/a.rs", 1, "no longer"),
            &format!("src-tauri/src/a.rs:3: {date}"),
            &told("src/a.ts", 1, "legacy"),
            &told("justfile", 1, "used to"),
            &format!("src/a.css:1: {date}"),
        ],
    );
}

#[test]
fn doc_01_a_phrase_or_a_date_in_code_or_in_code_font_or_inside_a_word_passes() {
    let tree = Tree::empty();
    tree.write(
        "src-tauri/src/a.rs",
        "/// The phrase `no longer`, the date `2026-01-02`, x2026-01-02 and 2026-01-023.\nconst A: &str = \"no longer, 2026-01-02\";\n",
    );
    assert_failures(&run(&tree), &[]);
}

#[test]
fn doc_01_a_date_beside_a_letter_of_no_ascii_fails() {
    let tree = Tree::empty();
    tree.write("src-tauri/src/a.rs", "// Écrit é2026-01-02é.\nfn a() {}\n");
    assert_failures(
        &run(&tree),
        &[
            "src-tauri/src/a.rs:1: a comment holds a date: a comment says what is, and git holds when it was written (DOC-01)",
        ],
    );
}
