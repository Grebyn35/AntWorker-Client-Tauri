use super::{Known, check};
use crate::failure::Failure;
use crate::fixture::{Tree, assert_failures};
use crate::repo::{self, adrs, standards};
use crate::walk;

fn run(tree: &Tree, documents: &[&str]) -> Vec<Failure> {
    let files = walk::files(tree.root()).expect("the tree is read");
    let (standards, failures) = standards::read(tree.root());
    assert!(failures.is_empty(), "{failures:?}");
    let (areas, failures) = repo::areas(tree.root(), &files);
    assert!(failures.is_empty(), "{failures:?}");
    let adrs = adrs::read(tree.root(), &files);
    let known = Known::read(tree.root(), &files, &standards, &areas, &adrs);
    check(tree.root(), &files, documents, &known)
}

const NO_RULE: &str = "is no rule: no file of rules gives it a heading (DOC-12)";
const NO_BEHAVIOR: &str = "is no behavior: no spec's table of behaviors gives it a row (DOC-12)";

#[test]
fn doc_12_ids_that_exist_pass() {
    let tree = Tree::repository();
    tree.write(
        "docs/guides/a.md",
        "DOC-01, CODE-01's rule and ADR-0001 (DOC-02).\n",
    )
    .write(
        "src/a.rs",
        "// DOC-01, and the tests `doc_02_` and code_01_x.\nfn a() {}\n",
    );
    assert_failures(&run(&tree, &["docs/guides/a.md"]), &[]);
}

#[test]
fn doc_12_a_rule_id_that_no_heading_of_its_file_gives_fails() {
    let tree = Tree::repository();
    tree.replace(
        "docs/standards/code.md",
        "# Code\n",
        "# Code\n\n### DOC-05 A rule in another file\n",
    );
    tree.write(
        "docs/guides/a.md",
        "DOC-99, CODE-1 and DOC-05.\nDOC-03, of the README's fenced example.\n(DOC-99's)\n",
    );
    assert_failures(
        &run(&tree, &["docs/guides/a.md"]),
        &[
            &format!("docs/guides/a.md:1: `DOC-99` {NO_RULE}"),
            &format!("docs/guides/a.md:1: `CODE-1` {NO_RULE}"),
            &format!("docs/guides/a.md:1: `DOC-05` {NO_RULE}"),
            &format!("docs/guides/a.md:2: `DOC-03` {NO_RULE}"),
            &format!("docs/guides/a.md:3: `DOC-99` {NO_RULE}"),
        ],
    );
}

#[test]
fn doc_12_an_adr_id_that_no_file_has_fails() {
    let tree = Tree::repository();
    tree.write(
        "docs/guides/a.md",
        "ADR-0002, ADR-12 and ADR-00001, but ADR-0001.\n",
    );
    assert_failures(
        &run(&tree, &["docs/guides/a.md"]),
        &[
            "docs/guides/a.md:1: `ADR-0002` is no ADR: docs/adr holds no file 0002-*.md (DOC-12)",
            "docs/guides/a.md:1: `ADR-12` is no ADR: docs/adr holds no file 12-*.md (DOC-12)",
            "docs/guides/a.md:1: `ADR-00001` is no ADR: docs/adr holds no file 00001-*.md (DOC-12)",
        ],
    );
}

#[test]
fn doc_12_a_behavior_id_that_no_spec_gives_fails() {
    let tree = Tree::repository();
    tree.write(
        "docs/spec/members.md",
        "## Behaviors\n\n| ID | Behavior | Rules | Test prefix |\n|---|---|---|---|\n| MEMBERS-001 | A. | DOC-01 | `members_001_` |\n",
    );
    tree.write(
        "docs/guides/a.md",
        "MEMBERS-001 and SHELL-001, MEMBERS-005, WORKSPACES-1.\n",
    );
    assert_failures(
        &run(&tree, &["docs/guides/a.md", "docs/spec/members.md"]),
        &[
            &format!("docs/guides/a.md:1: `SHELL-001` {NO_BEHAVIOR}"),
            &format!("docs/guides/a.md:1: `MEMBERS-005` {NO_BEHAVIOR}"),
            &format!("docs/guides/a.md:1: `WORKSPACES-1` {NO_BEHAVIOR}"),
        ],
    );
}

#[test]
fn doc_12_an_id_in_code_font_or_in_a_fenced_block_of_a_document_is_an_example() {
    let tree = Tree::repository();
    tree.write(
        "docs/guides/a.md",
        "`DOC-99`, `MEMBERS-005`, `members_005_` and `ADR-0099`.\n```\nDOC-99 doc_99_\n```\n",
    );
    assert_failures(&run(&tree, &["docs/guides/a.md"]), &[]);
}

