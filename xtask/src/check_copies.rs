//! `check-copies`: no two blocks of the tests' code hold the same steps in a row (TEST-07).

use std::collections::{HashMap, HashSet};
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

/// The names that may stand before the `fn` or the `use` of an item of Rust.
const BEFORE_AN_ITEM: [&str; 5] = ["async", "const", "extern", "pub", "unsafe"];

/// A statement of a block: the lines that it starts and ends on, and what it says ([`Read::said`]).
struct Statement {
    line: usize,
    end: usize,
    said: String,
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
/// and holds the statements of [`Read::statements`]. Two statements are equal where they say the same
/// ([`Read::said`]), so two that differ in one value, such as a number of milliseconds, are two statements.
/// Two runs in one block are no copy: a test that acts again, or that goes through cases in turn, says
/// each step where it stands.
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
                let texts: Vec<&str> = run.iter().map(|one| one.said.as_str()).collect();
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
    let read = Read::of(lang, text);
    let tokens = &read.tokens;
    let whole = !path.starts_with(XTASK) || of_the_checks(path) || path == XTASK_SUPPORT;
    let first = if whole {
        0
    } else {
        tokens
            .windows(3)
            .position(|three| {
                three[0].is_ident("mod") && three[1].is_ident("tests") && three[2].is_punct('{')
            })
            .unwrap_or(tokens.len())
    };
    (first..tokens.len())
        .filter(|open| tokens[*open].is_punct('{'))
        .map(|open| read.statements(open))
        .filter(|statements| statements.len() >= STATEMENTS)
        .collect()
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

/// A file as the check reads it.
struct Read {
    lang: Lang,
    tokens: Vec<Token>,
    /// The texts of the elements of JSX ([`source::Lexed::texts`]).
    texts: Vec<(usize, String)>,
    /// What [`closes`] gives of the tokens.
    closes: Vec<usize>,
}

impl Read {
    fn of(lang: Lang, text: &str) -> Self {
        let read = source::lex(lang, text);
        Self {
            lang,
            closes: closes(&read.tokens),
            tokens: read.tokens,
            texts: read.texts,
        }
    }

    /// The statements of the block whose `{` is the token at `open`, in order, but those that no
    /// function can hold ([`Read::is_a_step`]). One ends with the `;` that stands in no pair inside
    /// the block, or with a `}` there that ends its line, as the formatters break it, and that the next
    /// line doesn't go on after ([`Read::goes_on`]). What stands after the last of these is a statement
    /// too.
    fn statements(&self, open: usize) -> Vec<Statement> {
        let end = self.closes[open];
        let mut found = Vec::new();
        let mut start = open + 1;
        let mut at = start;
        while at < end {
            let close = self.closes[at];
            let ends = self.tokens[close].is_punct(';')
                || self.tokens[close].is_punct('}') && !self.goes_on(close);
            if ends || close + 1 >= end {
                if self.is_a_step(start, close) {
                    found.push(Statement {
                        line: self.tokens[start].line,
                        end: self.tokens[close].line,
                        said: self.said(start, close),
                    });
                }
                start = close + 1;
            }
            at = close + 1;
        }
        found
    }

    /// Whether the statement goes on after its `}` at `close`: where what follows stands on the same
    /// line, or starts with a `.`, a `?`, `&&` or `||`, or in TypeScript with a `:`, a `|` or a `&`.
    fn goes_on(&self, close: usize) -> bool {
        let Some(next) = self.tokens.get(close + 1) else {
            return false;
        };
        let twice = self
            .tokens
            .get(close + 2)
            .is_some_and(|after| after.kind == next.kind);
        next.line == self.tokens[close].line
            || match next.kind {
                Kind::Punct('.' | '?') => true,
                Kind::Punct('&' | '|') => twice || self.lang.is_typescript(),
                Kind::Punct(':') => self.lang.is_typescript(),
                _ => false,
            }
    }

