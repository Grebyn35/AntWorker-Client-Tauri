use super::check;
use crate::fixture::{Tree, assert_failures};
use crate::walk;

fn run(tree: &Tree, documents: &[&str]) -> Vec<crate::failure::Failure> {
    check(
        tree.root(),
        &walk::files(tree.root()).expect("the tree is read"),
        documents,
    )
}

/// A tree that holds three files of code: `walk.rs` in `xtask/src/`, and `index.ts` and a file
/// of JSX, `list`, in `src/members/`.
fn tree() -> Tree {
    let tree = Tree::empty();
    tree.write("xtask/src/walk.rs", "fn a() {}\n")
        .write("src/members/index.ts", "export const a = 1;\n")
        .write("src/members/list.tsx", "export const b = <p>b</p>;\n");
    tree
}

#[test]
fn doc_12_a_file_of_code_named_by_its_path_or_its_name_passes() {
    let tree = tree();
    tree.write(
        "docs/architecture.md",
        "# Architecture\n\n`xtask/src/walk.rs`, `src/walk.rs`, `walk.rs`, `members/index.ts`, `index.ts` and `members/list.tsx`.\n",
    );
    assert_failures(&run(&tree, &["docs/architecture.md"]), &[]);
}

#[test]
fn doc_12_each_file_of_code_that_names_no_file_fails_in_a_document_and_in_a_comment() {
    let tree = tree();
    tree.write(
        "docs/architecture.md",
        "# Architecture\n\n`xtask/src/hub.rs` and `members/api.ts`.\n",
    )
    .write(
        "xtask/src/a.rs",
        "/// As `gone.rs` says.\nfn a() {}\n// `src/gone.ts`\n",
    )
    .write(
        "src/members/view.tsx",
        "// As `gone.tsx` says.\nconst a = <p>see // `list.ts`</p>;\n",
    );
    assert_failures(
        &run(&tree, &["docs/architecture.md"]),
        &[
            "docs/architecture.md:3: `xtask/src/hub.rs` names no file of the repository (DOC-12)",
            "docs/architecture.md:3: `members/api.ts` names no file of the repository (DOC-12)",
            "src/members/view.tsx:1: `gone.tsx` names no file of the repository (DOC-12)",
            "xtask/src/a.rs:1: `gone.rs` names no file of the repository (DOC-12)",
            "xtask/src/a.rs:3: `src/gone.ts` names no file of the repository (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_a_pattern_a_name_with_no_stem_another_kind_or_a_fenced_block_is_not_read() {
    let tree = tree();
    tree.write(
        "docs/architecture.md",
        "# Architecture\n\n`*.rs`, `src/<area>/mod.rs`, `.test.ts`, `../gone.rs`, `gone.md`, `gone.rs.txt` and `a gone.rs`.\n\n```\n`gone.rs`\n```\n",
    )
    .write("xtask/src/a.rs", "const A: &str = \"`gone.rs`\";\n");
    assert_failures(&run(&tree, &["docs/architecture.md"]), &[]);
}

#[test]
fn doc_12_a_document_that_the_check_isnt_given_is_not_read() {
    let tree = tree();
    tree.write("docs/adr/0002-a.md", "# ADR-0002: A\n\n`gone.rs`\n");
    assert_failures(&run(&tree, &[]), &[]);
}