#[test]
fn doc_12_what_has_no_id_form_cites_nothing() {
    let tree = Tree::repository();
    tree.write(
        "docs/guides/a.md",
        "UTF-8, SHA-256, FOO-99, XDOC-99, X-DOC-99, 1DOC-99, aDOC-99, _DOC-99, DOC-99a, DOC-99_, DOC_99, ADR-NNNN, \
         DOC-, -99, Doc-99, members-005, xdoc_99_, 9doc_99_, Xdoc_99_, doc_99, doc_99x.\n",
    );
    assert_failures(&run(&tree, &["docs/guides/a.md"]), &[]);
}

#[test]
fn doc_12_a_test_prefix_that_names_nothing_fails() {
    let tree = Tree::repository();
    tree.write("src/a.rs", "// doc_99_ and members_005_x, code_1_; not adr_0099_, xdoc_99_, doc_99, the_doc_99_, DOC_99_.\n");
    tree.write("docs/guides/a.md", "The tests doc_98_ and `doc_97_`.\n");
    assert_failures(
        &run(&tree, &["docs/guides/a.md"]),
        &[
            &format!("src/a.rs:1: `doc_99_` is the test prefix of `DOC-99`, which {NO_RULE}"),
            &format!(
                "src/a.rs:1: `members_005_` is the test prefix of `MEMBERS-005`, which {NO_BEHAVIOR}"
            ),
            &format!("src/a.rs:1: `code_1_` is the test prefix of `CODE-1`, which {NO_RULE}"),
            &format!(
                "docs/guides/a.md:1: `doc_98_` is the test prefix of `DOC-98`, which {NO_RULE}"
            ),
        ],
    );
}

#[test]
fn doc_12_ids_in_each_kind_of_comment_are_read_and_strings_are_not() {
    let tree = Tree::repository();
    tree.write("src/a.rs", "/// DOC-99\nconst A: &str = \"DOC-98\";\n")
        .write("src/b.ts", "const b = 'DOC-98'; /* `DOC-99` */\n")
        .write("src/c.css", "/* DOC-99 */\n")
        .write("Cargo.toml", "a = \"DOC-98\" # DOC-99\n")
        .write(".github/workflows/ci.yml", "# DOC-99\n")
        .write("justfile", "# DOC-99\n")
        .write("tools/Dockerfile", "# DOC-99\n")
        .write(
            "src-tauri/capabilities/main.json",
            "{ \"description\": \"DOC-98\" }\n",
        )
        .write("design/kit/a.css", "/* DOC-98 */\n");
    let failures = run(&tree, &[]);
    let paths: Vec<String> = failures.iter().map(ToString::to_string).collect();
    assert_eq!(
        paths,
        [
            format!(".github/workflows/ci.yml:1: `DOC-99` {NO_RULE}"),
            format!("Cargo.toml:1: `DOC-99` {NO_RULE}"),
            format!("justfile:1: `DOC-99` {NO_RULE}"),
            format!("src/a.rs:1: `DOC-99` {NO_RULE}"),
            format!("src/b.ts:1: `DOC-99` {NO_RULE}"),
            format!("src/c.css:1: `DOC-99` {NO_RULE}"),
            format!("tools/Dockerfile:1: `DOC-99` {NO_RULE}"),
        ]
    );
}

#[test]
fn doc_12_an_id_of_an_area_with_two_words_is_read() {
    let tree = Tree::repository();
    tree.replace(
        "docs/plan.md",
        "| `shell` | The device |\n",
        "| `shell` | The device |\n| `sign_in` | Signing in |\n",
    );
    tree.write(
        "docs/guides/a.md",
        "SIGN_IN-004 and sign_in_004_, IN-004, sign_004_.\n",
    );
    assert_failures(
        &run(&tree, &["docs/guides/a.md"]),
        &[
            &format!("docs/guides/a.md:1: `SIGN_IN-004` {NO_BEHAVIOR}"),
            &format!(
                "docs/guides/a.md:1: `sign_in_004_` is the test prefix of `SIGN_IN-004`, which {NO_BEHAVIOR}"
            ),
        ],
    );
}

#[test]
fn doc_12_a_letter_of_no_ascii_beside_an_id_or_a_test_prefix_is_read_as_no_part_of_it() {
    let tree = Tree::repository();
    tree.write("docs/guides/a.md", "éDOC-97, DOC-98é and édoc_99_.\n");
    assert_failures(
        &run(&tree, &["docs/guides/a.md"]),
        &[
            &format!("docs/guides/a.md:1: `DOC-97` {NO_RULE}"),
            &format!("docs/guides/a.md:1: `DOC-98` {NO_RULE}"),
            &format!(
                "docs/guides/a.md:1: `doc_99_` is the test prefix of `DOC-99`, which {NO_RULE}"
            ),
        ],
    );
}
