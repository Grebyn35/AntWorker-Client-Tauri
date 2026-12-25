//! What the checks read of a file of code: its comments, and the tokens of its code, with each
//! string's content apart from the code.

mod lexer;

/// The kind of a file of code, by how the checks read its comments and its code.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Lang {
    /// `*.rs`: comments after `//` and between `/*` and `*/`, which nest.
    Rust,
    /// `*.ts`: comments after `//` and between `/*` and `*/`.
    TypeScript,
    /// `*.tsx`: what [`Lang::TypeScript`] reads, and the elements of JSX. A `<` in code starts an
    /// element where a `/` would start a regular expression and a letter, `_`, `$` or `>` follows
    /// the `<`, but not where a name and then `,` or the name `extends` follow it, as in
    /// `<T,>(x: T) => x`, which TypeScript reads as type parameters. An opening tag is `<`, a name,
    /// or none where `>` follows the `<`, as in `<>`, then white space, comments, names, `=`,
    /// values between quotes, `{ ... }` and an element right after `=`, up to `/>`, which ends the
    /// element, or `>`, after which come its children and its closing tag: `</`, the opening tag's
    /// name, and `>`, with white space or none around the name. A tag's `<`, `/`, `>` and `=` are
    /// punctuation, a name is read as code reads `a-b.c:d`, and a value between quotes is a string,
    /// in which `\` escapes nothing. `{ ... }`, in a tag or among the children, is code up to its
    /// `}`, with its braces as punctuation, a `<` among the children that `/` doesn't follow starts
    /// an element, and the children's other text holds no token and no comment. Where an element
    /// that starts in code doesn't close so, such as where the text ends first, its `<` is
    /// punctuation, and what follows the `<` is read again as code.
    Tsx,
    /// `*.css`: comments between `/*` and `*/`.
    Css,
    /// `*.toml`, `*.yml`, `*.yaml`, `justfile` and `Dockerfile`: a comment from a `#` that starts
    /// its line or follows a space or a tab, outside a string that `"` or `'` encloses on the line,
    /// to the line's end ([`hash_comment_start`]).
    Hash,
}

impl Lang {
    /// The kind of the file at `path`, or `None` where it is no file of code that the checks read.
    pub fn of(path: &str) -> Option<Self> {
        let name = crate::walk::name(path);
        let extension = name.rsplit_once('.').map(|(_, extension)| extension);
        match (name, extension) {
            (_, Some("rs")) => Some(Self::Rust),
            (_, Some("ts")) => Some(Self::TypeScript),
            (_, Some("tsx")) => Some(Self::Tsx),
            (_, Some("css")) => Some(Self::Css),
            (_, Some("toml" | "yml" | "yaml")) | ("justfile" | "Dockerfile", _) => Some(Self::Hash),
            _ => None,
        }
    }

    /// Whether the kind is [`Lang::TypeScript`] or [`Lang::Tsx`].
    pub fn is_typescript(self) -> bool {
        matches!(self, Self::TypeScript | Self::Tsx)
    }
}

/// One line of a comment, without what opens or closes the comment.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Comment {
    pub line: usize,
    pub text: String,
}

/// A token of code.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Kind {
    /// A name: letters, digits, `_` and, in TypeScript, `$`, not starting with a digit.
    Ident(String),
    /// A string's content, as it is written between its quotes. In TypeScript, a template
    /// literal with no `${` is a string.
    Str(String),
    /// A template literal of TypeScript with a `${`, as it is written, after the tokens of the code in
    /// it.
    Template(String),
    /// One character of punctuation.
    Punct(char),
    /// A number: a digit of ASCII, and the letters and digits of ASCII, `_` and each `.` before a
    /// digit that follow it; a character or a byte of Rust, such as `'x'` or `b'x'`; the `'` that
    /// starts a lifetime or a label of Rust, such as `'a`, whose name is the [`Kind::Ident`] after
    /// it; or a regular expression of TypeScript; each as it is written.
    Other(String),
}

/// A token and the line that it starts on.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Token {
    pub line: usize,
    pub kind: Kind,
}

impl Token {
    /// Whether the token is the name `name`.
    pub fn is_ident(&self, name: &str) -> bool {
        matches!(&self.kind, Kind::Ident(found) if found == name)
    }

    /// Whether the token is the punctuation `c`.
    pub fn is_punct(&self, c: char) -> bool {
        self.kind == Kind::Punct(c)
    }
}

/// What the checks read of a file of code.
#[derive(Debug, Default)]
pub struct Lexed {
    /// Each line of each comment, in order.
    pub comments: Vec<Comment>,
    /// The tokens of the code, which for [`Lang::Hash`] are none.
    pub tokens: Vec<Token>,
    /// The line that each element of JSX starts on, in the order of their starts: each element
    /// that [`Lang::Tsx`] reads, which is one that closes, and none in a file of another kind.
    pub elements: Vec<usize>,
    /// The text of the children of the elements of JSX, by the place among `tokens` of the token that
    /// follows it: its words, with a space between two, and one before the first and after the last
    /// where white space with no line's end stands there. Text of white space with a line's end alone
    /// is none.
    pub texts: Vec<(usize, String)>,
}

/// Reads `text`, a file of the kind `lang`, as the doc comment of `lang` says.
pub fn lex(lang: Lang, text: &str) -> Lexed {
    match lang {
        Lang::Hash => Lexed {
            comments: hash_comments(text),
            ..Lexed::default()
        },
        _ => lexer::lex(lang, text),
    }
}

fn hash_comments(text: &str) -> Vec<Comment> {
    text.lines()
        .enumerate()
        .filter_map(|(index, line)| {
            hash_comment_start(line).map(|at| Comment {
                line: index + 1,
                text: line[at + 1..].to_owned(),
            })
        })
        .collect()
}

/// The byte of the `#` that starts the comment of `line`, a line of a file of [`Lang::Hash`],
/// where the line holds one: the first `#` that starts the line or follows a space or a tab,
/// outside a string. A `"` or a `'` outside a string opens one where a later quote of its kind on
/// the line closes it ([`string_end`]), and is a character like another where none does.
pub fn hash_comment_start(line: &str) -> Option<usize> {
    let mut previous = ' ';
    let mut at = 0;
    while let Some(c) = line[at..].chars().next() {
        if c == '#' && (previous == ' ' || previous == '\t') {
            return Some(at);
        }
        at += c.len_utf8();
        if c == '"' || c == '\'' {
            at += string_end(&line[at..], c).map_or(0, |end| end + 1);
        }
        previous = c;
    }
    None
}

/// The byte of `rest` that holds the `quote` that closes a string which `quote` opens just before
/// `rest`, where one does: the first `quote` of `rest` that, where `quote` is `"`, no `\`
/// escapes.
fn string_end(rest: &str, quote: char) -> Option<usize> {
    let mut chars = rest.char_indices();
    while let Some((at, c)) = chars.next() {
        if quote == '"' && c == '\\' {
            chars.next();
        } else if c == quote {
            return Some(at);
        }
    }
    None
}

/// Whether `text` holds `word` with no letter, digit or `_` just before or just after it.
pub fn holds_word(text: &str, word: &str) -> bool {
    let is_word = |c: char| c.is_alphanumeric() || c == '_';
    text.match_indices(word).any(|(at, _)| {
        let before = text[..at].chars().next_back();
        let after = text[at + word.len()..].chars().next();
        !before.is_some_and(is_word) && !after.is_some_and(is_word)
    })
}

#[cfg(test)]
mod tests;
