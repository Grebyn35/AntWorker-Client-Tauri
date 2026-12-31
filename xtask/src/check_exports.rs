//! `check-exports`: a name that a file of the window exports is one that another file takes
//! (CODE-13).

use std::collections::{HashMap, HashSet};
use std::path::Path;

use crate::failure::Failure;
use crate::source::{self, Kind, Lang, Token};
use crate::{types, walk};

/// The directory of the window's code, whose directories are the areas'.
const WINDOW: &str = "src/";

/// The directories whose files the check reads.
const DIRS: [&str; 2] = [WINDOW, "tests/"];

/// The end of the path of an area's index file.
const INDEX: &str = "/index.ts";

/// The files whose names the check lets no other file take: the index file of `components`, which
/// offers a product the kit's components whether or not a screen of the template's draws one
/// (ADR-0003), and the icons that the window's build puts in the place of HeroUI's, which
/// HeroUI's modules take (ADR-0028).
const LET_PASS: [&str; 2] = ["src/components/index.ts", "src/components/heroui-icons.tsx"];

/// The names that may stand between `export` and the name of the kind of what it exports.
const BEFORE_A_KIND: [&str; 3] = ["abstract", "async", "declare"];

/// The kinds of what an `export` declares, each by its name.
const KINDS: [&str; 7] = [
    "class",
    "const",
    "enum",
    "function",
    "interface",
    "let",
    "type",
];

/// What the check reads of a file: the names that it exports, each with its line, the names that it
/// takes of another file, each with the specifier that names the file, and the specifier of each file
/// that it takes whole.
#[derive(Default)]
struct Module {
    exports: Vec<(String, usize)>,
    takes: Vec<(String, String)>,
    takes_all: Vec<String>,
}

impl Module {
    /// What `tokens` take by each `import * as` and each `import(` of theirs ([`taken_whole`]), and nothing else.
    fn of_files_named(tokens: &[Token]) -> Self {
        let mut module = Self::default();
        for (at, specifier) in taken_whole(tokens) {
            // What is called on the import, as its `then`, may read any name of the file.
            let ends = !tokens.get(at + 4).is_some_and(|after| after.is_punct('.'));
            match taken_later(&tokens[..at]).filter(|_| ends) {
                Some(names) => module.takes.extend(
                    names
                        .into_iter()
                        .map(|name| (name.to_owned(), specifier.clone())),
                ),
                None => module.takes_all.push(specifier),
            }
        }
        module
    }
}

/// Fails where [`walk::files`] fails, with that failure alone, and otherwise on each `*.ts` and
/// `*.tsx` file under one of [`DIRS`], but under [`types::TYPESCRIPT_DIR`], that can't be read as
/// text, on each `export` whose form the check doesn't read ([`module`]), and, but in a file of
/// [`LET_PASS`]:
/// - on each name that such a file exports and that no other of them takes;
/// - on each name that an area's index file, `src/<area>/index.ts`, exports and that no file
///   outside `src/<area>/` takes.
///
/// A file takes a name of another by an `import { ... } from`, an `export { ... } from`, or a
/// `{ ... } = await import(`, whose specifier starts with `./` or `../` and leads to the file
/// ([`led_to`]), and each name of it by an `import * as` or another `import(` of such a specifier.
pub fn check(root: &Path) -> Vec<Failure> {
    let files = match walk::files(root) {
        Ok(files) => files,
        Err(failure) => return vec![failure],
    };
    let mut failures = Vec::new();
    let mut modules: Vec<(String, Module)> = Vec::new();
    for path in files {
        let Some(lang) = Lang::of(&path).filter(|lang| lang.is_typescript()) else {
            continue;
        };
        if !DIRS.iter().any(|dir| path.starts_with(dir)) || path.starts_with(types::TYPESCRIPT_DIR)
        {
            continue;
        }
        match walk::read(root, &path) {
            Ok(text) => {
                let read = module(&path, &source::lex(lang, &text).tokens, &mut failures);
                modules.push((path, read));
            }
            Err(failure) => failures.push(failure),
        }
    }
    let paths: HashSet<&str> = modules.iter().map(|(path, _)| path.as_str()).collect();
    let mut taken: HashMap<(String, &str), Vec<&str>> = HashMap::new();
    let mut whole: HashMap<String, Vec<&str>> = HashMap::new();
    for (path, module) in &modules {
        for (name, specifier) in &module.takes {
            if let Some(from) = led_to(path, specifier, &paths) {
                taken.entry((from, name)).or_default().push(path);
            }
        }
        for specifier in &module.takes_all {
            if let Some(from) = led_to(path, specifier, &paths) {
                whole.entry(from).or_default().push(path);
            }
        }
    }
    for (path, module) in &modules {
        if LET_PASS.contains(&path.as_str()) {
            continue;
        }
        let area = path
            .starts_with(WINDOW)
            .then(|| path.strip_suffix(INDEX))
            .flatten()
            .map(|area| format!("{area}/"));
        for (name, line) in &module.exports {
            let takers = taken.get(&(path.clone(), name.as_str()));
            let mut takers = takers.into_iter().chain(whole.get(path)).flatten();
            let (used, message) = match &area {
                Some(area) => (
                    takers.any(|taker| !taker.starts_with(area)),
                    format!("offers `{name}`, which no file outside {area} takes (CODE-13)"),
                ),
                None => (
                    takers.next().is_some(),
                    format!("exports `{name}`, which no other file takes (CODE-13)"),
                ),
            };
            if !used {
                failures.push(Failure::at(path, *line, message));
            }
        }
    }
    failures
}

