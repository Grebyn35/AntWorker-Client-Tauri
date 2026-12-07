use super::{boards, check};
use crate::failure::Failure;
use crate::fixture::{Tree, assert_failures};

fn links(tree: &Tree, documents: &[&str]) -> Vec<Failure> {
    check(tree.root(), documents)
}

#[test]
fn doc_12_links_that_resolve_pass() {
    let tree = Tree::repository();
    tree.write(
        "docs/guides/a.md",
        "# A\n\n## The steps\n\n[up](../plan.md#the-areas), [here](#the-steps), [dir](../spec/), [root](../../README.md)\n\
         [web](https://example.com/x#y) [mail](mailto:a@b.c) [plain](http://x)\n\n```\n[fenced](missing.md)\n```\n\
         `[code](missing.md)` and ![image](../plan.md)\n[a]: ../architecture.md#the-code-by-area\n",
    );
    assert_failures(
        &links(
            &tree,
            &["docs/guides/a.md", "docs/standards/docs.md", "README.md"],
        ),
        &[],
    );
}

#[test]
fn doc_12_a_link_to_a_missing_file_fails() {
    let tree = Tree::empty();
    tree.write(
        "docs/a.md",
        "[x](b.md)\n\n[y](./sub/c.md#top)\n[z]: ../absent/\n",
    );
    assert_failures(
        &links(&tree, &["docs/a.md"]),
        &[
            "docs/a.md:1: the link to `b.md` names docs/b.md, which doesn't exist (DOC-12)",
            "docs/a.md:3: the link to `./sub/c.md#top` names docs/sub/c.md, which doesn't exist (DOC-12)",
            "docs/a.md:4: the link to `../absent/` names absent, which doesn't exist (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_a_link_above_the_root_or_with_no_target_fails() {
    let tree = Tree::empty();
    tree.write("a.md", "[x](../a.md) [y]()\n");
    assert_failures(
        &links(&tree, &["a.md"]),
        &[
            "a.md:1: the link to `../a.md` climbs above the repository's root (DOC-12)",
            "a.md:1: the link to `` has no target (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_an_anchor_that_no_heading_gives_fails() {
    let tree = Tree::empty();
    tree.write("b.md", "# B\n\n## The areas\n\n```\n## Fenced\n```\n");
    tree.write(
        "a.md",
        "# A\n\n[x](b.md#the-areas) [y](b.md#fenced) [z](#a) [w](#b) [v](b.md#The-areas)\n",
    );
    assert_failures(
        &links(&tree, &["a.md"]),
        &[
            "a.md:3: the link to `b.md#fenced` names the anchor #fenced, which no heading of b.md gives (DOC-12)",
            "a.md:3: the link to `#b` names the anchor #b, which no heading of a.md gives (DOC-12)",
            "a.md:3: the link to `b.md#The-areas` names the anchor #The-areas, which no heading of b.md gives (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_an_anchor_that_two_headings_give_fails() {
    let tree = Tree::empty();
    tree.write("a.md", "## Files\n\n### Files\n\n[x](#files)\n");
    assert_failures(
        &links(&tree, &["a.md"]),
        &[
            "a.md:5: the link to `#files` names the anchor #files, which 2 headings of a.md give (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_an_anchor_in_a_file_that_is_no_document_or_a_directory_fails() {
    let tree = Tree::empty();
    tree.write("src/a.rs", "// # Heading\n")
        .write("docs/x.md", "# X\n");
    tree.write("a.md", "[x](src/a.rs#heading) [y](docs#x) [z](src/a.rs)\n");
    assert_failures(
        &links(&tree, &["a.md"]),
        &[
            "a.md:1: the link to `src/a.rs#heading` names the anchor #heading, which no heading of src/a.rs gives (DOC-12)",
            "a.md:1: the link to `docs#x` names the anchor #x, which no heading of docs gives (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_a_board_that_a_document_names_exists() {
    let tree = Tree::empty();
    tree.write("design/export/Desk-01-Window.dc.html", "");
    tree.write(
        "a.md",
        "`Desk-01-Window.dc.html` and `design/export/Desk-01-Window.dc.html`\n`Desk-09-Gone.dc.html`, `design/export/Old-1.dc.html`\n\
         Each `.dc.html` file, `<name>.dc.html` and `*.dc.html` name no board, nor does Desk-08.dc.html outside code font\n\
         ```\n`Fenced-1.dc.html`\n```\n",
    );
    assert_failures(
        &boards(tree.root(), &["a.md"]),
        &[
            "a.md:2: `Desk-09-Gone.dc.html` names no board of design/export (DOC-12)",
            "a.md:2: `design/export/Old-1.dc.html` names no board of design/export (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_boards_are_not_read_once_the_export_is_gone() {
    let tree = Tree::empty();
    tree.write("a.md", "`Desk-09-Gone.dc.html`\n")
        .write("design/README.md", "");
    assert_failures(&boards(tree.root(), &["a.md"]), &[]);
}
