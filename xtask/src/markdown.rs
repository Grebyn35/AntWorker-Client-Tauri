//! What the checks read of a Markdown document: its lines, which of them are in a fenced code
//! block, its headings and sections, its tables, the code font in a line and the links.

use crate::failure::Failure;

/// One line of a document.
#[derive(Clone, Copy, Debug)]
pub struct Line<'a> {
    /// Counted from 1.
    pub number: usize,
    pub text: &'a str,
    /// Whether the line is a fence of a fenced code block (three or more `` ` `` or `~` at its
    /// start, after any spaces), or between two fences.
    pub fenced: bool,
}

/// The lines of `text`. A fenced code block ends at a line that holds only a fence of the same
/// character, at least as long as the one that opened it, or else at the end of `text`.
pub fn lines(text: &str) -> Vec<Line<'_>> {
    let mut out = Vec::new();
    let mut open: Option<(char, usize)> = None;
    for (index, text) in text.lines().enumerate() {
        let trimmed = text.trim_start();
        let fence = ['`', '~'].into_iter().find_map(|c| {
            let run = trimmed.chars().take_while(|&x| x == c).count();
            (run >= 3).then_some((c, run))
        });
        let fenced = match (open, fence) {
            (Some((c, run)), Some((d, length)))
                if c == d && length >= run && trimmed[length..].trim().is_empty() =>
            {
                open = None;
                true
            }
            (Some(_), _) => true,
            (None, Some(found)) => {
                open = Some(found);
                true
            }
            (None, None) => false,
        };
        out.push(Line {
            number: index + 1,
            text,
            fenced,
        });
    }
    out
}

/// The level and the text of `line` where it is a heading: one to six `#` at its start, then a
/// space or nothing, outside a fenced code block. The text is trimmed, without a closing run of
/// `#`.
pub fn heading<'a>(line: &Line<'a>) -> Option<(usize, &'a str)> {
    if line.fenced {
        return None;
    }
    let level = line.text.chars().take_while(|&c| c == '#').count();
    let rest = &line.text[level..];
    if !(1..=6).contains(&level) || !(rest.is_empty() || rest.starts_with(' ')) {
        return None;
    }
    let text = rest.trim();
    let closed = text.trim_end_matches('#');
    if closed.len() < text.len() && (closed.is_empty() || closed.ends_with(' ')) {
        return Some((level, closed.trim_end()));
    }
    Some((level, text))
}

/// A section of a document: a heading and the lines up to the next heading of its level or a
/// higher one.
#[derive(Clone, Copy, Debug)]
pub struct Section<'d, 'a> {
    pub title: &'a str,
    /// The heading's line.
    pub line: usize,
    pub body: &'d [Line<'a>],
}

/// The sections whose headings have `level`.
pub fn sections<'d, 'a>(lines: &'d [Line<'a>], level: usize) -> Vec<Section<'d, 'a>> {
    let mut out = Vec::new();
    for (index, line) in lines.iter().enumerate() {
        let Some((found, title)) = heading(line) else {
            continue;
        };
        if found != level {
            continue;
        }
        let end = lines[index + 1..]
            .iter()
            .position(|next| heading(next).is_some_and(|(other, _)| other <= level))
            .map_or(lines.len(), |at| index + 1 + at);
        out.push(Section {
            title,
            line: line.number,
            body: &lines[index + 1..end],
        });
    }
    out
}

/// The section of `level` titled `title`, where there is exactly one.
pub fn section<'d, 'a>(
    lines: &'d [Line<'a>],
    level: usize,
    title: &str,
) -> Option<Section<'d, 'a>> {
    let mut found = sections(lines, level)
        .into_iter()
        .filter(|section| section.title == title);
    let first = found.next()?;
    found.next().is_none().then_some(first)
}

/// The anchor that a heading's text gives, as GitHub makes it: the text in lowercase, without
/// each character that is not a letter, a digit, a space, `-` or `_`, and with `-` for each space.
pub fn anchor(text: &str) -> String {
    text.to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric() || matches!(c, ' ' | '-' | '_'))
        .map(|c| if c == ' ' { '-' } else { c })
        .collect()
}

/// A span of code font in a line: the bytes `start..end` that its backticks enclose with them,
/// and its content.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Span<'a> {
    pub start: usize,
    pub end: usize,
    pub content: &'a str,
}

