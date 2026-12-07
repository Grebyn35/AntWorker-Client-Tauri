//! A line of the window's logger: what the `log` command takes of the window (SEC-09), and the
//! command, which writes the line to the log as the window's.

use std::collections::BTreeMap;
use std::sync::Arc;

use serde::Deserialize;
use tauri::State;

use super::log::{Level, Log, VALUE_CHARS};

/// A line that the window's logger sends, as the `log` command takes it (SEC-09): it holds
/// [`WINDOW_VALUES`] values at most, and none under a name of [`LINE_NAMES`].
#[derive(Deserialize)]
#[serde(try_from = "SentLine")]
pub struct WindowLine {
    level: Level,
    event: Name<64>,
    values: BTreeMap<Name<32>, Value>,
}

/// A line as the window sends it, before its values are counted and their names are read.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct SentLine {
    level: Level,
    event: Name<64>,
    #[serde(default)]
    values: BTreeMap<Name<32>, Value>,
}

impl TryFrom<SentLine> for WindowLine {
    type Error = &'static str;

    fn try_from(sent: SentLine) -> Result<Self, Self::Error> {
        if sent.values.len() > WINDOW_VALUES {
            return Err("a line holds 8 values at most");
        }
        if sent
            .values
            .keys()
            .any(|name| LINE_NAMES.contains(&name.0.as_str()))
        {
            return Err("a value takes no name that every line has");
        }
        Ok(Self {
            level: sent.level,
            event: sent.event,
            values: sent.values,
        })
    }
}

/// A name of at most `MAX` characters, each a lowercase letter, a digit, `_` or `.`.
#[derive(Deserialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(try_from = "String")]
struct Name<const MAX: usize>(String);

impl<const MAX: usize> TryFrom<String> for Name<MAX> {
    type Error = &'static str;

    fn try_from(text: String) -> Result<Self, Self::Error> {
        let named = |c: char| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_' || c == '.';
        if text.is_empty() || text.len() > MAX || !text.chars().all(named) {
            return Err("a name is 1 to its maximum of the characters a-z, 0-9, _ and .");
        }
        Ok(Self(text))
    }
}

/// A value of at most [`VALUE_CHARS`] characters.
#[derive(Deserialize)]
#[serde(try_from = "String")]
struct Value(String);

impl TryFrom<String> for Value {
    type Error = &'static str;

    fn try_from(text: String) -> Result<Self, Self::Error> {
        if text.chars().count() > VALUE_CHARS {
            return Err("a value is too long");
        }
        Ok(Self(text))
    }
}

/// The names that every line has, which no value of the window's takes.
const LINE_NAMES: [&str; 4] = ["time", "level", "half", "event"];

/// How many values a line of the window's holds at most.
const WINDOW_VALUES: usize = 8;

/// Writes a line of the window's logger to the log. What the window sends that is no
/// [`WindowLine`] never reaches this function: Tauri refuses the command (ARCH-15).
#[tauri::command]
pub fn log(log: State<'_, Arc<Log>>, line: WindowLine) {
    let values: Vec<(&str, &str)> = line
        .values
        .iter()
        .map(|(name, value)| (name.0.as_str(), value.0.as_str()))
        .collect();
    log.write(line.level, "window", &line.event.0, &values);
}
