//! The reader of Rust, TypeScript, with JSX or without, and CSS: comments, strings and tokens.

mod jsx;

use std::collections::HashSet;

use super::{Comment, Kind, Lang, Lexed, Token};

/// The names after which a `/` of TypeScript starts a regular expression.
const BEFORE_REGEX: [&str; 13] = [
    "return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw",
    "yield", "await",
];

/// Reads `text` as `lang`, which is not [`Lang::Hash`].
pub fn lex(lang: Lang, text: &str) -> Lexed {
    let mut lexer = Lexer {
        lang,
        chars: text.chars().collect(),
        at: 0,
        line: 1,
        out: Lexed::default(),
        failed: HashSet::new(),
    };
    lexer.code(false);
    lexer.out
}

struct Lexer {
    lang: Lang,
    chars: Vec<char>,
    at: usize,
    line: usize,
    out: Lexed,
    /// Where a `<` was read as an element of JSX that didn't close, and is punctuation.
    failed: HashSet<usize>,
}

impl Lexer {
    fn peek(&self, ahead: usize) -> Option<char> {
        self.chars.get(self.at + ahead).copied()
    }

    /// Moves one character on, counting lines.
    fn bump(&mut self) -> Option<char> {
        let c = self.peek(0)?;
        self.at += 1;
        if c == '\n' {
            self.line += 1;
        }
        Some(c)
    }

    fn push(&mut self, line: usize, kind: Kind) {
        self.out.tokens.push(Token { line, kind });
    }

    /// Reads code up to the end of the text, or, where `nested`, up to the `}` that closes a `${`
    /// of a template literal or a `{` of JSX, which it reads too: whether it read that `}`.
    fn code(&mut self, nested: bool) -> bool {
        let mut depth = 0usize;
        while let Some(c) = self.peek(0) {
            let line = self.line;
            match c {
                c if c.is_whitespace() => {
                    self.bump();
                }
                '/' if self.peek(1) == Some('/') && self.lang != Lang::Css => self.line_comment(),
                '/' if self.peek(1) == Some('*') => self.block_comment(),
                '"' => {
                    self.bump();
                    let content = self.quoted('"');
                    self.push(line, Kind::Str(content));
                }
                '\'' if self.lang == Lang::Rust => self.quote_of_rust(),
                '\'' => {
                    self.bump();
                    let content = self.quoted('\'');
                    self.push(line, Kind::Str(content));
                }
                '`' if self.lang.is_typescript() => self.template(),
                '/' if self.lang.is_typescript() && self.regex_may_start() => self.regex(),
                '<' if self.lang == Lang::Tsx && self.element_may_start() => {
                    self.element_or_punct();
                }
                '{' => {
                    depth += 1;
                    self.bump();
                    self.push(line, Kind::Punct('{'));
                }
                '}' if nested && depth == 0 => {
                    self.bump();
                    return true;
                }
                '}' => {
                    depth = depth.saturating_sub(1);
                    self.bump();
                    self.push(line, Kind::Punct('}'));
                }
                c if c.is_ascii_digit() => self.number(),
                c if c.is_alphabetic() || c == '_' || (c == '$' && self.lang.is_typescript()) => {
                    self.ident()
                }
                c => {
                    self.bump();
                    self.push(line, Kind::Punct(c));
                }
            }
        }
        false
    }

    fn line_comment(&mut self) {
        let line = self.line;
        self.at += 2;
        let mut text = String::new();
        while let Some(c) = self.peek(0).filter(|&c| c != '\n') {
            text.push(c);
            self.at += 1;
        }
        self.out.comments.push(Comment {
            line,
            text: text.trim_end_matches('\r').to_owned(),
        });
    }

    fn block_comment(&mut self) {
        self.at += 2;
        let mut depth = 1usize;
        let mut line = self.line;
        let mut text = String::new();
        while let Some(c) = self.peek(0) {
            if c == '*' && self.peek(1) == Some('/') {
                self.at += 2;
                depth -= 1;
                if depth == 0 {
                    break;
                }
                text.push_str("*/");
            } else if c == '/' && self.peek(1) == Some('*') && self.lang == Lang::Rust {
                self.at += 2;
                depth += 1;
                text.push_str("/*");
            } else if c == '\n' {
                self.bump();
                self.out.comments.push(Comment {
                    line,
                    text: std::mem::take(&mut text).trim_end_matches('\r').to_owned(),
                });
                line = self.line;
            } else {
                text.push(c);
                self.at += 1;
            }
        }
        self.out.comments.push(Comment { line, text });
    }

    /// Reads a string's content after its opening `quote`, and its closing quote: the content takes
    /// each `\` with the character after it, and ends at the first `quote` that no `\` took, as
    /// the second `"` of `"\\"` is.
    fn quoted(&mut self, quote: char) -> String {
        let mut content = String::new();
        while let Some(c) = self.bump() {
            if c == quote {
                break;
            }
            content.push(c);
            if c == '\\'
                && let Some(next) = self.bump()
            {
                content.push(next);
            }
        }
        content
    }