/// The path among `paths` of the file that `specifier` leads to from the file at `path`: the one
/// that it names, with `.ts`, `.tsx` or [`INDEX`] after it, or as it stands. `None` for a
/// specifier of a package, and where no such file is there.
fn led_to(path: &str, specifier: &str, paths: &HashSet<&str>) -> Option<String> {
    if !(specifier.starts_with("./") || specifier.starts_with("../")) {
        return None;
    }
    let target = walk::resolve(walk::parent(path), specifier)?;
    ["", ".ts", ".tsx", INDEX]
        .iter()
        .map(|end| format!("{target}{end}"))
        .find(|found| paths.contains(found.as_str()))
}

/// What the check reads of the file at `path`, whose tokens are `tokens`:
/// - a name that it exports: the one after a kind of [`KINDS`] that follows `export`, where only
///   names of [`BEFORE_A_KIND`] stand between, and each of an `export { ... }`, with `from` after
///   it or not, by the name after its `as` where it has one;
/// - a name that it takes: each of an `import { ... } from` or an `export { ... } from`, by the
///   name before its `as`, also after `type`, and each of a `{ ... } = await import(` on which nothing is called,
///   by the name before its `:` ([`taken_later`]), and each that the file exports of an `import * as` and of another `import(`.
///
/// It reads the `export` and the `import` that start a line outside each pair of brackets: a member
/// may be named so. Adds a failure for each `export` of another form, such as `export *` or `export default`, and for
/// one that declares another name after its first ([`declares_another`]).
fn module(path: &str, tokens: &[Token], failures: &mut Vec<Failure>) -> Module {
    let mut module = Module::of_files_named(tokens);
    let mut depth = 0_usize;
    for (at, token) in tokens.iter().enumerate() {
        match token.kind {
            Kind::Punct('(' | '[' | '{') => depth += 1,
            Kind::Punct(')' | ']' | '}') => depth = depth.saturating_sub(1),
            _ => {}
        }
        let exports = token.is_ident("export");
        let starts_its_line = at == 0 || tokens[at - 1].line < token.line;
        if !(exports || token.is_ident("import")) || depth > 0 || !starts_its_line {
            continue;
        }
        let mut next = at + 1;
        if exports && declares_another(&tokens[next..]) {
            failures.push(Failure::at(
                path,
                token.line,
                "an `export` that declares again after a comma, which the check doesn't read: each has a declaration of its own (CODE-13)",
            ));
        }
        if let Some(name) = exports.then(|| declared(&tokens[next..])).flatten() {
            module.exports.push((name, token.line));
            continue;
        }
        while matches!(
            tokens.get(next).map(|token| &token.kind),
            Some(Kind::Ident(_))
        ) || tokens.get(next).is_some_and(|token| token.is_punct(','))
        {
            next += 1;
        }
        if !tokens.get(next).is_some_and(|token| token.is_punct('{')) {
            if exports {
                failures.push(Failure::at(
                    path,
                    token.line,
                    "an `export` that the check doesn't read: it reads a declaration, and a list of names between braces (CODE-13)",
                ));
            }
            continue;
        }
        let end = (next..tokens.len())
            .find(|end| tokens[*end].is_punct('}'))
            .unwrap_or(tokens.len());
        let specifier = match (
            tokens.get(end + 1),
            tokens.get(end + 2).map(|from| &from.kind),
        ) {
            (Some(from), Some(Kind::Str(specifier))) if from.is_ident("from") => Some(specifier),
            _ => None,
        };
        for one in tokens[next + 1..end].split(|token| token.is_punct(',')) {
            let names: Vec<(&str, usize)> = one
                .iter()
                .filter_map(|token| match &token.kind {
                    Kind::Ident(name) if name != "type" && name != "as" => {
                        Some((name.as_str(), token.line))
                    }
                    _ => None,
                })
                .collect();
            let (Some((taken, _)), Some((given, line))) = (names.first(), names.last()) else {
                continue;
            };
            if exports {
                module.exports.push(((*given).to_owned(), *line));
            }
            if let Some(specifier) = specifier {
                module.takes.push(((*taken).to_owned(), specifier.clone()));
            }
        }
    }
    module
}

