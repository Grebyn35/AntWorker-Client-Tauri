//! The reading of `/etc/machine-info` on Linux, where the computer's pretty name is set, as
//! systemd reads the file: its `parse_env_file`, of the file of systemd 257's source that reads
//! files of environment variables, whose states this reader follows, one by one.

/// What the reader is in, as it reads a character: the states of `parse_env_file_internal`.
#[derive(Clone, Copy)]
enum State {
    /// Before a key, where whitespace is passed over.
    PreKey,
    /// In a key, up to its `=`.
    Key,
    /// After the `=`, or after a quoted part of a value, where whitespace is passed over.
    PreValue,
    /// In a value that is not quoted.
    Value,
    /// After a backslash in a value that is not quoted.
    ValueEscape,
    /// Between single quotes.
    SingleQuoteValue,
    /// Between double quotes.
    DoubleQuoteValue,
    /// After a backslash between double quotes.
    DoubleQuoteValueEscape,
    /// In a comment, up to its line's end.
    Comment,
    /// After a backslash in a comment.
    CommentEscape,
}

/// The characters that systemd's reader counts as whitespace, and those that end a line.
const WHITESPACE: [char; 4] = [' ', '\t', '\n', '\r'];
const NEWLINE: [char; 2] = ['\n', '\r'];

/// The characters that a backslash between double quotes stands before for the character
/// itself. Before a line feed, the backslash and the line feed both go, and before any other
/// character, the backslash stays in the value.
const SHELL_NEED_ESCAPE: [char; 4] = ['"', '\\', '`', '$'];

/// The value that `text`, the file's content, gives `PRETTY_HOSTNAME`, or `None` where it sets
/// none, or an empty one. Where the file sets it on several lines, the last one's value is it.
pub fn pretty_hostname(text: &str) -> Option<String> {
    let mut reader = Reader::default();
    for c in text.chars() {
        reader.read(c);
    }
    reader.end();
    reader.pretty.filter(|name| !name.is_empty())
}

/// The state of the reading: the key and the value of the line that it is in, where each one's
/// trailing whitespace starts, and the pretty name of the last line that set it.
#[derive(Default)]
struct Reader {
    state: Option<State>,
    key: String,
    value: String,
    key_whitespace: Option<usize>,
    value_whitespace: Option<usize>,
    pretty: Option<String>,
}

impl Reader {
    fn read(&mut self, c: char) {
        let newline = NEWLINE.contains(&c);
        let whitespace = WHITESPACE.contains(&c);
        self.state = Some(match self.state.unwrap_or(State::PreKey) {
            State::PreKey if c == '#' || c == ';' => State::Comment,
            State::PreKey if whitespace => State::PreKey,
            State::PreKey => {
                self.key_whitespace = None;
                self.key.push(c);
                State::Key
            }
            State::Key if newline => {
                self.key.clear();
                State::PreKey
            }
            State::Key if c == '=' => {
                self.value_whitespace = None;
                State::PreValue
            }
            State::Key => {
                if !whitespace {
                    self.key_whitespace = None;
                } else if self.key_whitespace.is_none() {
                    self.key_whitespace = Some(self.key.len());
                }
                self.key.push(c);
                State::Key
            }
            State::PreValue | State::Value if newline => {
                self.push(matches!(self.state, Some(State::Value)));
                State::PreKey
            }
            State::PreValue if c == '\'' => State::SingleQuoteValue,
            State::PreValue if c == '"' => State::DoubleQuoteValue,
            State::PreValue | State::Value if c == '\\' => {
                if matches!(self.state, Some(State::Value)) {
                    self.value_whitespace = None;
                }
                State::ValueEscape
            }
            State::PreValue if whitespace => State::PreValue,
            State::PreValue => {
                self.value.push(c);
                State::Value
            }
            State::Value => {
                if !whitespace {
                    self.value_whitespace = None;
                } else if self.value_whitespace.is_none() {
                    self.value_whitespace = Some(self.value.len());
                }
                self.value.push(c);
                State::Value
            }
            State::ValueEscape => {
                if !newline {
                    self.value.push(c);
                }
                State::Value
            }
            State::SingleQuoteValue if c == '\'' => State::PreValue,
            State::DoubleQuoteValue if c == '"' => State::PreValue,
            State::DoubleQuoteValue if c == '\\' => State::DoubleQuoteValueEscape,
            state @ (State::SingleQuoteValue | State::DoubleQuoteValue) => {
                self.value.push(c);
                state
            }
            State::DoubleQuoteValueEscape => {
                if SHELL_NEED_ESCAPE.contains(&c) {
                    self.value.push(c);
                } else if c != '\n' {
                    self.value.push('\\');
                    self.value.push(c);
                }
                State::DoubleQuoteValue
            }
            State::Comment if c == '\\' => State::CommentEscape,
            State::Comment | State::CommentEscape if newline => State::PreKey,
            State::Comment | State::CommentEscape => State::Comment,
        });
    }

    /// The end of the text: a value that it is in is pushed, as at a line's end.
    fn end(&mut self) {
        match self.state {
            Some(
                State::PreValue
                | State::ValueEscape
                | State::SingleQuoteValue
                | State::DoubleQuoteValue
                | State::DoubleQuoteValueEscape,
            ) => self.push(false),
            Some(State::Value) => self.push(true),
            _ => {}
        }
    }

    /// The key and the value of a line, with the key's trailing whitespace taken off, and the
    /// value's where `chomp`: where the key is `PRETTY_HOSTNAME`, the value is the pretty name.
    fn push(&mut self, chomp: bool) {
        if let Some(end) = self.key_whitespace.take() {
            self.key.truncate(end);
        }
        if let Some(end) = self.value_whitespace.take().filter(|_| chomp) {
            self.value.truncate(end);
        }
        if self.key == "PRETTY_HOSTNAME" {
            self.pretty = Some(std::mem::take(&mut self.value));
        }
        self.key.clear();
        self.value.clear();
    }
}
