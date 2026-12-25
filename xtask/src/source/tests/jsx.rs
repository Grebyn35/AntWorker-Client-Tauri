//! The tests of what the checks read of the elements of JSX in a file of [`Lang::Tsx`].

use super::{comments, strings};
use crate::source::{Kind, Lang, lex};

/// The tokens of `text`, a file of [`Lang::Tsx`], each with its line.
fn tokens(text: &str) -> Vec<(usize, Kind)> {
    lex(Lang::Tsx, text)
        .tokens
        .into_iter()
        .map(|token| (token.line, token.kind))
        .collect()
}

fn ident(name: &str) -> Kind {
    Kind::Ident(name.to_owned())
}

fn str(content: &str) -> Kind {
    Kind::Str(content.to_owned())
}

#[test]
fn doc_04_the_text_of_an_element_holds_no_comment_and_no_string() {
    let text = "const a = <p>don't \"quote\" // nor /* this */ http://x</p>; // one\nconst b = (\n  <div>\n    it's // and\n    /* lines\n  </div>\n); // two\n";
    assert_eq!(
        comments(Lang::Tsx, text),
        [(1, " one".to_owned()), (7, " two".to_owned())]
    );
    assert!(strings(Lang::Tsx, text).is_empty());
    assert!(
        comments(Lang::TypeScript, "<p>don't</p>; // a").is_empty(),
        "TypeScript reads no element, so the `'` opens a string"
    );
}

#[test]
fn doc_04_a_comment_in_braces_or_in_a_tag_is_a_comment() {
    let text =
        "const a = <div>{/* one */}<a // two\n  href=\"x\" /* three */ />{`y`}</div>; // four";
    assert_eq!(
        comments(Lang::Tsx, text),
        [
            (1, " one ".to_owned()),
            (1, " two".to_owned()),
            (2, " three ".to_owned()),
            (2, " four".to_owned())
        ]
    );
    assert_eq!(strings(Lang::Tsx, text), ["x", "y"]);
}

#[test]
fn doc_09_a_tag_gives_its_names_its_values_and_its_code() {
    let text = "x = <a aria-label=\"it's\" b='\\' dangerouslySetInnerHTML={{ __html: y }}\n  {...rest} />;";
    let punct = Kind::Punct;
    assert_eq!(
        tokens(text),
        [
            (1, ident("x")),
            (1, punct('=')),
            (1, punct('<')),
            (1, ident("a")),
            (1, ident("aria")),
            (1, punct('-')),
            (1, ident("label")),
            (1, punct('=')),
            (1, str("it's")),
            (1, ident("b")),
            (1, punct('=')),
            (1, str("\\")),
            (1, ident("dangerouslySetInnerHTML")),
            (1, punct('=')),
            (1, punct('{')),
            (1, punct('{')),
            (1, ident("__html")),
            (1, punct(':')),
            (1, ident("y")),
            (1, punct('}')),
            (1, punct('}')),
            (2, punct('{')),
            (2, punct('.')),
            (2, punct('.')),
            (2, punct('.')),
            (2, ident("rest")),
            (2, punct('}')),
            (2, punct('/')),
            (2, punct('>')),
            (2, punct(';')),
        ]
    );
    assert_eq!(
        tokens("<svg data--1x='v' xlink:href=\"h\"></svg>"),
        [
            (1, punct('<')),
            (1, ident("svg")),
            (1, ident("data")),
            (1, punct('-')),
            (1, punct('-')),
            (1, Kind::Other("1x".to_owned())),
            (1, punct('=')),
            (1, str("v")),
            (1, ident("xlink")),
            (1, punct(':')),
            (1, ident("href")),
            (1, punct('=')),
            (1, str("h")),
            (1, punct('>')),
            (1, punct('<')),
            (1, punct('/')),
            (1, ident("svg")),
            (1, punct('>')),
        ]
    );
}

