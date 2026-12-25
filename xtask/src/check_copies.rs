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

/// What the tests of the checks share.
const XTASK_SUPPORT: &str = "xtask/src/fixture.rs";

/// The directory of what the window tests share.
const WINDOW_SUPPORT: &str = "tests/window/";

/// The names that a block starts with which holds items or the members of a type, and no steps.
const NO_STEPS: [&str; 9] = [
    "class",
    "enum",
    "extern",
    "impl",
    "interface",
    "mod",
    "struct",
    "trait",
    "type",
];

/// The names that may stand before one of [`NO_STEPS`].
const BEFORE: [&str; 6] = ["abstract", "declare", "default", "export", "pub", "unsafe"];

/// The characters before a `{` of TypeScript that starts the members of a type or of an object.
const OF_A_VALUE: [char; 6] = [':', '=', '<', '|', '&', ','];

/// The characters with which a line goes on with the statement of the line before it, where that ends
/// with a `}`.
const GO_ON: [char; 7] = ['.', '?', ':', '|', '&', '=', '+'];

/// A statement of a block: the lines that it starts and ends on, and its text, as [`text_of`] gives
/// it.
struct Statement {
    line: usize,
    end: usize,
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
/// where it holds steps ([`holds_steps`]), which are its statements ([`statements`]). Two statements are equal where their lines hold the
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
                    failed.push(line..=run[STATEMENTS - 1].end);
                }
            }
        }
    }
    failures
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
/// that doesn't hold tests alone ([`of_the_checks`]) and is not [`XTASK_SUPPORT`], of the blocks from
/// its `mod tests {` on.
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
    let whole = !path.starts_with(XTASK) || of_the_checks(path) || path == XTASK_SUPPORT;
    let first = if !whole {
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
        .filter(|open| tokens[*open].is_punct('{') && holds_steps(lang, tokens, &closes, *open))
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

/// Whether the block whose `{` is the token at `open` holds steps, and no items and no members of a
/// type or of an object. It holds items or members where the statement that the `{` stands in starts
/// with one of [`NO_STEPS`], after its attributes and the names of [`BEFORE`], and in TypeScript also
/// where the `{` follows one of [`OF_A_VALUE`] or an `as`, but for that of a `case`.
fn holds_steps(lang: Lang, tokens: &[Token], closes: &[usize], open: usize) -> bool {
    let start = (1..=open)
        .rev()
        .find(|at| {
            tokens[at - 1].is_punct(';')
                || tokens[at - 1].is_punct('{')
                || ends_a_statement(tokens, at - 1)
        })
        .unwrap_or(0);
    let first = past_what_stands_before(tokens, closes, start);
    let starts_with = |names: &[&str]| names.iter().any(|name| tokens[first].is_ident(name));
    if starts_with(&NO_STEPS) {
        return false;
    }
    let of_a_value = open.checked_sub(1).is_some_and(|before| {
        let before = &tokens[before];
        before.is_ident("as") || OF_A_VALUE.iter().any(|c| before.is_punct(*c))
    });
    !lang.is_typescript() || !of_a_value || starts_with(&["case", "default"])
}

/// The place, from `start` on, of the first token that is no attribute and none of [`BEFORE`], with
/// what stands between parentheses after it.
fn past_what_stands_before(tokens: &[Token], closes: &[usize], start: usize) -> usize {
    let mut at = start;
    while let Some(token) = tokens.get(at) {
        let next = tokens.get(at + 1);
        at = match &token.kind {
            Kind::Punct('#') => closes.get(at + 1).map_or(at, |close| *close) + 1,
            Kind::Ident(name) if BEFORE.contains(&name.as_str()) => {
                if next.is_some_and(|next| next.is_punct('(')) {
                    closes[at + 1] + 1
                } else {
                    at + 1
                }
            }
            _ => break,
        };
    }
    at.min(tokens.len() - 1)
}

/// Whether the token at `at` is a `}` that ends a statement: what follows it stands on a later line,
/// as the formatters break it, and starts with none of [`GO_ON`].
fn ends_a_statement(tokens: &[Token], at: usize) -> bool {
    tokens[at].is_punct('}')
        && tokens.get(at + 1).is_none_or(|next| {
            next.line > tokens[at].line && !GO_ON.iter().any(|c| next.is_punct(*c))
        })
}

/// The statements of the block whose `{` is the token at `open`, in order. One ends with the `;`
/// that stands in no pair inside the block, or with a `}` there that [`ends_a_statement`]. What
/// stands after the last of these is a statement too. A `use` is none.
fn statements(tokens: &[Token], closes: &[usize], open: usize, lines: &[String]) -> Vec<Statement> {
    let end = closes[open];
    let mut found = Vec::new();
    let mut start = open + 1;
    let mut at = start;
    while at < end {
        let close = closes[at];
        if tokens[close].is_punct(';') || ends_a_statement(tokens, close) || close + 1 >= end {
            if !tokens[past_what_stands_before(tokens, closes, start)].is_ident("use") {
                found.push(Statement {
                    line: tokens[start].line,
                    end: tokens[close].line,
                    text: text_of(lines, tokens[start].line, tokens[close].line),
                });
            }
            start = close + 1;
        }
        at = close + 1;
    }
    found
}

/// The text of the lines `from` to `to` of `lines`, joined as the formatters would write them on one
/// line: with a space between two, but after a `(`, a `[` or a `>`, and before a `)`, a `]`, a `<` or
/// a `.`, without the comma at the end of a line that a bracket closes after, and without the
/// parentheses around an element of JSX that takes lines of its own, a `(` that ends its line after a
/// `=`, a `=>` or a `return`, and the `)` that starts one.
fn text_of(lines: &[String], from: usize, to: usize) -> String {
    let mut text = String::new();
    let mut around_an_element = Vec::new();
    for line in lines[from - 1..to]
        .iter()
        .map(|line| line.trim())
        .filter(|line| !line.is_empty())
    {
        if line.starts_with([')', ']', '}']) && text.ends_with(',') {
            text.pop();
        }
        let line = match line.strip_prefix(')') {
            Some(rest) if around_an_element.pop() == Some(true) => rest,
            _ => line,
        };
        let within = line.strip_suffix('(').filter(|before| {
            ["= ", "=> ", "return "]
                .iter()
                .any(|opens| before.ends_with(opens))
        });
        if line.ends_with('(') {
            around_an_element.push(within.is_some());
        }
        if !(text.is_empty()
            || text.ends_with(['(', '[', '>', ' '])
            || line.starts_with([')', ']', '<', '.', ';']))
        {
            text.push(' ');
        }
        text.push_str(within.unwrap_or(line));
    }
    text
}

#[cfg(test)]
mod tests;
