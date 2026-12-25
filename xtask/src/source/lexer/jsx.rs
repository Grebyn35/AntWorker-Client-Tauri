//! The reader of the elements of JSX in a file of [`Lang::Tsx`](super::Lang::Tsx).

use super::{Kind, Lexer};

/// Whether `c` may start a name of JSX.
fn starts_name(c: char) -> bool {
    c.is_alphabetic() || c == '_' || c == '$'
}

/// Whether `c` may stand in a part of a name of JSX, between its `-`, `.` and `:`.
fn in_name(c: char) -> bool {
    c.is_alphanumeric() || c == '_' || c == '$'
}

impl Lexer {
    /// Whether a `<` here starts an element: a `/` here would start a regular expression
    /// ([`Lexer::regex_may_start`]), and a letter, `_`, `$` or `>` follows the `<`, but not where
    /// a name follows it that `,` or the name `extends` follows, after white space or none, as in
    /// `<T,>` and `<T extends U>`, which start type parameters.
    pub(super) fn element_may_start(&self) -> bool {
        if !self.regex_may_start() {
            return false;
        }
        match self.peek(1) {
            Some('>') => true,
            Some(c) if starts_name(c) => !self.type_parameters(),
            _ => false,
        }
    }

    /// Whether the name after the `<` here, and the white space after the name, are followed by
    /// `,` or by the name `extends`.
    fn type_parameters(&self) -> bool {
        let mut ahead = 1;
        while self.peek(ahead).is_some_and(in_name) {
            ahead += 1;
        }
        while self.peek(ahead).is_some_and(char::is_whitespace) {
            ahead += 1;
        }
        if self.peek(ahead) == Some(',') {
            return true;
        }
        let word: String = self.chars[self.at + ahead..]
            .iter()
            .take_while(|&&c| in_name(c))
            .collect();
        word == "extends"
    }

    /// Reads the element that starts at the `<` here ([`Lexer::element`]). Where it doesn't
    /// close, it reads the `<` as punctuation alone, and puts back the tokens, the comments, the
    /// elements, the texts and the line that it had before the element, so that what follows the `<` is read
    /// again.
    pub(super) fn element_or_punct(&mut self) {
        let (at, line) = (self.at, self.line);
        let (tokens, comments, elements, texts) = (
            self.out.tokens.len(),
            self.out.comments.len(),
            self.out.elements.len(),
            self.out.texts.len(),
        );
        if !self.failed.contains(&at) && self.element() {
            return;
        }
        self.failed.insert(at);
        self.at = at;
        self.line = line;
        self.out.tokens.truncate(tokens);
        self.out.comments.truncate(comments);
        self.out.elements.truncate(elements);
        self.out.texts.truncate(texts);
        self.bump();
        self.push(line, Kind::Punct('<'));
    }

    /// Reads an element from its `<` to the end of its closing tag, or of its opening tag where
    /// `/>` ends it, after adding its line to the elements: whether it closed, which it doesn't
    /// where neither a name nor `>` follows the `<` ([`Lexer::tag_name`]), where
    /// [`Lexer::opening_tag`] gives `None`, or where [`Lexer::children`] gives `false`.
    fn element(&mut self) -> bool {
        let line = self.line;
        self.out.elements.push(line);
        self.bump();
        self.push(line, Kind::Punct('<'));
        let Some(name) = self.tag_name() else {
            return false;
        };
        match self.opening_tag() {
            Some(true) => true,
            Some(false) => self.children(&name),
            None => false,
        }
    }

    /// Reads the name of a tag, which is empty where `>` follows: its text, or `None` where
    /// neither a name nor `>` follows.
    fn tag_name(&mut self) -> Option<String> {
        if self.peek(0) == Some('>') {
            return Some(String::new());
        }
        self.name()
    }

    /// Reads a name of JSX, which starts with a letter, `_` or `$`, and goes on with letters,
    /// digits, `_`, `$`, `-`, `.` and `:`, as code reads it: each `-`, `.` and `:` is a
    /// [`Kind::Punct`], and what stands between them a name or a number. Its text, or `None` where
    /// no name starts here.
    fn name(&mut self) -> Option<String> {
        if !self.peek(0).is_some_and(starts_name) {
            return None;
        }
        let start = self.at;
        loop {
            match self.peek(0) {
                Some(c) if c.is_ascii_digit() => self.number(),
                Some(c) if in_name(c) => self.ident(),
                Some(c @ ('-' | '.' | ':')) => {
                    let line = self.line;
                    self.bump();
                    self.push(line, Kind::Punct(c));
                }
                _ => break,
            }
        }
        Some(self.chars[start..self.at].iter().collect())
    }

