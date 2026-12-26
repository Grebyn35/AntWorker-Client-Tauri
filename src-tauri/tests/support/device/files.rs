//! What a test says and reads of the stand-ins for the system's file picker and its save panel, for
//! the directories of the app's own files and of the person's downloads, and for the system's program
//! that shows a file in its folder.

use std::collections::VecDeque;
use std::path::{Path, PathBuf};

use client::{Choice, FailureKind, Kinds};

use super::{TestDevice, TestFailure};

/// What the tests say and read of the system's dialogs and of its folders.
#[derive(Default)]
pub(super) struct Files {
    /// What the person chooses in each file picker and each save panel that the shell opens from here
    /// on, in turn, and nothing in each after the last.
    choices: VecDeque<PathBuf>,
    /// The kinds of file that each file picker offered, its words and its extensions, in the order
    /// in which the shell opened them.
    offered: Vec<(String, Vec<&'static str>)>,
    /// What each save panel showed, in the order in which the shell opened them.
    panels: Vec<Panel>,
    /// Each file that the shell had the system show in its folder, in the order in which it did.
    shown: Vec<PathBuf>,
    /// Whether the system shows no file in its folder.
    shows_fail: bool,
}

/// What a save panel showed: the name that was filled in, and the folder that was open.
#[derive(Clone, Debug, PartialEq)]
pub struct Panel {
    pub name: String,
    pub folder: Option<PathBuf>,
}

impl TestDevice {
    /// Has the person choose the file, or the place, at `path` in the next file picker or save panel
    /// that the shell opens for which the test said nothing yet.
    pub fn will_choose(&self, path: PathBuf) {
        self.state().files.choices.push_back(path);
    }

    /// The kinds of file that each file picker offered, its words and its extensions, in the order
    /// in which the shell opened them.
    pub fn offered(&self) -> Vec<(String, Vec<&'static str>)> {
        self.state().files.offered.clone()
    }

    /// What each save panel showed, in the order in which the shell opened them.
    pub fn panels(&self) -> Vec<Panel> {
        self.state().files.panels.clone()
    }

    /// Records a file picker of `kinds`, in which the person chooses what the test said
    /// ([`Self::will_choose`]).
    pub(super) fn picker_opened(&self, kinds: Kinds) -> Choice {
        let files = &mut self.state().files;
        files.offered.push((kinds.words, kinds.extensions));
        let chosen = files.choices.pop_front();
        Box::pin(async move { chosen })
    }

    /// Records a save panel with `name` filled in and `folder` open, in which the person chooses what
    /// the test said ([`Self::will_choose`]).
    pub(super) fn panel_shown(&self, name: &str, folder: Option<&Path>) -> Choice {
        let files = &mut self.state().files;
        files.panels.push(Panel {
            name: name.to_owned(),
            folder: folder.map(Path::to_owned),
        });
        let chosen = files.choices.pop_front();
        Box::pin(async move { chosen })
    }

    /// Records `path` as a file that the system showed in its folder.
    pub(super) fn folder_opened(&self, path: &Path) -> Result<(), FailureKind> {
        let files = &mut self.state().files;
        files.shown.push(path.to_owned());
        if files.shows_fail {
            return Err(FailureKind::of(&TestFailure));
        }
        Ok(())
    }

    /// The directory `name` of the test's own, beside the device store's.
    pub fn of_the_test(&self, name: &str) -> PathBuf {
        self.data_dir.with_file_name(name)
    }

    /// Each file that the shell had the system show in its folder, in the order in which it did.
    pub fn shown_in_folders(&self) -> Vec<PathBuf> {
        self.state().files.shown.clone()
    }

    /// Has the system show no file in its folder from here on.
    pub fn fail_folders(&self) {
        self.state().files.shows_fail = true;
    }
}
