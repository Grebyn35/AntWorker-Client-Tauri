//! What a test says and reads of the stand-in for the system's file picker.

use std::path::PathBuf;

use super::TestDevice;

impl TestDevice {
    /// Has the person choose the file at `path` in the next file picker that the shell opens for
    /// which the test said nothing yet.
    pub fn will_choose(&self, path: PathBuf) {
        self.state().choices.push_back(path);
    }

    /// The kinds of file that each file picker offered, its words and its extensions, in the order
    /// in which the shell opened them.
    pub fn offered(&self) -> Vec<(String, Vec<&'static str>)> {
        self.state().offered.clone()
    }
}
