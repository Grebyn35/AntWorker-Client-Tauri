//! What a test says and reads of the stand-ins for the system's file picker and its save panel, for
//! the directories of the app's own files and of the person's downloads, and for the system's program
//! that shows a file in its folder.

use std::collections::VecDeque;
use std::fs::File;
use std::io::Read;
use std::path::{Path, PathBuf};

use client::{Choice, FailureKind, Kinds};

use super::{TestDevice, TestFailure};
use crate::support::wait_for;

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
    /// What each copy of a download to its place does.
    copies: Copies,
    /// Whether a copy is held.
    copy_held: bool,
}

/// What a copy of a download to its place does.
#[derive(Clone, Copy, Default, PartialEq)]
enum Copies {
    /// It copies the bytes.
    #[default]
    Whole,
    /// It copies the first of them, and waits until the test lets it go on.
    Held,
    /// It copies the first of them, and fails.
    Failing,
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

    /// Copies the bytes of `from` into `to`, as the test says of a copy ([`Self::hold_saves`],
    /// [`Self::fail_saves`]).
    pub(super) fn bytes_copied(&self, from: &mut File, to: &mut File) -> Result<(), FailureKind> {
        let kind = |error: std::io::Error| FailureKind::of(&error.kind());
        std::io::copy(&mut from.take(1), to).map_err(kind)?;
        let copies = self.state().files.copies;
        if copies == Copies::Failing {
            return Err(FailureKind::of(&TestFailure));
        }
        if copies == Copies::Held {
            self.state().files.copy_held = true;
            wait_for("the test lets the copy go on", || {
                (self.state().files.copies != Copies::Held).then_some(())
            });
            self.state().files.copy_held = false;
        }
        std::io::copy(from, to).map(drop).map_err(kind)
    }

    /// Holds each copy of a download to its place from here on, once its first byte is there, until
    /// [`Self::let_saves_go`].
    pub fn hold_saves(&self) {
        self.state().files.copies = Copies::Held;
    }

    /// Waits until a copy is held.
    pub fn wait_until_a_save_is_held(&self) {
        wait_for("a copy is held", || {
            self.state().files.copy_held.then_some(())
        });
    }

    /// Lets the copies that are held go on, and holds none from here on.
    pub fn let_saves_go(&self) {
        self.state().files.copies = Copies::Whole;
    }

    /// Has each copy of a download to its place fail from here on, once its first byte is there, as on a
    /// device that is full.
    pub fn fail_saves(&self) {
        self.state().files.copies = Copies::Failing;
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
