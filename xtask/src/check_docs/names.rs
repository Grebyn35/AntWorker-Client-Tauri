//! The files of code that the documents and the comments name in code font (DOC-12).

use std::path::Path;

use crate::failure::Failure;
use crate::markdown;
use crate::source;
use crate::walk;

use super::closed;

/// What the name of a file of code that the check reads ends with.
const CODE: [&str; 2] = [".rs", ".ts"];

/// Fails on each span of code font ([`markdown::code_spans`]) that names a file of code
/// ([`names_code`]) that no file of `files` is, by its path or by its name ([`resolves`]): in the
/// lines of `documents` outside fenced code blocks, and in each line of a comment
/// ([`source::lex`]) of a file of code ([`closed::is_code`]).
pub fn check(root: &Path, files: &[String], documents: &[&str]) -> Vec<Failure> {
    let mut failures = Vec::new();
    for path in files {
        let document = documents.contains(&path.as_str());
        let code = closed::is_code(path);
        if !document && code.is_none() {
            continue;
        }
        let text = match walk::read(root, path) {
            Ok(text) => text,
            Err(failure) => {
                failures.push(failure);
                continue;
            }
        };
        let lines: Vec<(usize, String)> = match code {
            Some(lang) => source::lex(lang, &text)
                .comments
                .into_iter()
                .map(|comment| (comment.line, comment.text))
                .collect(),
            None => markdown::lines(&text)
                .iter()
                .filter(|line| !line.fenced)
                .map(|line| (line.number, line.text.to_owned()))
                .collect(),
        };
        for (line, text) in lines {
            for span in markdown::code_spans(&text) {
                if names_code(span.content) && !resolves(files, span.content) {
                    failures.push(Failure::at(
                        path,
                        line,
                        format!(
                            "`{}` names no file of the repository (DOC-12)",
                            span.content
                        ),
                    ));
                }
            }
        }
    }
    failures
}

/// Whether `content` names a file of code: it ends with one of [`CODE`], starts with a letter, a
/// digit or `_`, and holds only those, `-`, `.` and `/`, all of ASCII.
fn names_code(content: &str) -> bool {
    let allowed = |c: char| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.' | '/');
    CODE.iter().any(|ends| content.ends_with(ends))
        && content.starts_with(|c: char| c.is_ascii_alphanumeric() || c == '_')
        && content.chars().all(allowed)
}

/// Whether a file of `files` is at `name`, from the root, or at a path that ends with `/` and
/// `name`.
fn resolves(files: &[String], name: &str) -> bool {
    let tail = format!("/{name}");
    files
        .iter()
        .any(|file| file == name || file.ends_with(&tail))
}

#[cfg(test)]
mod tests;
