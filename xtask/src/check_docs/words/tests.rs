use super::check;
use crate::fixture::{Tree, assert_failures};

/// `count` words, `word` each, with a space between two.
fn words(count: usize, word: &str) -> String {
    vec![word; count].join(" ")
}

/// A sentence of `count` words.
fn sentence(count: usize) -> String {
    format!("{}.", words(count, "word"))
}

fn run(text: &str) -> Vec<String> {
    let tree = Tree::empty();
    tree.write("docs/guides/a.md", text);
    check(tree.root(), &["docs/guides/a.md"])
        .iter()
        .map(ToString::to_string)
        .collect()
}

#[test]
fn doc_15_a_sentence_of_100_words_passes_and_one_of_101_fails() {
    let text = format!("# A\n\n{}\n\n{} Then.\n", sentence(100), sentence(101));
    assert_eq!(
        run(&text),
        [
            "docs/guides/a.md:5: a sentence of 101 words, where 100 is the most (DOC-15): \"word word word word word word…\""
        ]
    );
}

#[test]
fn doc_15_a_sentence_ends_at_a_mark_that_whitespace_follows_outside_code_font() {
    let half = words(50, "word");
    let text = format!("# A\n\n{half}? {half}! {half} `a. b` {half}\n\n{half}. {half}.x {half}\n");
    assert_eq!(
        run(&text),
        [
            "docs/guides/a.md:3: a sentence of 102 words, where 100 is the most (DOC-15): \"word word word word word word…\""
        ]
    );
}

#[test]
fn doc_15_a_paragraph_of_300_words_passes_and_one_of_301_fails() {
    let at = format!("{} {} {}", sentence(100), sentence(100), sentence(100));
    let past = format!("{at} Then.");
    let text = format!("# A\n\n{at}\n\n{past}\n");
    assert_eq!(
        run(&text),
        ["docs/guides/a.md:5: a paragraph of 301 words, where 300 is the most (DOC-15)"]
    );
}

#[test]
fn doc_15_the_lines_of_a_paragraph_or_an_item_are_one_block_up_to_a_blank_line() {
    let lines = format!("{}\n{}\n{}", sentence(100), sentence(100), sentence(100));
    let text = format!("# A\n\n{lines}\nThen.\n\n- {lines}\n  Then.\n\n{lines}\n\nThen.\n");
    assert_eq!(
        run(&text),
        [
            "docs/guides/a.md:3: a paragraph of 301 words, where 300 is the most (DOC-15)",
            "docs/guides/a.md:8: an item of a list of 301 words, where 300 is the most (DOC-15)"
        ]
    );
}

#[test]
fn doc_15_each_item_of_a_list_is_a_block_of_its_own() {
    let item = format!("{} {} {}", sentence(100), sentence(100), sentence(100));
    let text = format!("# A\n\n- {item}\n- {item}\n1. {item}\n2) {item} Then.\n* {item} Then.\n");
    assert_eq!(
        run(&text),
        [
            "docs/guides/a.md:6: an item of a list of 301 words, where 300 is the most (DOC-15)",
            "docs/guides/a.md:7: an item of a list of 301 words, where 300 is the most (DOC-15)"
        ]
    );
}

#[test]
fn doc_15_a_cell_of_200_words_passes_and_one_of_201_fails() {
    let at = format!("{} {}", sentence(100), sentence(100));
    let text = format!("# A\n\n| A | B |\n|---|---|\n| {at} | {at} Then. |\n");
    assert_eq!(
        run(&text),
        ["docs/guides/a.md:5: a cell of a table of 201 words, where 200 is the most (DOC-15)"]
    );
}

#[test]
fn doc_15_a_heading_of_301_words_fails() {
    let heading = format!(
        "{} {} {} Then.",
        sentence(100),
        sentence(100),
        sentence(100)
    );
    assert_eq!(
        run(&format!("# {heading}\n")),
        ["docs/guides/a.md:1: a heading of 301 words, where 300 is the most (DOC-15)"]
    );
}

#[test]
fn doc_15_code_font_counts_and_a_link_target_a_fenced_block_and_marks_alone_dont() {
    let counted = format!("{} `code`.", words(99, "word"));
    let uncounted = format!("{} [link](a/b.md#c) - — 1.", words(98, "word"));
    let text = format!(
        "# A\n\n{counted}\n\n{uncounted}\n\n```\n{}\n```\n",
        words(400, "word")
    );
    assert_eq!(run(&text), Vec::<String>::new());
    let past = format!("{} `code` `more`.", words(99, "word"));
    assert_eq!(
        run(&format!("# A\n\n{past}\n")),
        [
            "docs/guides/a.md:3: a sentence of 101 words, where 100 is the most (DOC-15): \"word word word word word word…\""
        ]
    );
}

#[test]
fn doc_15_a_document_that_the_check_isnt_given_is_not_read() {
    let tree = Tree::empty();
    tree.write("docs/adr/0002-a.md", &format!("# A\n\n{}\n", sentence(101)));
    assert_failures(&check(tree.root(), &[]), &[]);
}
