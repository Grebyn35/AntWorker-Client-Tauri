//! The saving of a download whose file came whole: the copy of its bytes to the place that the person
//! chose, which the window's stop ends, which a restart waits for, and of which nothing stays as the
//! app ends (SHELL-125, SHELL-130, SHELL-139).

use std::collections::BTreeMap;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Condvar, Mutex};

use tempfile::NamedTempFile;

use super::device::Device;
use super::failure::FailureKind;
use super::lock::Held;
use super::log::Log;
use super::sender::Partial;

/// What the shell holds of the downloads whose files came whole. A thread that panicked while it held
/// the lock left each part whole, since each change of it is one step.
#[derive(Clone, Default)]
pub struct Saves(Arc<Shared>);

/// What [`Saves`] shares with each file that is being saved.
#[derive(Default)]
struct Shared {
    hand: Mutex<InHand>,
    /// Told as a file is saved no more, and as what might have ended the app has ended without that.
    changed: Condvar,
    /// Held while a file is made beside a place and held in `hand`, and as the app ends, which so knows of
    /// each file that is made. Async code takes `hand`, and none of it takes this, since the system may be
    /// slow to make a file (CODE-07). It guards no value that a panic could leave in parts.
    making: Mutex<()>,
}

/// What [`Saves`] holds.
#[derive(Default)]
struct InHand {
    /// Where each file was saved, by the number of its transfer.
    saved: BTreeMap<u32, PathBuf>,
    /// How far the copy to its place is of each download, by the number of its transfer, from when its
    /// file came whole or from the window's stop of the transfer.
    copies: BTreeMap<u32, Copying>,
    /// How many of what may end the app are under way, such as an update's install and a restart that a
    /// screen which threw asks for meanwhile, all of which each copy that hasn't begun waits for.
    leaving: usize,
    /// Whether the app ends, from when on no copy begins, and none takes its place.
    has_ended: bool,
}

/// The copy of a download to its place.
#[derive(Default)]
struct Copying {
    /// Whether the file came whole, which the window's stop may come before.
    is_whole: bool,
    /// The file beside the place into which it is copied, once that is made.
    beside: Option<PathBuf>,
    stage: Stage,
}

/// How far a [`Copying`] is.
#[derive(Default)]
enum Stage {
    /// The file beside the place is to be written, or is written, which a stop ends.
    #[default]
    Written,
    /// The window stopped the download, so that nothing takes its place.
    Stopped,
    /// The file beside the place takes the place's name, which no stop ends.
    TakesPlace,
}

impl Saves {
    /// Forgets what a transfer of the number `transfer` left, as another of that number begins.
    pub fn begins(&self, transfer: u32) {
        let mut hand = self.0.hand.lock().held();
        hand.copies.remove(&transfer);
        hand.saved.remove(&transfer);
    }

    /// Where the file of the download `transfer` was saved, where it was.
    pub fn saved(&self, transfer: u32) -> Option<PathBuf> {
        let hand = self.0.hand.lock().held();
        hand.saved.get(&transfer).cloned()
    }

    /// Has nothing of the download `transfer` take its place from here on. Gives whether the stop ends the
    /// transfer: not where its file takes its place, or has.
    pub fn stop(&self, transfer: u32) -> bool {
        let mut hand = self.0.hand.lock().held();
        // A file is saved a moment before its command ends, in which a stop would end that as stopped. No
        // test can hold the shell there.
        let is_saved = hand.saved.contains_key(&transfer);
        let stage = &mut hand.copies.entry(transfer).or_default().stage;
        if is_saved || matches!(stage, Stage::TakesPlace) {
            return false;
        }
        *stage = Stage::Stopped;
        true
    }

    /// Whether the window stopped the download `transfer`.
    pub fn is_stopped(&self, transfer: u32) -> bool {
        let hand = self.0.hand.lock().held();
        let copy = hand.copies.get(&transfer);
        copy.is_some_and(|copy| matches!(copy.stage, Stage::Stopped))
    }

    /// Holds that the file of the download `transfer` came whole, until what this gives is dropped, as
    /// once the file is saved.
    pub fn came_whole(&self, transfer: u32) -> Saving {
        let mut hand = self.0.hand.lock().held();
        hand.copies.entry(transfer).or_default().is_whole = true;
        Saving {
            saves: self.clone(),
            transfer,
        }
    }

