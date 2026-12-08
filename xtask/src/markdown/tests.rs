use super::{
    Link, Span, anchor, cells, code_items, code_spans, heading, lines, links, section, sections,
    tables, without_code,
};

fn fenced(text: &str) -> Vec<bool> {
    lines(text).iter().map(|line| line.fenced).collect()
}

#[test]
fn doc_12_lines_between_fences_are_fenced() {
    assert_eq!(
        fenced("a\n```rust\nb\n```\nc"),
        [false, true, true, true, false]
    );
    assert_eq!(fenced("~~~\n```\n~~~\nd"), [true, true, true, false]);
    assert_eq!(fenced("  ```\nb\n  ```\nc"), [true, true, true, false]);
}

#[test]
fn doc_12_a_shorter_or_other_fence_closes_nothing() {
    assert_eq!(
        fenced("````\n```\n~~~~\nb\n`````\nc"),
        [true, true, true, true, true, false]
    );
    assert_eq!(
        fenced("```\n``` text\nb"),
        [true, true, true],
        "a fence with text after it closes nothing"
    );
    assert_eq!(
        fenced("```\nb\nc"),
        [true, true, true],
        "an open fence runs to the end"
    );
}

#[test]
fn doc_12_a_heading_is_hashes_and_a_space() {
    let read = |text: &str| {
        lines(text)
            .first()
            .and_then(|line| heading(line))
            .map(|(level, text)| (level, text.to_owned()))
    };
    assert_eq!(read("## The areas"), Some((2, "The areas".to_owned())));
    assert_eq!(
        read("### DOC-01 A rule ###"),
        Some((3, "DOC-01 A rule".to_owned()))
    );
    assert_eq!(read("# C#"), Some((1, "C#".to_owned())));
    assert_eq!(read("#"), Some((1, String::new())));
    assert_eq!(read("#Title"), None);
    assert_eq!(read("####### Seven"), None);
    assert_eq!(read(" # Indented"), None);
    let inside = lines("```\n# Not a heading\n```");
    assert_eq!(heading(&inside[1]), None);
}

#[test]
fn doc_12_a_section_ends_at_a_heading_of_its_level_or_higher() {
    let text = "# T\n## A\na\n### A1\nb\n## B\nc\n# U\nd";
    let read = lines(text);
    let found: Vec<(&str, usize, usize)> = sections(&read, 2)
        .iter()
        .map(|section| (section.title, section.line, section.body.len()))
        .collect();
    assert_eq!(found, [("A", 2, 3), ("B", 6, 1)]);
    assert!(section(&read, 2, "A").is_some());
    assert!(section(&read, 2, "A1").is_none());
    let twice = lines("## A\n## A\n");
    assert!(
        section(&twice, 2, "A").is_none(),
        "a title of two sections is no one section"
    );
}

#[test]
fn doc_12_an_anchor_is_the_heading_in_lowercase_without_punctuation() {
    assert_eq!(anchor("The code, by area"), "the-code-by-area");
    assert_eq!(anchor("What `x_y` is"), "what-x_y-is");
    assert_eq!(anchor("The plan's steps: 1 to 8"), "the-plans-steps-1-to-8");
    assert_eq!(
        anchor("Two  spaces - and a dash"),
        "two--spaces---and-a-dash"
    );
    assert_eq!(anchor("Ärger (ADR-0001)"), "ärger-adr-0001");
}

#[test]
fn doc_12_code_font_is_a_run_of_backticks_to_one_as_long() {
    let spans = code_spans("a `b` c ``d ` e`` `f");
    assert_eq!(
        spans,
        [
            Span {
                start: 2,
                end: 5,
                content: "b"
            },
            Span {
                start: 8,
                end: 17,
                content: "d ` e"
            }
        ]
    );
    assert_eq!(
        code_spans(r"\`a` b"),
        [],
        "an escaped backtick opens nothing, and the next has no closing one"
    );
    assert_eq!(code_spans("` a `")[0].content, "a");
    assert_eq!(code_spans("`  `")[0].content, "  ", "only spaces keep them");
    assert_eq!(
        without_code("x `DOC-01` y"),
        format!("x{}y", " ".repeat(10))
    );
    assert_eq!(
        without_code("é `ü` é"),
        format!("é{}é", " ".repeat(6)),
        "a span keeps the bytes of its place"
    );
}

