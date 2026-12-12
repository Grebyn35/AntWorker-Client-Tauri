//! The name of a field of the shell's types, as Rust takes it.

use crate::types::Unread;

/// The words that Rust keeps for itself, in its edition 2024, which a field is named by as a raw
/// identifier, `r#` before the word: its strict keywords and the ones that it reserves, but those
/// of [`UNRAW`].
const KEYWORDS: [&str; 48] = [
    "abstract", "as", "async", "await", "become", "box", "break", "const", "continue", "do", "dyn",
    "else", "enum", "extern", "false", "final", "fn", "for", "gen", "if", "impl", "in", "let",
    "loop", "macro", "match", "mod", "move", "mut", "override", "priv", "pub", "ref", "return",
    "static", "struct", "trait", "true", "try", "type", "typeof", "unsafe", "unsized", "use",
    "virtual", "where", "while", "yield",
];

/// The words that Rust keeps for itself and that no raw identifier can be, and so no field.
const UNRAW: [&str; 5] = ["_", "crate", "self", "Self", "super"];

/// The identifier of a field named `name`, of the schema at `at`: `name` itself, or a raw
/// identifier where `name` is one of [`KEYWORDS`].
///
/// # Errors
///
/// Fails where `name` is no identifier of Rust, of a letter or `_` and then letters, digits and
/// `_`, all of ASCII, and where it is one of [`UNRAW`].
pub fn field(name: &str, at: &str) -> Result<String, Unread> {
    let is_ident = name.starts_with(|c: char| c.is_ascii_alphabetic() || c == '_')
        && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_');
    if !is_ident || UNRAW.contains(&name) {
        return Err(Unread::at(
            at,
            format!("has the field `{name}`, which no field of Rust can be named"),
        ));
    }
    Ok(if KEYWORDS.contains(&name) {
        format!("r#{name}")
    } else {
        name.to_owned()
    })
}
