//! What the checks read of a file of code: its comments, and the tokens of its code, with each
//! string's content apart from the code.

mod lexer;

/// The kind of a file of code, by the comments that it writes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Lang {
    /// `*.rs`: comments after `//` and between `/*` and `*/`, which nest.
    Rust,
    /// `*.ts`: comments after `//` and between `/*` and `*/`.
    TypeScript,
    /// `*.css`: comments between `/*` and `*/`.
    Css,
    /// `*.toml`, `*.yml`, `*.yaml`, `justfile` and `Dockerfile`: a comment from a `#` that starts
    /// its line or follows a space or a tab, outside a string that `"` or `'` encloses on the line,
    /// to the line's end.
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
            (_, Some("css")) => Some(Self::Css),
            (_, Some("toml" | "yml" | "yaml")) | ("justfile" | "Dockerfile", _) => Some(Self::Hash),
            _ => None,
        }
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
    /// A template literal of TypeScript with a `${`.
    Template,
    /// One character of punctuation.
    Punct(char),
    /// A number: a digit of ASCII, and the letters and digits of ASCII, `_` and each `.` before a
    /// digit that follow it; a character or a byte of Rust, such as `'x'` or `b'x'`; the `'` that
    /// starts a lifetime or a label of Rust, such as `'a`, whose name is the [`Kind::Ident`] after
    /// it; or a regular expression of TypeScript.
    Other,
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
}

/// Reads `text`, a file of the kind `lang`.
pub fn lex(lang: Lang, text: &str) -> Lexed {
    match lang {
        Lang::Hash => Lexed {
            comments: hash_comments(text),
            tokens: Vec::new(),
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
/// where the line holds one.
pub fn hash_comment_start(line: &str) -> Option<usize> {
    let mut quote: Option<char> = None;
    let mut previous = ' ';
    let mut chars = line.char_indices();
    while let Some((at, c)) = chars.next() {
        match quote {
            Some('"') if c == '\\' => {
                chars.next();
            }
            Some(q) if c == q => quote = None,
            Some(_) => {}
            None if c == '"' || c == '\'' => quote = Some(c),
            None if c == '#' && (previous == ' ' || previous == '\t') => return Some(at),
            None => {}
        }
        previous = c;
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