fn targets(text: &str) -> Vec<&str> {
    links(text)
        .iter()
        .map(|link: &Link<'_>| link.target)
        .collect()
}

#[test]
fn doc_12_links_are_read_with_their_targets() {
    assert_eq!(
        targets("see [the plan](docs/plan.md#the-areas) and ![a](b.png)"),
        ["docs/plan.md#the-areas", "b.png"]
    );
    assert_eq!(
        targets("[a](b.md \"title\") [c](<d e.md>) [f](g(h).md)"),
        ["b.md", "d e.md", "g(h).md"]
    );
    assert_eq!(
        targets("[`design/`](design/README.md)"),
        ["design/README.md"]
    );
    assert_eq!(targets("[a [b] c](d.md)"), ["d.md"]);
    assert_eq!(
        targets("[![alt](img.png)](page.md)"),
        ["page.md", "img.png"],
        "an image in a link's text"
    );
    assert_eq!(
        targets("[a [b](c.md) d](e.md) [f [g](h.md) i] j"),
        ["e.md", "c.md", "h.md"],
        "a link in another's text, or in other brackets"
    );
    assert_eq!(targets("[ref]: docs/plan.md \"t\""), ["docs/plan.md"]);
}

#[test]
fn doc_12_what_is_no_link_is_not_read() {
    assert!(
        targets("`[a](b.md)`").is_empty(),
        "a link in code font is text"
    );
    assert!(
        targets(r"\[a](b.md)").is_empty(),
        "an escaped bracket opens no link"
    );
    assert!(targets("[a] (b.md) - [ ] [x]").is_empty());
    assert!(targets("[a](b.md").is_empty(), "a link that no `)` closes");
    assert!(
        targets("[a](<b.md>").is_empty(),
        "a link whose target `<` and `>` enclose, and that no `)` closes"
    );
    assert!(
        targets("text [ref]: x").is_empty(),
        "a definition starts its line"
    );
}

#[test]
fn doc_08_a_table_reads_its_header_and_its_rows() {
    let read = lines("| A | B |\n|:--|--:|\n| `a` | b \\| c |\n| d | |\n\nafter");
    let found = tables("x.md", &read).expect("the table is read");
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].header, ["A", "B"]);
    let rows: Vec<(usize, Vec<String>)> = found[0]
        .rows
        .iter()
        .map(|row| (row.line, row.cells.clone()))
        .collect();
    assert_eq!(
        rows,
        [
            (3, vec!["`a`".to_owned(), "b | c".to_owned()]),
            (4, vec!["d".to_owned(), String::new()])
        ]
    );
    assert_eq!(cells("| a | b"), ["a", "b"], "the last `|` may be left out");
    assert_eq!(
        tables("x.md", &lines("| A |\n|:-:|"))
            .expect("a `:` at each end of a delimiter cell")
            .len(),
        1
    );
}

#[test]
fn doc_08_a_table_that_the_check_cannot_read_fails() {
    let missing = tables("x.md", &lines("| A | B |\n| a | b |")).expect_err("no delimiter row");
    assert_eq!(
        missing.to_string(),
        "x.md:2: a table's second line is no delimiter row of as many cells as its header"
    );
    let alone = tables("x.md", &lines("text\n| A |")).expect_err("a header alone");
    assert_eq!(
        alone.to_string(),
        "x.md:2: a table's second line is no delimiter row of as many cells as its header"
    );
    let narrow =
        tables("x.md", &lines("| A | B |\n|---|\n| a | b |")).expect_err("a narrow delimiter row");
    assert_eq!(narrow.line, Some(2));
    let wide =
        tables("x.md", &lines("| A | B |\n|---|---|\n| a | b | c |")).expect_err("a wide row");
    assert_eq!(
        wide.to_string(),
        "x.md:3: a table row of 3 cells under a header of 2"
    );
    for colons in ["|::--|", "|--::|"] {
        let two = tables("x.md", &lines(&format!("| A |\n{colons}\n| a |")))
            .expect_err("two `:` at an end of a delimiter cell");
        assert_eq!(two.line, Some(2), "{colons}");
    }
    let fenced = tables("x.md", &lines("```\n| A |\n```")).expect("a fenced table is no table");
    assert!(fenced.is_empty());
}

#[test]
fn doc_14_a_cell_of_items_holds_only_code_font() {
    assert_eq!(
        code_items("`GET /a`<br>`POST /b`", "<br>"),
        Ok(vec!["GET /a", "POST /b"])
    );
    assert_eq!(code_items("", "<br>"), Ok(vec![]));
    assert_eq!(code_items("`a`, `b`", ","), Ok(vec!["a", "b"]));
    assert_eq!(
        code_items("`GET /a` and more<br>`b`", "<br>"),
        Err("`GET /a` and more".to_owned())
    );
    assert_eq!(code_items("None", ","), Err("None".to_owned()));
    assert_eq!(code_items("`a` `b`", "<br>"), Err("`a` `b`".to_owned()));
    assert_eq!(
        code_items("`a``b`", "<br>"),
        Ok(vec!["a``b"]),
        "a shorter run of backticks stands in the span"
    );
    assert_eq!(code_items("``", "<br>"), Err("``".to_owned()));
}