/// The names that `tokens`, those before an `import(`, take of what it gives, where they end with
/// `{ ... } = await`: the one that starts each part between the commas of those braces, and not one of
/// braces or brackets inside them. `None` where they end otherwise, and where a part starts with
/// something else than a name, such as `...`, by which it may take each name.
fn taken_later(tokens: &[Token]) -> Option<Vec<&str>> {
    let [held @ .., close, equals, awaits] = tokens else {
        return None;
    };
    if !(close.is_punct('}') && equals.is_punct('=') && awaits.is_ident("await")) {
        return None;
    }
    let mut starts = vec![None];
    let mut depth = 0_usize;
    for token in held.iter().rev() {
        match token.kind {
            Kind::Punct('}' | ']' | ')') => depth += 1,
            Kind::Punct('{') if depth == 0 => {
                let named = starts.into_iter().flatten();
                return named
                    .map(|start: &Token| match &start.kind {
                        Kind::Ident(name) => Some(name.as_str()),
                        _ => None,
                    })
                    .collect();
            }
            Kind::Punct('{' | '[' | '(') => depth -= 1,
            Kind::Punct(',') if depth == 0 => {
                starts.push(None);
                continue;
            }
            _ => {}
        }
        if let Some(start) = starts.last_mut() {
            *start = Some(token);
        }
    }
    None
}

/// The specifier of each `import * as <name> from`, also after `type`, and of each `import(` of a text
/// in `tokens`, with where its `import` stands.
fn taken_whole(tokens: &[Token]) -> Vec<(usize, String)> {
    tokens
        .iter()
        .enumerate()
        .filter(|(_, token)| token.is_ident("import"))
        .filter_map(|(at, _)| {
            let after = at + 1 + usize::from(tokens.get(at + 1)?.is_ident("type"));
            let from = match tokens.get(after)?.kind {
                Kind::Punct('*') => after + 4,
                Kind::Punct('(') => after + 1,
                _ => return None,
            };
            match &tokens.get(from)?.kind {
                Kind::Str(specifier) => Some((at, specifier.clone())),
                _ => None,
            }
        })
        .collect()
}

/// The name that the declaration at the start of `tokens` declares, where a kind of [`KINDS`]
/// starts it, after names of [`BEFORE_A_KIND`] alone, and after the `const` of a `const enum`.
fn declared(tokens: &[Token]) -> Option<String> {
    let kind = tokens
        .iter()
        .position(|token| !BEFORE_A_KIND.iter().any(|name| token.is_ident(name)))?;
    let kind = kind
        + usize::from(
            tokens[kind].is_ident("const")
                && tokens
                    .get(kind + 1)
                    .is_some_and(|next| next.is_ident("enum")),
        );
    let (kind, name) = (tokens.get(kind)?, tokens.get(kind + 1)?);
    match &name.kind {
        Kind::Ident(name) if KINDS.iter().any(|known| kind.is_ident(known)) => Some(name.clone()),
        _ => None,
    }
}

/// Whether the declaration at the start of `tokens`, a `const` or a `let`, declares a name after its
/// first: whether a `,` outside each pair of brackets and before the declaration's `;` has a name
/// after it, and then a `:` or the `;`, as a `let` with no value has, or ends its line, as the
/// formatter breaks a declaration of more values, and has a name after it and then a `=`. A `<` at the
/// end of a line and the `>` that starts one are a pair of brackets too, around type parameters.
fn declares_another(tokens: &[Token]) -> bool {
    if !(tokens[0].is_ident("const") || tokens[0].is_ident("let")) {
        return false;
    }
    let mut depth = 0_usize;
    let mut line = tokens[0].line;
    for three in tokens.windows(3) {
        let ends_its_line = three[1].line > three[0].line;
        let starts_its_line = three[0].line > line;
        line = three[0].line;
        match three[0].kind {
            Kind::Punct('(' | '[' | '{') => depth += 1,
            Kind::Punct(')' | ']' | '}') => depth = depth.saturating_sub(1),
            Kind::Punct('<') if ends_its_line => depth += 1,
            Kind::Punct('>') if starts_its_line => depth = depth.saturating_sub(1),
            Kind::Punct(';') if depth == 0 => return false,
            Kind::Punct(',') if depth == 0 && matches!(three[1].kind, Kind::Ident(_)) => {
                let after = &three[2];
                if after.is_punct(';')
                    || after.is_punct(':')
                    || ends_its_line && after.is_punct('=')
                {
                    return true;
                }
            }
            _ => {}
        }
    }
    false
}

#[cfg(test)]
mod tests;