/// The spans of code font in `text`, read from its start: a run of backticks, up to the next run
/// of as many, which closes it whatever stands before it. Outside a span, a `\` and the character
/// after it open none. The content loses one space at each end where it has one at both and holds
/// more than whitespace.
pub fn code_spans(text: &str) -> Vec<Span<'_>> {
    let bytes = text.as_bytes();
    let mut out = Vec::new();
    let mut at = 0;
    while at < bytes.len() {
        match bytes[at] {
            b'\\' => at += 2,
            b'`' => {
                let run = bytes[at..].iter().take_while(|&&b| b == b'`').count();
                let mut look = at + run;
                let mut closed = None;
                while look < bytes.len() {
                    if bytes[look] == b'`' {
                        let other = bytes[look..].iter().take_while(|&&b| b == b'`').count();
                        if other == run {
                            closed = Some(look);
                            break;
                        }
                        look += other;
                    } else {
                        look += 1;
                    }
                }
                match closed {
                    Some(close) => {
                        let mut content = &text[at + run..close];
                        if content.len() >= 2
                            && content.starts_with(' ')
                            && content.ends_with(' ')
                            && !content.trim().is_empty()
                        {
                            content = &content[1..content.len() - 1];
                        }
                        out.push(Span {
                            start: at,
                            end: close + run,
                            content,
                        });
                        at = close + run;
                    }
                    None => at += run,
                }
            }
            _ => at += 1,
        }
    }
    out
}

/// `text` with each byte of its code font, backticks included, replaced by a space, so that the
/// rest keeps its place.
pub fn without_code(text: &str) -> String {
    let mut bytes = text.as_bytes().to_vec();
    for span in code_spans(text) {
        bytes[span.start..span.end].fill(b' ');
    }
    String::from_utf8(bytes).unwrap_or_default()
}

/// A link of a line: its target as the line writes it, the byte where the link starts, and the
/// byte where its target starts.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Link<'a> {
    pub target: &'a str,
    pub start: usize,
    pub target_start: usize,
}

/// The links of `text` outside its code font: each `[text](target)`, an image `![text](target)`
/// among them, and one that stands in another's text or in other brackets too, with the target
/// that follows `(` up to a space or the `)` that closes it, or that `<` and `>` enclose, where a
/// `)` outside code font stands after the target; and a definition `[label]: target` at the
/// line's start.
pub fn links(text: &str) -> Vec<Link<'_>> {
    let masked = without_code(text);
    let bytes = masked.as_bytes();
    let mut out = Vec::new();
    let mut at = 0;
    while at < bytes.len() {
        if bytes[at] == b'\\' {
            at += 2;
            continue;
        }
        if bytes[at] != b'[' {
            at += 1;
            continue;
        }
        let Some(close) = closing(bytes, at, b'[', b']') else {
            at += 1;
            continue;
        };
        let after = close + 1;
        if bytes.get(after) == Some(&b'(') {
            if let Some((start, target)) = destination(bytes, after + 1)
                .and_then(|(start, end)| Some((start, text.get(start..end)?)))
            {
                out.push(Link {
                    target,
                    start: at,
                    target_start: start,
                });
            }
        } else if bytes.get(after) == Some(&b':') && masked[..at].trim().is_empty() {
            let rest = &masked[after + 1..];
            let start = after + 1 + (rest.len() - rest.trim_start().len());
            let end = start
                + masked[start..]
                    .find(char::is_whitespace)
                    .unwrap_or(masked.len() - start);
            if let Some(target) = text.get(start..end).filter(|target| !target.is_empty()) {
                out.push(Link {
                    target,
                    start: at,
                    target_start: start,
                });
            }
        }
        at += 1;
    }
    out
}

/// The index of the byte that closes the bracket that opens at `open`, counting brackets that
/// open and close between them, and skipping each byte that follows `\`.
fn closing(bytes: &[u8], open: usize, opens: u8, closes: u8) -> Option<usize> {
    let mut depth = 0usize;
    let mut at = open;
    while at < bytes.len() {
        match bytes[at] {
            b'\\' => at += 1,
            b if b == opens => depth += 1,
            b if b == closes => {
                depth -= 1;
                if depth == 0 {
                    return Some(at);
                }
            }
            _ => {}
        }
        at += 1;
    }
    None
}

/// The bytes of the target of a link whose `(` is just before `from`.
fn destination(bytes: &[u8], from: usize) -> Option<(usize, usize)> {
    let mut start = from;
    while bytes.get(start) == Some(&b' ') {
        start += 1;
    }
    if bytes.get(start) == Some(&b'<') {
        let end = start + 1 + bytes[start + 1..].iter().position(|&b| b == b'>')?;
        return bytes[end..].contains(&b')').then_some((start + 1, end));
    }
    let mut depth = 0usize;
    let mut end = start;
    while end < bytes.len() {
        match bytes[end] {
            b'\\' => end += 1,
            b'(' => depth += 1,
            b')' if depth == 0 => break,
            b')' => depth -= 1,
            b if b.is_ascii_whitespace() => break,
            _ => {}
        }
        end += 1;
    }
    let end = end.min(bytes.len());
    // The `)` that closes the link follows, after a title where there is one.
    bytes[end..].contains(&b')').then_some((start, end))
}

