use super::check;
use crate::fixture::{Tree, assert_failures};

/// The document that holds the glossary.
const GLOSSARY: &str = "docs/architecture.md";

/// A glossary that lists API and URL as acronyms that a developer knows, and MIT as a name.
const LISTS: &str = "# Architecture\n\n## Glossary\n\nThe documents assume that a developer knows these acronyms, and don't spell them out: API and URL. These names are written in capitals, and are no acronyms to spell out: MIT.\n";

/// A document that uses each word that [`LISTS`] lists.
const USES: &str = "# Uses\n\nAn API, its URLs, and MIT.\n";

/// The failure of `acronym` at `line` of the file at `path`.
fn unspelled(path: &str, line: usize, acronym: &str) -> String {
    format!(
        "{path}:{line}: {acronym} is not spelled out where the document first uses it, and the glossary doesn't list it (DOC-06)"
    )
}

fn run(tree: &Tree, documents: &[&str]) -> Vec<crate::failure::Failure> {
    check(tree.root(), documents)
}

#[test]
fn doc_06_an_acronym_spelled_out_where_first_used_or_listed_passes() {
    let tree = Tree::empty();
    tree.write(GLOSSARY, LISTS).write("README.md", USES).write(
        "docs/guides/a.md",
        "# A\n\nThe architecture decision records (ADRs), then an ADR. SMTP (Simple Mail Transfer Protocol), then SMTP. SCRAM-SHA-256 (Salted Challenge Response) too.\n",
    );
    assert_failures(
        &run(&tree, &[GLOSSARY, "README.md", "docs/guides/a.md"]),
        &[],
    );
}

#[test]
fn doc_06_an_acronym_not_spelled_out_where_a_document_first_uses_it_fails_in_each_document() {
    let tree = Tree::empty();
    let text = "# A\n\nThe ADRs say it.\n\nThe architecture decision records (ADRs) say it.\nSMTP sends, and SMTP (Simple Mail Transfer Protocol) is spelled out after it.\n";
    tree.write(GLOSSARY, LISTS)
        .write("README.md", USES)
        .write("docs/guides/a.md", text)
        .write("docs/guides/b.md", text);
    assert_failures(
        &run(
            &tree,
            &[
                GLOSSARY,
                "README.md",
                "docs/guides/a.md",
                "docs/guides/b.md",
            ],
        ),
        &[
            &unspelled("docs/guides/a.md", 3, "ADR"),
            &unspelled("docs/guides/a.md", 6, "SMTP"),
            &unspelled("docs/guides/b.md", 3, "ADR"),
            &unspelled("docs/guides/b.md", 6, "SMTP"),
        ],
    );
}

#[test]
fn doc_06_a_word_that_is_no_acronym_or_is_not_in_the_text_passes() {
    let tree = Tree::empty();
    tree.write(GLOSSARY, LISTS).write("README.md", USES).write(
        "docs/guides/a.md",
        "# A\n\nA, Ab, AbC, aBC, DOC-07, ADR-0002, Q1, D12, factor IV, `CODE`, [the summary](notes/SUMMARY.md), a/PATH, NOTES.md and a TODO.\n\n```\nSMTP\n```\n\n[a]: x.org/p?KEY=1\n",
    );
    assert_failures(
        &run(&tree, &[GLOSSARY, "README.md", "docs/guides/a.md"]),
        &[],
    );
}

#[test]
fn doc_06_a_document_that_the_check_isnt_given_is_not_read() {
    let tree = Tree::empty();
    tree.write(GLOSSARY, LISTS)
        .write("README.md", USES)
        .write("docs/adr/0002-a.md", "# A\n\nSMTP.\n");
    assert_failures(&run(&tree, &[GLOSSARY, "README.md"]), &[]);
}

#[test]
fn doc_06_a_list_outside_the_section_of_the_glossary_lists_nothing() {
    let tree = Tree::empty();
    tree.write(
        GLOSSARY,
        "# Architecture\n\n## Other\n\nThe documents assume that a developer knows these acronyms: API. These names are written in capitals: MIT.\n\n## Glossary\n\nA term.\n",
    )
    .write("README.md", "# Uses\n\nAn API and MIT.\n");
    assert_failures(
        &run(&tree, &[GLOSSARY, "README.md"]),
        &[
            "docs/architecture.md: the glossary holds no sentence that starts \"The documents assume that a developer knows these acronyms\" and lists a word (DOC-06)",
            "docs/architecture.md: the glossary holds no sentence that starts \"These names are written in capitals\" and lists a word (DOC-06)",
            &unspelled(GLOSSARY, 5, "API"),
            &unspelled(GLOSSARY, 5, "MIT"),
            &unspelled("README.md", 3, "API"),
            &unspelled("README.md", 3, "MIT"),
        ],
    );
    let tree = Tree::empty();
    tree.write(
        GLOSSARY,
        &LISTS.replace(
            "## Glossary",
            "## Other\n\nThe documents assume that a developer knows these acronyms: SMTP.\n\n## Glossary",
        ),
    )
    .write("README.md", "# Uses\n\nAn API and its URLs. SMTP sends.\n");
    assert_failures(
        &run(&tree, &[GLOSSARY, "README.md"]),
        &[
            &unspelled(GLOSSARY, 5, "SMTP"),
            &unspelled("README.md", 3, "SMTP"),
            "docs/architecture.md:9: the glossary lists MIT, which no document uses but in that list (DOC-06)",
        ],
    );
}

#[test]
fn doc_06_a_glossary_without_one_section_of_its_own_fails() {
    for text in [
        "# Architecture\n\n## Terms\n\nNo list.\n",
        &format!("{LISTS}\n## Glossary\n\nA term.\n"),
    ] {
        let tree = Tree::empty();
        tree.write(GLOSSARY, text).write("README.md", USES);
        let failures = run(&tree, &[GLOSSARY, "README.md"]);
        assert!(
            failures.contains(&crate::failure::Failure::file(
                GLOSSARY,
                "no one section `## Glossary` holds the glossary (DOC-06)"
            )),
            "{text}: {failures:?}"
        );
    }
}

#[test]
fn doc_06_a_glossary_without_each_of_its_two_sentences_fails() {
    let tree = Tree::empty();
    tree.write(GLOSSARY, "# Architecture\n\n## Glossary\n\nNo list.\n");
    assert_failures(
        &run(&tree, &[GLOSSARY]),
        &[
            "docs/architecture.md: the glossary holds no sentence that starts \"The documents assume that a developer knows these acronyms\" and lists a word (DOC-06)",
            "docs/architecture.md: the glossary holds no sentence that starts \"These names are written in capitals\" and lists a word (DOC-06)",
        ],
    );
}

#[test]
fn doc_06_each_listed_word_that_no_document_uses_but_in_the_list_fails() {
    let tree = Tree::empty();
    tree.write(GLOSSARY, LISTS)
        .write("README.md", "# Uses\n\nAn API, and `URL`.\n");
    assert_failures(
        &run(&tree, &[GLOSSARY, "README.md"]),
        &[
            "docs/architecture.md:5: the glossary lists URL, which no document uses but in that list (DOC-06)",
            "docs/architecture.md:5: the glossary lists MIT, which no document uses but in that list (DOC-06)",
        ],
    );
}
