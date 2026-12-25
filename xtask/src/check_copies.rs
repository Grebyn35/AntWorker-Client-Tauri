//! `check-copies`: no two blocks of the tests' code hold the same steps in a row (TEST-07).

use std::collections::HashMap;
use std::ops::RangeInclusive;
use std::path::Path;

use crate::failure::Failure;
use crate::source::{self, Kind, Lang, Token};
use crate::{check_tests, walk};

/// How many equal statements in a row are a copy.
pub const STATEMENTS: usize = 4;

/// The directories whose `*.rs` files are the shell's tests, the app tests, and what they share.
const RUST_DIRS: [&str; 2] = ["src-tauri/tests/", "tests/"];

/// The directory of the checks, whose tests stand in files of their own ([`of_the_checks`]), or in
/// the module `tests` at a file's end.
const XTASK: &str = "xtask/src/";

/// The directory of what the window tests share.
const WINDOW_SUPPORT: &str = "tests/window/";

/// The names that a statement starts with which ends with the `}` of its last block, and no `;`.
const BLOCKS: [&str; 16] = [
    "async", "class", "enum", "fn", "for", "function", "if", "impl", "loop", "match", "mod",
    "struct", "switch", "try", "unsafe", "while",
];

/// The names that carry a statement of [`BLOCKS`] on after a `}`.
const CARRY_ON: [&str; 3] = ["catch", "else", "finally"];

/// A statement of a block: the line that it starts on, and its text, as [`text_of`] gives it.
struct Statement {
    line: usize,
    text: String,
}

/// Where a run of statements stands.
#[derive(Clone, Copy)]
struct Place {
    file: usize,
    block: usize,
    line: usize,
}

/// Fails where [`walk::files`] fails, with that failure alone, and otherwise on each file of the
/// tests ([`kind_of`]) that can't be read as text, and on each run of [`STATEMENTS`] statements in
/// a row that a block of an earlier file, or an earlier block of the file, holds too: once for a
/// run that is longer, at its first statement, and not where the run stands inside a statement of
/// a run that failed.
///
/// A block is what stands between a `{` and its `}`, such as the body of a test or of a function,
/// and holds the statements of [`statements`]. Two statements are equal where their lines hold the
/// same text ([`text_of`]), so two that differ in one value, such as a number of milliseconds, are
/// two statements. Two runs in one block are no copy: a test that acts again, or that goes through
/// cases in turn, says each step where it stands.
pub fn check(root: &Path) -> Vec<Failure> {
    let files = match walk::files(root) {
        Ok(files) => files,
        Err(failure) => return vec![failure],
    };
    let mut failures = Vec::new();
    let mut read = Vec::new();
    for path in files {
        let Some(lang) = kind_of(&path) else { continue };
        match walk::read(root, &path) {
            Ok(text) => {
                let blocks = blocks(&path, lang, &text);
                read.push((path, blocks));
            }
            Err(failure) => failures.push(failure),
        }
    }
    let mut first: HashMap<Vec<&str>, Place> = HashMap::new();
    for (file, (path, blocks)) in read.iter().enumerate() {
        let mut failed: Vec<RangeInclusive<usize>> = Vec::new();
        for (block, statements) in blocks.iter().enumerate() {
            for run in statements.windows(STATEMENTS) {
                let line = run[0].line;
                let texts: Vec<&str> = run.iter().map(|one| one.text.as_str()).collect();
                let place = Place { file, block, line };
                let earlier = *first.entry(texts).or_insert(place);
                let copied = (earlier.file, earlier.block) != (file, block);
                let inside = failed.iter().any(|lines| lines.contains(&line));
                if copied && !inside {
                    failures.push(Failure::at(
                        path,
                        line,
                        format!(
                            "{STATEMENTS} statements in a row that {}:{} holds too: one function of the tests holds them, which both call (TEST-07)",
                            read[earlier.file].0, earlier.line
                        ),
                    ));
                }
                if copied {
                    failed.push(line..=last_line(statements, run));
                }
            }
        }
    }
    failures
}

/// The line before the statement that follows `run` in `statements`, or the line that the last of
/// `run` starts on where none follows.
fn last_line(statements: &[Statement], run: &[Statement]) -> usize {
    let last = run.last().map_or(0, |one| one.line);
    statements
        .iter()
        .map(|one| one.line)
        .find(|line| *line > last)
        .map_or(last, |next| next - 1)
}

/// The kind of the file at `path` where the check reads it: a `*.rs` file under one of
/// [`RUST_DIRS`], one under [`XTASK`], of which it reads what [`blocks`] says, a file of the
/// window's tests ([`check_tests::window_test`]), and a `*.ts` or `*.tsx` file under
/// [`WINDOW_SUPPORT`].
fn kind_of(path: &str) -> Option<Lang> {
    let lang = Lang::of(path)?;
    let rust = lang == Lang::Rust
        && (path.starts_with(XTASK) || RUST_DIRS.iter().any(|dir| path.starts_with(dir)));
    let window = check_tests::window_test(path).is_some()
        || (path.starts_with(WINDOW_SUPPORT) && lang.is_typescript());
    (rust || window).then_some(lang)
}