    /// A `'` of Rust: a character, such as `'x'` or `'\n'`, or a lifetime or a label.
    fn quote_of_rust(&mut self) {
        let (line, start) = (self.line, self.at);
        if self.peek(1) == Some('\\') {
            self.bump();
            self.quoted('\'');
        } else if self.peek(2) == Some('\'') {
            self.at += 3;
        } else {
            self.bump();
        }
        self.push_other(line, start);
    }

    /// What is written from `start` to here.
    fn written(&self, start: usize) -> String {
        self.chars[start..self.at].iter().collect()
    }

    fn push_other(&mut self, line: usize, start: usize) {
        self.push(line, Kind::Other(self.written(start)));
    }

    /// A template literal of TypeScript, from its opening `` ` ``.
    fn template(&mut self) {
        let (line, start) = (self.line, self.at);
        self.bump();
        let mut content = String::new();
        let mut substituted = false;
        while let Some(c) = self.bump() {
            match c {
                '`' => break,
                '\\' => {
                    content.push(c);
                    if let Some(next) = self.bump() {
                        content.push(next);
                    }
                }
                '$' if self.peek(0) == Some('{') => {
                    self.bump();
                    substituted = true;
                    self.code(true);
                }
                c => content.push(c),
            }
        }
        self.push(
            line,
            if substituted {
                Kind::Template(self.written(start))
            } else {
                Kind::Str(content)
            },
        );
    }

    /// Whether a `/` here starts a regular expression: it follows no token, or a punctuation but
    /// `)`, `]` and `}`, or one of [`BEFORE_REGEX`].
    fn regex_may_start(&self) -> bool {
        match self.out.tokens.last().map(|token| &token.kind) {
            None => true,
            Some(Kind::Punct(c)) => !matches!(c, ')' | ']' | '}'),
            Some(Kind::Ident(name)) => BEFORE_REGEX.contains(&name.as_str()),
            Some(_) => false,
        }
    }

    /// A regular expression of TypeScript, up to its closing `/` outside a class `[...]`, and its
    /// flags. It ends at the line's end where it isn't closed.
    fn regex(&mut self) {
        let (line, start) = (self.line, self.at);
        self.bump();
        let mut class = false;
        while let Some(c) = self.peek(0).filter(|&c| c != '\n') {
            self.at += 1;
            match c {
                '\\' => {
                    self.bump();
                }
                '[' => class = true,
                ']' => class = false,
                '/' if !class => break,
                _ => {}
            }
        }
        while self.peek(0).is_some_and(|c| c.is_ascii_alphabetic()) {
            self.at += 1;
        }
        self.push_other(line, start);
    }

    fn number(&mut self) {
        let (line, start) = (self.line, self.at);
        while let Some(c) = self.peek(0) {
            let fraction = c == '.' && self.peek(1).is_some_and(|next| next.is_ascii_digit());
            if !(c.is_ascii_alphanumeric() || c == '_' || fraction) {
                break;
            }
            self.at += 1;
        }
        self.push_other(line, start);
    }

    fn ident(&mut self) {
        let line = self.line;
        let mut name = String::new();
        while let Some(c) = self
            .peek(0)
            .filter(|&c| c.is_alphanumeric() || c == '_' || (c == '$' && self.lang.is_typescript()))
        {
            name.push(c);
            self.at += 1;
        }
        if self.lang == Lang::Rust && self.prefix_of_rust(&name, line) {
            return;
        }
        self.push(line, Kind::Ident(name));
    }

    /// Reads what follows a name of Rust that prefixes a literal: `r"..."` or `r#"..."#` and
    /// their byte and C forms, `b"..."`, `c"..."`, `b'x'`, and a raw name `r#name`. Whether it did.
    fn prefix_of_rust(&mut self, name: &str, line: usize) -> bool {
        let raw = matches!(name, "r" | "br" | "cr");
        let hashes = self.chars[self.at..]
            .iter()
            .take_while(|&&c| c == '#')
            .count();
        if raw && self.peek(hashes) == Some('"') {
            self.at += hashes + 1;
            let mut content = String::new();
            while let Some(c) = self.bump() {
                let closing = c == '"' && (0..hashes).all(|ahead| self.peek(ahead) == Some('#'));
                if closing {
                    self.at += hashes;
                    break;
                }
                content.push(c);
            }
            self.push(line, Kind::Str(content));
            return true;
        }
        if name == "r" && hashes == 1 && self.peek(1).is_some_and(|c| c.is_alphabetic() || c == '_')
        {
            self.at += 1;
            self.ident();
            return true;
        }
        if matches!(name, "b" | "c") && self.peek(0) == Some('"') {
            self.bump();
            let content = self.quoted('"');
            self.push(line, Kind::Str(content));
            return true;
        }
        if name == "b" && self.peek(0) == Some('\'') {
            let start = self.at;
            self.bump();
            self.quoted('\'');
            self.push_other(line, start);
            return true;
        }
        false
    }
}