    /// Whether the statement from the token at `start` to that at `last` is one that a function can
    /// hold: in Rust no `use`, no `fn` without a body, as a trait holds, and no arm of a `match`, and in
    /// TypeScript no member of a type ([`Read::is_a_member`]).
    fn is_a_step(&self, start: usize, last: usize) -> bool {
        if self.lang.is_typescript() {
            return !self.is_a_member(start, last);
        }
        let mut item = start;
        while item < last {
            item = match &self.tokens[item].kind {
                Kind::Punct('#') => self.closes[item + 1] + 1,
                Kind::Punct('(') => self.closes[item] + 1,
                Kind::Ident(name) if BEFORE_AN_ITEM.contains(&name.as_str()) => item + 1,
                _ => break,
            };
        }
        let item = &self.tokens[item.min(last)];
        let is_an_arm = self
            .outside_pairs(start, last)
            .any(|at| self.tokens[at].is_punct('=') && self.follows(at, last, '>'));
        !(item.is_ident("use")
            || item.is_ident("fn") && self.tokens[last].is_punct(';')
            || is_an_arm)
    }

    /// Whether the statement from the token at `start` to that at `last` is a member of a type of
    /// TypeScript: a name, a text or a `[...]`, after `readonly` or none, then a `?` or none, a `(...)`
    /// or none, and a `:`, but for a `default:`, and for a label, whose `:` a loop follows.
    fn is_a_member(&self, start: usize, last: usize) -> bool {
        let is = |at: usize, c: char| at <= last && self.tokens[at].is_punct(c);
        let named = |at: usize| {
            at <= last
                && (matches!(self.tokens[at].kind, Kind::Ident(_) | Kind::Str(_)) || is(at, '['))
        };
        let mut at =
            start + usize::from(self.tokens[start].is_ident("readonly") && named(start + 1));
        if !named(at) || self.tokens[at].is_ident("default") {
            return false;
        }
        at = self.closes[at] + 1;
        at += usize::from(is(at, '?'));
        if is(at, '<') {
            at = (at..=last)
                .find(|at| is(*at, '>') && is(at + 1, '('))
                .unwrap_or(last)
                + 1;
        }
        if is(at, '(') {
            at = self.closes[at] + 1;
        }
        is(at, ':')
            && !["do", "for", "while"]
                .iter()
                .any(|name| at < last && self.tokens[at + 1].is_ident(name))
    }

    /// Whether `c` stands right after the token at `at`, up to that at `last`.
    fn follows(&self, at: usize, last: usize, c: char) -> bool {
        at < last && self.tokens[at + 1].is_punct(c)
    }

    /// Whether one of `c` stands right after the token at `at`, up to that at `last`.
    fn follows_one_of(&self, at: usize, last: usize, c: &[char]) -> bool {
        c.iter().any(|c| self.follows(at, last, *c))
    }

    /// The places of the tokens from `start` to `last` that stand in no pair of brackets between them.
    fn outside_pairs(&self, start: usize, last: usize) -> impl Iterator<Item = usize> {
        std::iter::successors(Some(start), |at| Some(self.closes[*at] + 1))
            .take_while(move |at| *at <= last)
    }