    /// Reads an opening tag after its name, up to its `/>` or its `>`: `Some(true)` where `/>`
    /// ends it, `Some(false)` where `>` does, and `None` where the text ends before, or where the
    /// tag holds anything but white space, comments, names, `=`, values between quotes,
    /// `{ ... }` that closes, and an element that closes right after `=`.
    fn opening_tag(&mut self) -> Option<bool> {
        while let Some(c) = self.peek(0) {
            let line = self.line;
            match c {
                c if c.is_whitespace() => {
                    self.bump();
                }
                '/' if self.peek(1) == Some('/') => self.line_comment(),
                '/' if self.peek(1) == Some('*') => self.block_comment(),
                '/' if self.peek(1) == Some('>') => {
                    self.at += 2;
                    self.push(line, Kind::Punct('/'));
                    self.push(line, Kind::Punct('>'));
                    return Some(true);
                }
                '>' => {
                    self.bump();
                    self.push(line, Kind::Punct('>'));
                    return Some(false);
                }
                '=' => {
                    self.bump();
                    self.push(line, Kind::Punct('='));
                }
                '"' | '\'' => {
                    self.bump();
                    let content = self.attribute_value(c);
                    self.push(line, Kind::Str(content));
                }
                '{' => {
                    if !self.container() {
                        return None;
                    }
                }
                '<' if self
                    .out
                    .tokens
                    .last()
                    .is_some_and(|last| last.is_punct('=')) =>
                {
                    if !self.element() {
                        return None;
                    }
                }
                c if starts_name(c) => {
                    self.name();
                }
                _ => return None,
            }
        }
        None
    }

    /// Reads a value of an attribute after its opening `quote`, and its closing quote: the
    /// content ends at the first `quote`, which no `\` escapes.
    fn attribute_value(&mut self, quote: char) -> String {
        let mut content = String::new();
        while let Some(c) = self.bump() {
            if c == quote {
                break;
            }
            content.push(c);
        }
        content
    }

    /// Reads `{ ... }` as code ([`Lexer::code`]), with its `{` and its `}` as punctuation:
    /// whether a `}` closed it.
    fn container(&mut self) -> bool {
        self.push(self.line, Kind::Punct('{'));
        self.bump();
        let closed = self.code(true);
        if closed {
            self.push(self.line, Kind::Punct('}'));
        }
        closed
    }

    /// Reads the children of the element `name`, up to the end of its closing tag: whether that
    /// tag closes the element ([`Lexer::closing_tag`]). The text holds no token and no comment,
    /// `{ ... }` is code ([`Lexer::container`]), `</` starts the closing tag, and any other `<`
    /// starts an element.
    fn children(&mut self, name: &str) -> bool {
        while let Some(c) = self.peek(0) {
            let read = match c {
                '{' => self.container(),
                '<' if self.peek(1) == Some('/') => return self.closing_tag(name),
                '<' => self.element(),
                _ => {
                    self.text();
                    true
                }
            };
            if !read {
                return false;
            }
        }
        false
    }

    /// Reads the text of an element up to a `{` or a `<`, into the texts ([`texts`](crate::source::Lexed::texts)).
    fn text(&mut self) {
        let start = self.at;
        while self.peek(0).is_some_and(|c| !matches!(c, '{' | '<')) {
            self.bump();
        }
        let written = self.written(start);
        let words = written.split_whitespace().collect::<Vec<_>>().join(" ");
        let space = |side: &str| {
            if side.is_empty() || side.contains('\n') {
                ""
            } else {
                " "
            }
        };
        let before = &written[..written.len() - written.trim_start().len()];
        let after = &written[written.trim_end().len()..];
        let text = if words.is_empty() {
            space(&written).to_owned()
        } else {
            format!("{}{words}{}", space(before), space(after))
        };
        if !text.is_empty() {
            self.out.texts.push((self.out.tokens.len(), text));
        }
    }

    /// Reads a closing tag from its `</`: whether it closes the element `name`, as it does where
    /// the tag is `</`, white space or none, `name`, white space or none, and `>`.
    fn closing_tag(&mut self, name: &str) -> bool {
        let line = self.line;
        self.at += 2;
        self.push(line, Kind::Punct('<'));
        self.push(line, Kind::Punct('/'));
        self.skip_white_space();
        if self.tag_name().is_none_or(|closing| closing != name) {
            return false;
        }
        self.skip_white_space();
        let line = self.line;
        if self.peek(0) != Some('>') {
            return false;
        }
        self.bump();
        self.push(line, Kind::Punct('>'));
        true
    }

    fn skip_white_space(&mut self) {
        while self.peek(0).is_some_and(char::is_whitespace) {
            self.bump();
        }
    }
}
