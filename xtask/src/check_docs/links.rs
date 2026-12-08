//! The links of the documents, and the boards that they name (DOC-12).

use std::path::Path;

use crate::failure::Failure;
use crate::markdown;
use crate::walk;

/// What the targets of links that the check doesn't follow start with.
const ELSEWHERE: [&str; 3] = ["http://", "https://", "mailto:"];

/// The directory of the boards.
pub const BOARDS: &str = "design/export";

/// What the name of a board's file ends with.
const BOARD: &str = ".dc.html";

/// Fails on each of the documents `documents` that can't be read as text ([`walk::read`]), and
/// on each link ([`markdown::links`]), outside fenced code blocks, of the others, whose target
/// starts with none of [`ELSEWHERE`], and:
/// - is empty;
/// - names a path, the target up to a `#`, that resolves from the document's directory to no
///   file and no directory of the repository, or climbs above its root;
/// - names an anchor, the target after a `#`, that the headings ([`markdown::heading`]) of the
///   file that the path names, or of the document where the path is empty, don't give
///   ([`markdown::anchor`]) exactly once. A file whose name doesn't end with `.md`, or that can't
///   be read as text, has no headings.
pub fn check(root: &Path, documents: &[&str]) -> Vec<Failure> {
    let mut failures = Vec::new();
    for path in documents {
        let text = match walk::read(root, path) {
            Ok(text) => text,
            Err(failure) => {
                failures.push(failure);
                continue;
            }
        };
        for line in markdown::lines(&text).iter().filter(|line| !line.fenced) {
            for link in markdown::links(line.text) {
                if let Some(message) = broken(root, path, &text, link.target) {
                    failures.push(Failure::at(
                        path,
                        line.number,
                        format!("the link to `{}` {message} (DOC-12)", link.target),
                    ));
                }
            }
        }
    }
    failures
}

/// Why the link to `target` in the document at `path`, whose text is `text`, doesn't resolve.
fn broken(root: &Path, path: &str, text: &str, target: &str) -> Option<String> {
    if ELSEWHERE.iter().any(|start| target.starts_with(start)) {
        return None;
    }
    if target.is_empty() {
        return Some("has no target".to_owned());
    }
    let (file, anchor) = target.split_once('#').unwrap_or((target, ""));
    let resolved = if file.is_empty() {
        (*path).to_owned()
    } else {
        match walk::resolve(walk::parent(path), file) {
            Some(resolved) => resolved,
            None => return Some("climbs above the repository's root".to_owned()),
        }
    };
    let on_disk = root.join(&resolved);
    if !on_disk.exists() {
        return Some(format!("names {resolved}, which doesn't exist"));
    }
    if anchor.is_empty() {
        return None;
    }
    let headings = if file.is_empty() {
        anchors(text)
    } else if resolved.ends_with(".md") && on_disk.is_file() {
        walk::read(root, &resolved)
            .map(|text| anchors(&text))
            .unwrap_or_default()
    } else {
        Vec::new()
    };
    match headings.iter().filter(|found| *found == anchor).count() {
        1 => None,
        0 => Some(format!(
            "names the anchor #{anchor}, which no heading of {resolved} gives"
        )),
        count => Some(format!(
            "names the anchor #{anchor}, which {count} headings of {resolved} give"
        )),
    }
}

/// The anchor of each heading of `text`.
fn anchors(text: &str) -> Vec<String> {
    markdown::lines(text)
        .iter()
        .filter_map(|line| markdown::heading(line))
        .map(|(_, text)| markdown::anchor(text))
        .collect()
}

/// Whether `name` has the form of a board's file: letters and digits of ASCII, `-` and `_`, then
/// [`BOARD`].
fn is_board_name(name: &str) -> bool {
    name.strip_suffix(BOARD).is_some_and(|stem| {
        !stem.is_empty()
            && stem
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    })
}

/// Fails, while [`BOARDS`] is a directory, on each span of code font ([`markdown::code_spans`]),
/// outside fenced code blocks, of the documents `documents`, whose last part, after its last
/// `/`, has the form of a board's file ([`is_board_name`]) and names no file of [`BOARDS`]. It
/// skips each of `documents` that can't be read as text ([`walk::read`]), which [`check`] fails
/// on.
pub fn boards(root: &Path, documents: &[&str]) -> Vec<Failure> {
    if !root.join(BOARDS).is_dir() {
        return Vec::new();
    }
    let mut failures = Vec::new();
    for path in documents {
        let Ok(text) = walk::read(root, path) else {
            continue;
        };
        for line in markdown::lines(&text).iter().filter(|line| !line.fenced) {
            for span in markdown::code_spans(line.text) {
                let name = walk::name(span.content);
                if is_board_name(name) && !root.join(BOARDS).join(name).is_file() {
                    failures.push(Failure::at(
                        path,
                        line.number,
                        format!("`{}` names no board of {BOARDS} (DOC-12)", span.content),
                    ));
                }
            }
        }
    }
    failures
}

#[cfg(test)]
mod tests;