    /// Waits until each file that came whole is saved, or failed to be, and has each that comes whole from
    /// here on wait until what this gives is dropped, as where what might have ended the app has ended
    /// without that. It blocks its thread.
    pub fn wait_and_hold(&self) -> Leaving {
        let mut hand = self.0.hand.lock().held();
        while hand.copies.values().any(|copy| copy.is_whole) {
            hand = self.0.changed.wait(hand).held();
        }
        hand.leaving += 1;
        Leaving(self.clone())
    }

    /// Has no copy begin from here on, as the app ends, and removes each file that stands beside its place
    /// while a download is copied into it, which then takes no place. Where the system doesn't remove one,
    /// `log` gets the line `file.unremoved`, at `error`, with the kind of the failure and nothing of the
    /// path (SHELL-139, SEC-11).
    #[expect(
        clippy::disallowed_methods,
        reason = "the caller runs on the thread that ends the app (CODE-07)"
    )]
    pub fn end(&self, log: &Log) {
        let _making = self.0.making.lock().held();
        let made: Vec<PathBuf> = {
            let mut hand = self.0.hand.lock().held();
            hand.has_ended = true;
            let copies = hand.copies.values();
            copies.filter_map(|copy| copy.beside.clone()).collect()
        };
        for file in made {
            // One that took its place's name meanwhile isn't there.
            if let Err(error) = std::fs::remove_file(file)
                && error.kind() != ErrorKind::NotFound
            {
                let kind = FailureKind::of(&error.kind());
                log.error("file.unremoved", &[("kind", kind.name())]);
            }
        }
    }
}

/// What may end the app, while it is under way, which each file that comes whole waits for.
pub struct Leaving(Saves);

impl Drop for Leaving {
    fn drop(&mut self) {
        self.0.0.hand.lock().held().leaving -= 1;
        self.0.0.changed.notify_all();
    }
}

/// A file that came whole, and that isn't saved yet.
pub struct Saving {
    saves: Saves,
    transfer: u32,
}

impl Saving {
    /// Copies `partial`, the file, to its place, `path`, through `device`: into a file beside it, which
    /// then takes its name, so that what stands there is whole or as it was. Gives whether it did, which
    /// it doesn't where the window stopped the download ([`Saves::stop`]), nor once the app ends
    /// ([`Saves::end`]). It blocks its thread.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system doesn't let the file be written there.
    pub fn save(
        self,
        device: &dyn Device,
        partial: Partial,
        path: &Path,
    ) -> Result<bool, FailureKind> {
        let Saves(shared) = &self.saves;
        let mut hand = shared.hand.lock().held();
        while hand.leaving > 0 {
            hand = shared.changed.wait(hand).held();
        }
        drop(hand);
        let Some(beside) = self.made_beside(path)? else {
            return Ok(false);
        };
        let whole = partial.copied_into(beside, device)?;
        if !self.takes_place() {
            // Dropped, the file beside the place goes.
            return Ok(false);
        }
        device.take_place(whole, path)?;
        let mut hand = shared.hand.lock().held();
        hand.saved.insert(self.transfer, path.to_owned());
        Ok(true)
    }

    /// The file beside `path`, the place, into which the download is copied, which this makes, or `None` once
    /// the app ends. It blocks its thread.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system doesn't let the file be made there.
    fn made_beside(&self, path: &Path) -> Result<Option<NamedTempFile>, FailureKind> {
        let Saves(shared) = &self.saves;
        // The app's end waits for this lock, so that it removes each file that is made. No test can end the
        // app between the making of the file and the step that holds it.
        let _making = shared.making.lock().held();
        if shared.hand.lock().held().has_ended {
            return Ok(None);
        }
        let beside = Partial::beside(path)?;
        let mut hand = shared.hand.lock().held();
        hand.copies.entry(self.transfer).or_default().beside = Some(beside.path().to_owned());
        Ok(Some(beside))
    }

    /// Holds that the file beside the place takes the place's name from here on, and gives whether it
    /// does, which it doesn't where the window stopped the download, nor once the app ends.
    fn takes_place(&self) -> bool {
        let mut hand = self.saves.0.hand.lock().held();
        if hand.has_ended {
            return false;
        }
        let stage = &mut hand.copies.entry(self.transfer).or_default().stage;
        if matches!(stage, Stage::Stopped) {
            return false;
        }
        *stage = Stage::TakesPlace;
        true
    }
}

impl Drop for Saving {
    fn drop(&mut self) {
        let Saves(shared) = &self.saves;
        shared.hand.lock().held().copies.remove(&self.transfer);
        shared.changed.notify_all();
    }
}
