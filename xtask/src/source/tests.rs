use super::{Comment, Kind, Lang, holds_word, lex};

mod jsx;

fn comments(lang: Lang, text: &str) -> Vec<(usize, String)> {
    lex(lang, text)
        .comments
        .into_iter()
        .map(|Comment { line, text }| (line, text))
        .collect()
}

fn strings(lang: Lang, text: &str) -> Vec<String> {
    lex(lang, text)
        .tokens
        .into_iter()
        .filter_map(|token| match token.kind {
            Kind::Str(text) => Some(text),
            _ => None,
        })
        .collect()
}

#[test]
fn doc_04_a_kind_is_read_from_the_name_of_a_file() {
    assert_eq!(Lang::of("xtask/src/main.rs"), Some(Lang::Rust));
    assert_eq!(Lang::of("src/shell/x.test.ts"), Some(Lang::TypeScript));
    assert_eq!(Lang::of("src/components/x.test.tsx"), Some(Lang::Tsx));
    assert_eq!(Lang::of("src/a.css"), Some(Lang::Css));
    for path in [
        "Cargo.toml",
        ".github/workflows/ci.yml",
        "a.yaml",
        "justfile",
        "tools/linux/Dockerfile",
    ] {
        assert_eq!(Lang::of(path), Some(Lang::Hash), "{path}");
    }
    for path in [
        "package.json",
        "README.md",
        "index.html",
        "Justfile",
        "a.jsx",
        "Cargo.lock",
    ] {
        assert_eq!(Lang::of(path), None, "{path}");
    }
}

#[test]
fn doc_04_comments_of_rust_are_read_with_their_lines() {
    let text = "/// doc\nlet a = 1; // after\n/* one\n   two /* nested */ still\n*/ let b = \"// no\";\n//! inner\r\n";
    assert_eq!(
        comments(Lang::Rust, text),
        [
            (1, "/ doc".to_owned()),
            (2, " after".to_owned()),
            (3, " one".to_owned()),
            (4, "   two /* nested */ still".to_owned()),
            (5, String::new()),
            (6, "! inner".to_owned()),
        ]
    );
}

#[test]
fn doc_04_a_string_of_rust_holds_no_comment() {
    let text = r####"let a = r#"a "// no" b"#; let c = '"'; // yes
let d = "a \" // no"; let e: &'static str = "x"; // yes too
let f = b"// no"; let g = br##"// "# no"##; let h = b'/'; // three
let r#fn = 1; // four
let i = "a\\"; // five"####;
    assert_eq!(
        comments(Lang::Rust, text),
        [
            (1, " yes".to_owned()),
            (2, " yes too".to_owned()),
            (3, " three".to_owned()),
            (4, " four".to_owned()),
            (5, " five".to_owned())
        ]
    );
    assert_eq!(
        strings(Lang::Rust, text),
        [
            "a \"// no\" b",
            "a \\\" // no",
            "x",
            "// no",
            "// \"# no",
            "a\\\\"
        ]
    );
}

#[test]
fn doc_04_a_lifetime_and_a_character_of_rust_are_no_string() {
    let text = "fn f<'a>(x: &'a str) -> char { '\\'' } // a\nlet q = '\\u{1F600}'; // b";
    assert_eq!(
        comments(Lang::Rust, text),
        [(1, " a".to_owned()), (2, " b".to_owned())]
    );
    assert!(strings(Lang::Rust, text).is_empty());
}

#[test]
fn doc_04_strings_templates_and_patterns_of_typescript_hold_no_comment() {
    let text = "const a = '// no'; const b = \"/* no */\"; // one\nconst c = `x ${'// no'} ${`${1}`} y`; /* two */\nconst d = /\\/\\/[/]/g.test(x) / 2; // three\nconst e = {} / 2; // four";
    for lang in [Lang::TypeScript, Lang::Tsx] {
        assert_eq!(
            comments(lang, text),
            [
                (1, " one".to_owned()),
                (2, " two ".to_owned()),
                (3, " three".to_owned()),
                (4, " four".to_owned())
            ],
            "{lang:?}"
        );
        let tokens = lex(lang, text).tokens;
        assert!(
            tokens
                .iter()
                .any(|token| matches!(token.kind, Kind::Template(_)) && token.line == 2),
            "{lang:?}"
        );
        assert_eq!(strings(lang, "test(`a b`, () => {})"), ["a b"], "{lang:?}");
        assert_eq!(
            lex(lang, "const $a = 1;").tokens[1].kind,
            Kind::Ident("$a".to_owned()),
            "{lang:?}"
        );
    }
}

#[test]
fn doc_04_css_has_comments_between_slash_and_star_alone() {
    let text = "a { background: url(http://x/y); } /* one */\n.b::after { content: '/* no */'; }";
    assert_eq!(comments(Lang::Css, text), [(1, " one ".to_owned())]);
}

#[test]
fn doc_04_a_hash_starts_a_comment_at_a_line_start_or_after_a_space() {
    let text = "# one\nkey = \"a # no\" # two\nurl = 'https://x/#no'\nrun: echo a#no\n\t#three\nname: \"a \\\" # no\"";
    assert_eq!(
        comments(Lang::Hash, text),
        [
            (1, " one".to_owned()),
            (2, " two".to_owned()),
            (5, "three".to_owned())
        ]
    );
}

#[test]
fn doc_04_a_quote_that_no_later_quote_on_the_line_closes_encloses_nothing() {
    let text = "run: echo it's ready # ubuntu-latest\nname: Don't wait # TODO\nrun: echo \"a # b\nkey = 'it''s' # c\nrun: echo \"it's\" # d\nrun: echo 'a \" b' # e\nrun: echo \"a\" \"b # f";
    assert_eq!(
        comments(Lang::Hash, text),
        [
            (1, " ubuntu-latest".to_owned()),
            (2, " TODO".to_owned()),
            (3, " b".to_owned()),
            (4, " c".to_owned()),
            (5, " d".to_owned()),
            (6, " e".to_owned()),
            (7, " f".to_owned())
        ]
    );
}

#[test]
fn doc_04_a_word_stands_alone() {
    assert!(holds_word("TODO: later", "TODO"));
    assert!(holds_word("a (FIXME)", "FIXME"));
    assert!(holds_word("XXX", "XXX"));
    assert!(!holds_word("TODOS", "TODO"));
    assert!(!holds_word("_TODO", "TODO"));
    assert!(!holds_word("XXXX", "XXX"));
    assert!(!holds_word("todo", "TODO"));
    assert!(
        holds_word("éTODO é TODO", "TODO"),
        "the second stands alone"
    );
}

#[test]
fn doc_09_tokens_of_rust_are_read_with_their_lines() {
    let tokens = lex(Lang::Rust, "#[test]\nfn a() {}");
    let kinds: Vec<(usize, Kind)> = tokens
        .tokens
        .into_iter()
        .map(|token| (token.line, token.kind))
        .collect();
    assert_eq!(
        kinds,
        [
            (1, Kind::Punct('#')),
            (1, Kind::Punct('[')),
            (1, Kind::Ident("test".to_owned())),
            (1, Kind::Punct(']')),
            (2, Kind::Ident("fn".to_owned())),
            (2, Kind::Ident("a".to_owned())),
            (2, Kind::Punct('(')),
            (2, Kind::Punct(')')),
            (2, Kind::Punct('{')),
            (2, Kind::Punct('}')),
        ]
    );
}