/// A table of a document: its header's cells, and its rows.
#[derive(Debug)]
pub struct Table {
    /// The header's line.
    pub line: usize,
    pub header: Vec<String>,
    pub rows: Vec<Row>,
}

/// A row of a table, after its delimiter row.
#[derive(Debug)]
pub struct Row {
    pub line: usize,
    pub cells: Vec<String>,
}

/// The tables of `lines`: each run of lines, outside fenced code blocks, whose first character
/// other than whitespace is `|`.
///
/// # Errors
///
/// Fails, at the line of `path`, where a table's second line isn't a delimiter row of as many
/// cells as its header, each of `-` with an optional `:` at either end, and where a row has
/// another number of cells than the header.
pub fn tables(path: &str, lines: &[Line<'_>]) -> Result<Vec<Table>, Failure> {
    let mut out = Vec::new();
    let mut at = 0;
    while at < lines.len() {
        if !is_table_line(&lines[at]) {
            at += 1;
            continue;
        }
        let header = cells(lines[at].text);
        let delimiter = lines.get(at + 1).filter(|next| is_table_line(next));
        let is_delimiter = delimiter.is_some_and(|next| {
            let parts = cells(next.text);
            parts.len() == header.len()
                && parts.iter().all(|part| {
                    let start = part.strip_prefix(':').unwrap_or(part);
                    let dashes = start.strip_suffix(':').unwrap_or(start);
                    !dashes.is_empty() && dashes.chars().all(|c| c == '-')
                })
        });
        if !is_delimiter {
            let number = delimiter.map_or(lines[at].number, |next| next.number);
            return Err(Failure::at(
                path,
                number,
                "a table's second line is no delimiter row of as many cells as its header",
            ));
        }
        let mut table = Table {
            line: lines[at].number,
            header,
            rows: Vec::new(),
        };
        at += 2;
        while at < lines.len() && is_table_line(&lines[at]) {
            let row = cells(lines[at].text);
            if row.len() != table.header.len() {
                return Err(Failure::at(
                    path,
                    lines[at].number,
                    format!(
                        "a table row of {} cells under a header of {}",
                        row.len(),
                        table.header.len()
                    ),
                ));
            }
            table.rows.push(Row {
                line: lines[at].number,
                cells: row,
            });
            at += 1;
        }
        out.push(table);
    }
    Ok(out)
}

fn is_table_line(line: &Line<'_>) -> bool {
    !line.fenced && line.text.trim_start().starts_with('|')
}

/// The cells of a table's line: its text split at each `|` that isn't preceded by `\`, without
/// the empty text before the first `|` and after a last one, each trimmed, with `\|` read as `|`.
pub fn cells(text: &str) -> Vec<String> {
    let mut parts = Vec::new();
    let mut part = String::new();
    let mut chars = text.trim().chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '\\' if chars.peek() == Some(&'|') => {
                chars.next();
                part.push('|');
            }
            '|' => parts.push(std::mem::take(&mut part)),
            _ => part.push(c),
        }
    }
    parts.push(part);
    if parts.first().is_some_and(|first| first.trim().is_empty()) {
        parts.remove(0);
    }
    let trimmed = text.trim_end();
    if trimmed.ends_with('|') && !trimmed.ends_with("\\|") {
        parts.pop();
    }
    parts
        .into_iter()
        .map(|cell| cell.trim().to_owned())
        .collect()
}

/// The items of a cell: the cell is split at each `separator`, and each part, without the
/// whitespace at its ends, is one span of code font, whose content is an item. An empty cell holds
/// none.
///
/// # Errors
///
/// Fails with the first part, without the whitespace at its ends, that is no one span of code font.
pub fn code_items<'a>(cell: &'a str, separator: &str) -> Result<Vec<&'a str>, String> {
    if cell.trim().is_empty() {
        return Ok(Vec::new());
    }
    cell.split(separator)
        .map(|part| {
            let part = part.trim();
            match code_spans(part).as_slice() {
                [span] if span.start == 0 && span.end == part.len() && !span.content.is_empty() => {
                    Ok(span.content)
                }
                _ => Err(part.to_owned()),
            }
        })
        .collect()
}

#[cfg(test)]
mod tests;