#[test]
fn doc_09_braces_among_the_children_hold_code_with_elements_templates_and_comments() {
    let text = "const a = <ul>{items.map((i) => <li key={i}>{`${i}'s`} it's</li>) /* one */}</ul>;\ntest('b', () => {});";
    assert_eq!(comments(Lang::Tsx, text), [(1, " one ".to_owned())]);
    assert_eq!(strings(Lang::Tsx, text), ["b"]);
    let found = tokens(text);
    assert!(
        found.contains(&(1, Kind::Template("`${i}'s`".to_owned()))),
        "{found:?}"
    );
    assert!(found.contains(&(1, ident("key"))), "{found:?}");
    assert!(found.ends_with(&[
        (2, ident("test")),
        (2, Kind::Punct('(')),
        (2, str("b")),
        (2, Kind::Punct(',')),
        (2, Kind::Punct('(')),
        (2, Kind::Punct(')')),
        (2, Kind::Punct('=')),
        (2, Kind::Punct('>')),
        (2, Kind::Punct('{')),
        (2, Kind::Punct('}')),
        (2, Kind::Punct(')')),
        (2, Kind::Punct(';')),
    ]));
}

#[test]
fn doc_09_a_fragment_and_a_self_closing_element_are_elements() {
    let text = "const a = <><br/>it's <Foo.Bar x />'s</>; const b = 'c'; // d";
    assert_eq!(strings(Lang::Tsx, text), ["c"]);
    assert_eq!(comments(Lang::Tsx, text), [(1, " d".to_owned())]);
    let found = tokens(text);
    assert!(
        found
            .windows(3)
            .any(|three| three == [(1, ident("Foo")), (1, Kind::Punct('.')), (1, ident("Bar"))]),
        "{found:?}"
    );
}

#[test]
fn doc_09_a_less_than_sign_that_starts_no_element_is_punctuation() {
    for code in [
        "const a = b < c",
        "const a = b <c",
        "f<T>(x)",
        "let a: Array<string> = []",
        "const f = <T,>(x: T) => x",
        "const f = <T ,>(x: T) => x",
        "const f = <T extends U>(x: T) => x",
        "const f = < T>(x: T) => x",
        "if (a) <",
    ] {
        let text = format!("{code}; const s = \"it's\"; // e\n");
        assert_eq!(strings(Lang::Tsx, &text), ["it's"], "{code}");
        assert_eq!(comments(Lang::Tsx, &text), [(1, " e".to_owned())], "{code}");
        assert!(
            tokens(&text).contains(&(1, Kind::Punct('<'))),
            "{code}: {:?}",
            tokens(&text)
        );
    }
    let text = "const f = <T extends U>(x: T) => x; const s = '</T>'; // e";
    assert_eq!(strings(Lang::Tsx, text), ["</T>"]);
    assert_eq!(comments(Lang::Tsx, text), [(1, " e".to_owned())]);
}

#[test]
fn doc_09_an_element_that_doesnt_close_is_punctuation_and_what_follows_it_is_code() {
    let text = "type F = <T>(x: T) => T;\nconst s = \"it's\"; // one\nconst t = '// no';\nconst a = <p>don't</p>;\n";
    assert_eq!(comments(Lang::Tsx, text), [(2, " one".to_owned())]);
    let found = tokens(text);
    assert_eq!(
        found[..4],
        [
            (1, ident("type")),
            (1, ident("F")),
            (1, Kind::Punct('=')),
            (1, Kind::Punct('<')),
        ]
    );
    assert!(found.contains(&(2, str("it's"))), "{found:?}");
    assert!(found.contains(&(3, str("// no"))), "{found:?}");
    assert!(found.contains(&(4, ident("p"))), "{found:?}");
    let text =
        "const f = <T>(x: T) => x; const s = '</p>'; // two\nconst g = <T>(x: T) => x;\n// three";
    assert_eq!(
        comments(Lang::Tsx, text),
        [(1, " two".to_owned()), (3, " three".to_owned())]
    );
    assert_eq!(strings(Lang::Tsx, text), ["</p>"]);
}

#[test]
fn code_10_the_elements_of_a_file_are_those_that_close_each_by_the_line_it_starts_on() {
    let text = "type F = <T>(x: T) => T;\nconst a = <p>{b && <i />}</p>;\nconst c = d < e;\nconst f = <T,>(x: T) => x;\nconst g = <>\n<br/></>;\nconst h = <q>\n";

    let elements = lex(Lang::Tsx, text).elements;
    let typescript = lex(Lang::TypeScript, "const a = <p />;\n").elements;

    assert_eq!(elements, [2, 2, 5, 6]);
    assert_eq!(typescript, Vec::<usize>::new());
}