    /// What the statement from the token at `start` to that at `last` says: its tokens, and the texts
    /// of its elements of JSX, but what the formatters write or leave out by how deep the statement
    /// stands ([`Read::is_by_depth`]).
    fn said(&self, start: usize, last: usize) -> String {
        let mut said = String::new();
        let mut left_out = HashSet::new();
        for at in start..=last {
            for (_, text) in self
                .texts
                .iter()
                .filter(|(before, _)| *before == at && at > start)
            {
                said.push('\n');
                said.push_str(text);
            }
            if self.is_by_depth(at, start, last) {
                let close = self.closes[at];
                left_out.insert(close);
                if close > at && self.tokens[close - 1].is_punct(';') {
                    left_out.insert(close - 1);
                }
                continue;
            }
            if left_out.contains(&at) {
                // An arm between braces has no `,` after it, but where the last arm has none either.
                if self.tokens[at].is_punct('}')
                    && at < last
                    && !self.follows_one_of(at, last, &[',', '}', ')', ';'])
                {
                    said.push_str("\n,");
                }
                continue;
            }
            said.push('\n');
            match &self.tokens[at].kind {
                Kind::Ident(written) | Kind::Template(written) | Kind::Other(written) => {
                    said.push_str(written);
                }
                Kind::Str(content) => said.extend(["\"", content]),
                Kind::Punct(c) => said.push(*c),
            }
        }
        said
    }

    /// Whether one expression alone stands from the token at `from` to the `}` at `close`: no statement
    /// ends there but one that a `return`, a `break` or a `continue` starts.
    fn is_one_expression(&self, from: usize, close: usize) -> bool {
        let leaves = ["return", "break", "continue"]
            .iter()
            .any(|name| self.tokens[from].is_ident(name));
        self.outside_pairs(from, close.saturating_sub(1)).all(|at| {
            let end = self.closes[at];
            match self.tokens[end].kind {
                Kind::Punct(';') => leaves && end + 1 == close,
                Kind::Punct('}') => end + 1 == close || self.goes_on(end),
                _ => true,
            }
        })
    }

    /// Whether a formatter writes or leaves out the token at `at`, of the statement from the token at
    /// `start` to that at `last`, by how deep the statement stands:
    /// - a `,` before a `)`, a `]`, a `}` or a `>`, and in TypeScript a `;` before a `}`;
    /// - in TypeScript the parentheses around the whole of a value: those whose `(` follows a `=`, a
    ///   `=>`, a `return`, a `?`, a `:`, `&&` or `||`, and whose `)` a `;`, a `,`, a `:` or the end of a
    ///   pair follows; and the `|` or the `&` before the first type of several;
    /// - in Rust the braces around the one expression of a closure or of an arm of a `match`, whose `{`
    ///   follows a `|` or a `=>`, with the `;` of one that leaves its function or its loop.
    fn is_by_depth(&self, at: usize, start: usize, last: usize) -> bool {
        let before = (at > start).then(|| &self.tokens[at - 1]);
        let is_before = |c: &[char]| {
            before.is_some_and(
                |before| matches!(before.kind, Kind::Punct(found) if c.contains(&found)),
            )
        };
        let close = self.closes[at];
        let after = |c: &[char]| {
            close == last
                || matches!(self.tokens[close + 1].kind, Kind::Punct(found) if c.contains(&found))
        };
        match self.tokens[at].kind {
            Kind::Punct(',') => at < last && after(&[')', ']', '}', '>']),
            Kind::Punct('(') if self.lang.is_typescript() => {
                let is_value = is_before(&['=', '?', ':', '&', '|'])
                    || is_before(&['>']) && at > start + 1 && self.tokens[at - 2].is_punct('=')
                    || before.is_some_and(|before| before.is_ident("return"));
                is_value && after(&[';', ',', ':', ')', ']', '}'])
            }
            Kind::Punct('|' | '&') if self.lang.is_typescript() => {
                (is_before(&['=', ':', '(', '<', ','])
                    || before.is_some_and(|before| before.is_ident("as")))
                    && !self.follows(at, last, '|')
            }
            Kind::Punct('{') if self.lang == Lang::Rust => {
                let is_an_arm =
                    is_before(&['>']) && at > start + 1 && self.tokens[at - 2].is_punct('=');
                (is_before(&['|']) || is_an_arm) && self.is_one_expression(at + 1, close)
            }
            Kind::Punct(';') => self.lang.is_typescript() && self.follows(at, last, '}'),
            _ => false,
        }
    }
}

#[cfg(test)]
mod tests;