/// Whether the file at `path` holds tests of the checks alone: one named `tests.rs`, or one in a
/// directory named `tests`, under [`XTASK`].
fn of_the_checks(path: &str) -> bool {
    path.starts_with(XTASK) && (path.ends_with("/tests.rs") || path.contains("/tests/"))
}

/// The statements of each block of `text`, that of the file at `path`, that holds as many as a copy,
/// in the order in which the blocks start: of each block of the file, but in a file under [`XTASK`]
/// that doesn't hold tests alone ([`of_the_checks`]), of the blocks from its `mod tests {` on.
fn blocks(path: &str, lang: Lang, text: &str) -> Vec<Vec<Statement>> {
    let read = source::lex(lang, text);
    let mut lines: Vec<String> = text.lines().map(str::to_owned).collect();
    for comment in &read.comments {
        if let Some(line) = lines.get_mut(comment.line - 1) {
            *line = without(line, &comment.text);
        }
    }
    let tokens = &read.tokens;
    let closes = closes(tokens);
    let first = if path.starts_with(XTASK) && !of_the_checks(path) {
        tokens
            .windows(3)
            .position(|three| {
                three[0].is_ident("mod") && three[1].is_ident("tests") && three[2].is_punct('{')
            })
            .unwrap_or(tokens.len())
    } else {
        0
    };
    (first..tokens.len())
        .filter(|open| tokens[*open].is_punct('{'))
        .map(|open| statements(tokens, &closes, open, &lines))
        .filter(|statements| statements.len() >= STATEMENTS)
        .collect()
}

/// `line` without the line `comment` of a comment, and without what opens and closes the comment
/// there: a comment that starts and ends on the line, one to the line's end, the start of one, its
/// end, or a line inside one, which holds nothing else.
fn without(line: &str, comment: &str) -> String {
    [
        format!("/*{comment}*/"),
        format!("//{comment}"),
        format!("/*{comment}"),
        format!("{comment}*/"),
        comment.to_owned(),
    ]
    .iter()
    .find_map(|whole| line.rsplit_once(whole.as_str()))
    .map_or_else(
        || line.to_owned(),
        |(before, after)| format!("{before}{after}"),
    )
}

/// For each token that opens a pair, `(`, `[` or `{`, the index of the one that closes it, or of
/// the last token where none does, and for each other token its own index.
fn closes(tokens: &[Token]) -> Vec<usize> {
    let mut closes: Vec<usize> = (0..tokens.len()).collect();
    let mut open = Vec::new();
    for (at, token) in tokens.iter().enumerate() {
        match token.kind {
            Kind::Punct('(' | '[' | '{') => open.push(at),
            Kind::Punct(')' | ']' | '}') => {
                if let Some(opened) = open.pop() {
                    closes[opened] = at;
                }
            }
            _ => {}
        }
    }
    for never in open {
        closes[never] = tokens.len() - 1;
    }
    closes
}

/// The statements of the block whose `{` is the token at `open`, in order. One ends with the `;`
/// that stands in no pair inside the block, or with the `}` of a block of its own, where it starts
/// with a name of [`BLOCKS`], and where neither one of [`CARRY_ON`] nor a `.`, a `;` or a `?`
/// follows. What stands after the last of these is a statement too.
fn statements(tokens: &[Token], closes: &[usize], open: usize, lines: &[String]) -> Vec<Statement> {
    let end = closes[open];
    let mut found = Vec::new();
    let mut start = open + 1;
    let mut at = start;
    let mut ended = |start: usize, last: usize| {
        if start <= last {
            found.push(Statement {
                line: tokens[start].line,
                text: text_of(lines, tokens[start].line, tokens[last].line),
            });
        }
    };
    while at < end {
        let close = closes[at];
        let ends = if tokens[at].is_punct(';') {
            true
        } else {
            tokens[at].is_punct('{') && starts_a_block(&tokens[start]) && !goes_on(tokens, close)
        };
        if ends {
            ended(start, close);
            start = close + 1;
        }
        at = close + 1;
    }
    if start < end {
        ended(start, end - 1);
    }
    found
}

fn starts_a_block(token: &Token) -> bool {
    BLOCKS.iter().any(|name| token.is_ident(name))
}

/// Whether the statement goes on after its `}` at `close`.
fn goes_on(tokens: &[Token], close: usize) -> bool {
    tokens.get(close + 1).is_some_and(|next| {
        CARRY_ON.iter().any(|name| next.is_ident(name))
            || matches!(next.kind, Kind::Punct('.' | ';' | '?'))
    })
}

/// The text of the lines `from` to `to` of `lines`, without white space, and without a comma that
/// a `)`, a `]` or a `}` follows: how the formatters break a statement over its lines depends on
/// how deep it stands.
fn text_of(lines: &[String], from: usize, to: usize) -> String {
    let mut text = String::new();
    for c in lines[from - 1..to].iter().flat_map(|line| line.chars()) {
        if c.is_whitespace() {
            continue;
        }
        if matches!(c, ')' | ']' | '}') && text.ends_with(',') {
            text.pop();
        }
        text.push(c);
    }
    text
}

#[cfg(test)]
mod tests;
