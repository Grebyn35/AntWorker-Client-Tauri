use super::{check, is_document};
use crate::fixture::{Tree, assert_failures};
use crate::walk;

fn run(tree: &Tree) -> Vec<crate::failure::Failure> {
    check(
        tree.root(),
        &walk::files(tree.root()).expect("the tree is read"),
    )
}

#[test]
fn doc_05_each_document_that_the_rule_lists_passes() {
    let tree = Tree::empty();
    for path in [
        "README.md",
        "CLAUDE.md",
        "SECURITY.md",
        "CHANGELOG.md",
        "docs/plan.md",
        "docs/architecture.md",
        "docs/coverage.md",
        "docs/standards/README.md",
        "docs/spec/members.md",
        "docs/adr/0001-a.md",
        "docs/operations/ci.md",
        "docs/guides/an-area.md",
        ".claude/agents/reviewer.md",
        ".claude/skills/handoff/SKILL.md",
        "design/README.md",
        "design/export/README.md",
        "design/kit/components/button/README.md",
    ] {
        tree.write(path, "");
    }
    assert_failures(&run(&tree), &[]);
}

#[test]
fn doc_05_a_markdown_file_outside_the_list_fails() {
    let tree = Tree::empty();
    for path in [
        "docs/notes.md",
        "docs/standards/old/code.md",
        "docs/plans.md",
        "src/README.md",
        "xtask/README.md",
        "Notes.MD",
        "readme.md",
        "documents/README.md",
    ] {
        tree.write(path, "");
    }
    tree.write("docs/standards/notes.txt", "")
        .write("design.md.txt", "");
    let message = "a document that DOC-05 doesn't list: the set of documents is closed";
    assert_failures(
        &run(&tree),
        &[
            &format!("docs/notes.md: {message}"),
            &format!("docs/standards/old/code.md: {message}"),
            &format!("docs/plans.md: {message}"),
            &format!("src/README.md: {message}"),
            &format!("xtask/README.md: {message}"),
            &format!("Notes.MD: {message}"),
            &format!("readme.md: {message}"),
            &format!("documents/README.md: {message}"),
        ],
    );
}

#[test]
fn doc_05_a_listed_file_whose_name_ends_with_md_in_another_case_fails() {
    let tree = Tree::empty();
    for path in [
        "docs/guides/Setup.MD",
        "docs/adr/0005-x.MD",
        ".claude/skills/a/SKILL.Md",
        "design/README.mD",
    ] {
        tree.write(path, "");
    }
    tree.write("design/export/NOTES.MD", "")
        .write("docs/guides/setup.md", "");
    let message = "a document whose name ends with `.md` in other than lowercase, which no check of the documents reads (DOC-05)";
    assert_failures(
        &run(&tree),
        &[
            &format!("docs/guides/Setup.MD: {message}"),
            &format!("docs/adr/0005-x.MD: {message}"),
            &format!(".claude/skills/a/SKILL.Md: {message}"),
            &format!("design/README.mD: {message}"),
        ],
    );
}

#[test]
fn doc_05_others_texts_under_design_are_no_documents_that_the_checks_read() {
    assert!(is_document("design/README.md"));
    assert!(is_document(".claude/skills/x/SKILL.md"));
    assert!(!is_document("design/export/README.md"));
    assert!(!is_document("design/kit/README.md"));
    assert!(!is_document("design/licenses/x.md"));
    assert!(!is_document("docs/notes.md"));
    assert!(!is_document("docs/standards/notes.txt"));
}

#[test]
fn doc_04_a_marker_in_a_comment_of_each_kind_of_code_fails() {
    let tree = Tree::empty();
    tree.write("src/a.rs", "fn a() {}\n// TODO: later\n")
        .write("src/b.ts", "/*\n * FIXME\n */\n")
        .write("src/d.tsx", "const d = <p>{/* TODO */}</p>;\n")
        .write("src/c.css", "a {} /* XXX */\n")
        .write("Cargo.toml", "[a] # TODO\n")
        .write(".github/workflows/ci.yml", "on: push # FIXME\n")
        .write("justfile", "# XXX\n")
        .write("tools/linux/Dockerfile", "RUN a # TODO\n");
    assert_failures(
        &run(&tree),
        &[
            "src/a.rs:2: a comment holds `TODO`: known work is an issue (DOC-04)",
            "src/b.ts:2: a comment holds `FIXME`: known work is an issue (DOC-04)",
            "src/d.tsx:1: a comment holds `TODO`: known work is an issue (DOC-04)",
            "src/c.css:1: a comment holds `XXX`: known work is an issue (DOC-04)",
            "Cargo.toml:1: a comment holds `TODO`: known work is an issue (DOC-04)",
            ".github/workflows/ci.yml:1: a comment holds `FIXME`: known work is an issue (DOC-04)",
            "justfile:1: a comment holds `XXX`: known work is an issue (DOC-04)",
            "tools/linux/Dockerfile:1: a comment holds `TODO`: known work is an issue (DOC-04)",
        ],
    );
}

#[test]
fn doc_04_a_marker_outside_a_comment_or_inside_a_word_passes() {
    let tree = Tree::empty();
    tree.write(
        "src/a.rs",
        "const A: &str = \"TODO\"; // TODOS, XXXX, todo, _FIXME\n",
    )
    .write("src/b.ts", "const b = '// TODO';\n")
    .write("src/c.tsx", "const c = <p>it's // TODO</p>;\n")
    .write("package.json", "{ \"TODO\": 1 }\n")
    .write("design/kit/bundle.css", "/* TODO */\n")
    .write("README.md", "TODO\n")
    .write("index.html", "<!-- TODO -->\n");
    assert_failures(&run(&tree), &[]);
}
