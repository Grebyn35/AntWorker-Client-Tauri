//! The system's clipboard, through arboard: a copy of a text (SHELL-058), and a copy of a secret,
//! which the shell empties later where nothing else was copied since (SHELL-071, ADR-0043).

use std::sync::Mutex;

use super::failure::FailureKind;
use super::lock::Held;

/// The system's clipboard, made at the first copy that finds none, and the mark of the last copy
/// of a secret, until a clearing reads it. The app's [`SystemDevice`](super::SystemDevice) holds
/// it, and so the app holds the clipboard from its first copy for as long as it runs: on Linux,
/// X11 gives a program that asks for what the clipboard holds the text from the program that put
/// it there, while that program holds its clipboard. A thread that panicked while it held the lock
/// left a clipboard that it made, or none, and a mark that it set, or none, each of which is a
/// whole value.
#[derive(Default)]
pub struct SystemClipboard(Mutex<Option<System>>);

/// The clipboard that the app holds, and the mark of its last copy of a secret, which no clearing
/// has read yet.
struct System {
    clipboard: arboard::Clipboard,
    secret: Option<Mark>,
}

/// What a clearing of the clipboard did (SHELL-071).
#[derive(Debug, PartialEq)]
pub enum Cleared {
    /// The clipboard held the secret of the app's last copy of one, and is now empty.
    Emptied,
    /// Something else was copied since the app's last copy of a secret, which the clipboard keeps.
    CopiedSince,
    /// No copy of a secret waits for a clearing.
    NoSecret,
}

impl SystemClipboard {
    /// Puts `text` on the system's clipboard, which it makes where it holds none yet (SHELL-058).
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system gives no clipboard, or the clipboard
    /// doesn't take the text.
    pub fn write(&self, text: &str) -> Result<(), FailureKind> {
        let mut held = self.0.lock().held();
        made(&mut held)?
            .clipboard
            .set_text(text)
            .map_err(|error| FailureKind::of(&error))
    }

    /// Puts the secret `text` on the system's clipboard, with the system's mark for a history of
    /// the clipboard ([`kept_out`]), and keeps the mark of the clipboard's changes by which
    /// [`SystemClipboard::clear_secret`] tells whether something was copied since (SHELL-071,
    /// ADR-0043). The mark of an earlier copy of a secret goes once the clipboard took the text.
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the system gives no clipboard, or the clipboard
    /// doesn't take the text, in which case the mark of an earlier copy of a secret stays. Fails
    /// too where the mark can't be read once the clipboard took the text, after it empties the
    /// clipboard, with the kind of the mark's failure, or of the emptying's where the clipboard
    /// can't be emptied.
    pub fn write_secret(&self, text: &str) -> Result<(), FailureKind> {
        let mut held = self.0.lock().held();
        let system = made(&mut held)?;
        // Where the clipboard doesn't take the text, the mark of an earlier copy of a secret stays,
        // which tells whether the clipboard still holds that one.
        kept_out(system.clipboard.set())
            .text(text)
            .map_err(|error| FailureKind::of(&error))?;
        system.secret = None;
        match mark(text) {
            Ok(mark) => {
                system.secret = Some(mark);
                Ok(())
            }
            Err(kind) => {
                // A secret whose clearing can't tell what was copied since stays on no clipboard.
                system
                    .clipboard
                    .clear()
                    .map_err(|error| FailureKind::of(&error))?;
                Err(kind)
            }
        }
    }

    /// Empties the system's clipboard where it holds what the app's last copy of a secret put
    /// there, as the mark of that copy says, and forgets the mark (SHELL-071, ADR-0043).
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the clipboard can't be read or emptied. The mark
    /// is forgotten all the same.
    pub fn clear_secret(&self) -> Result<Cleared, FailureKind> {
        let mut held = self.0.lock().held();
        let Some(system) = held.as_mut() else {
            return Ok(Cleared::NoSecret);
        };
        let Some(mark) = system.secret.take() else {
            return Ok(Cleared::NoSecret);
        };
        clear_if_unchanged(&mut system.clipboard, &mark)
    }
}

/// The app's clipboard, which it makes where `held` holds none yet.
fn made(held: &mut Option<System>) -> Result<&mut System, FailureKind> {
    Ok(match held {
        Some(system) => system,
        None => held.insert(System {
            clipboard: arboard::Clipboard::new().map_err(|error| FailureKind::of(&error))?,
            secret: None,
        }),
    })
}

/// The failure of a read of the clipboard's sequence number that Windows gave none for.
#[cfg(windows)]
#[derive(Debug)]
struct NoMark;

/// The clipboard's sequence number, which Windows counts up at each change of what the clipboard
/// holds.
#[cfg(windows)]
type Mark = std::num::NonZeroU32;

/// The pasteboard's change count, which macOS counts up at each change of who owns the
/// pasteboard, as each copy does.
#[cfg(target_os = "macos")]
type Mark = isize;

/// The SHA-256 of the text that the clipboard held: X11 counts no changes of the clipboard.
#[cfg(target_os = "linux")]
type Mark = [u8; 32];

/// How many times more a clearing tries to open Windows' clipboard where it can't, 5 milliseconds
/// apart, before it fails, as arboard's copies do.
#[cfg(windows)]
const OPEN_RETRIES: usize = 5;

/// `set`, with the format `ExcludeClipboardContentFromMonitorProcessing`, which Microsoft's
/// documentation names for keeping a copy out of the history of the clipboard and out of its sync
/// between devices.
#[cfg(windows)]
fn kept_out(set: arboard::Set<'_>) -> arboard::Set<'_> {
    use arboard::SetExtWindows;
    set.exclude_from_monitoring()
}

/// `set`, with the type `org.nspasteboard.ConcealedType`, which the convention of
/// nspasteboard.org names for a copy that a program that keeps a history of the pasteboard keeps
/// none of.
#[cfg(target_os = "macos")]
fn kept_out(set: arboard::Set<'_>) -> arboard::Set<'_> {
    use arboard::SetExtApple;
    set.exclude_from_history()
}

/// `set`, with the target `x-kde-passwordManagerHint`, which the K Desktop Environment's (KDE)
/// convention names for a copy that a program that keeps a history of the clipboard keeps none
/// of.
#[cfg(target_os = "linux")]
fn kept_out(set: arboard::Set<'_>) -> arboard::Set<'_> {
    use arboard::SetExtLinux;
    set.exclude_from_history()
}

/// The mark of what the clipboard holds now, just after a copy of `_text`.
#[cfg(windows)]
fn mark(_text: &str) -> Result<Mark, FailureKind> {
    clipboard_win::raw::seq_num().ok_or_else(|| FailureKind::of(&NoMark))
}

/// The mark of what the clipboard holds now, just after a copy of `_text`.
#[cfg(target_os = "macos")]
#[expect(
    clippy::unnecessary_wraps,
    reason = "the mark's read fails on Windows, and its callers are the same on each system"
)]
fn mark(_text: &str) -> Result<Mark, FailureKind> {
    Ok(objc2_app_kit::NSPasteboard::generalPasteboard().changeCount())
}

/// The mark of what the clipboard holds now, just after a copy of `text`.
#[cfg(target_os = "linux")]
#[expect(
    clippy::unnecessary_wraps,
    reason = "the mark's read fails on Windows, and its callers are the same on each system"
)]
fn mark(text: &str) -> Result<Mark, FailureKind> {
    Ok(digest(text))
}

/// Empties the clipboard where its sequence number is still `mark`, while the app holds it open,
/// so that no other program changes it between the read and the emptying. Where the clipboard
/// can't be opened or emptied, it fails with the kind of the system's error code that clipboard-win
/// gives ([`FailureKind::of_system_code`]).
#[cfg(windows)]
fn clear_if_unchanged(
    _clipboard: &mut arboard::Clipboard,
    mark: &Mark,
) -> Result<Cleared, FailureKind> {
    let _open = clipboard_win::Clipboard::new_attempts(OPEN_RETRIES)
        .map_err(|error| FailureKind::of_system_code(error.raw_code()))?;
    if clipboard_win::raw::seq_num() != Some(*mark) {
        return Ok(Cleared::CopiedSince);
    }
    clipboard_win::raw::empty().map_err(|error| FailureKind::of_system_code(error.raw_code()))?;
    Ok(Cleared::Emptied)
}

/// Empties the pasteboard where its change count is still `mark`.
#[cfg(target_os = "macos")]
fn clear_if_unchanged(
    clipboard: &mut arboard::Clipboard,
    mark: &Mark,
) -> Result<Cleared, FailureKind> {
    if objc2_app_kit::NSPasteboard::generalPasteboard().changeCount() != *mark {
        return Ok(Cleared::CopiedSince);
    }
    clipboard.clear().map_err(|error| FailureKind::of(&error))?;
    Ok(Cleared::Emptied)
}

/// Empties the clipboard where the SHA-256 of the text that it holds is still `mark`. Where
/// another program holds the clipboard, X11 gives its text, which is read for the comparison
/// alone. A clipboard that holds no text holds no secret of the app's.
#[cfg(target_os = "linux")]
fn clear_if_unchanged(
    clipboard: &mut arboard::Clipboard,
    mark: &Mark,
) -> Result<Cleared, FailureKind> {
    let held = match clipboard.get_text() {
        Ok(text) => zeroize::Zeroizing::new(text),
        Err(arboard::Error::ContentNotAvailable) => return Ok(Cleared::CopiedSince),
        Err(error) => return Err(FailureKind::of(&error)),
    };
    if digest(&held) != *mark {
        return Ok(Cleared::CopiedSince);
    }
    clipboard.clear().map_err(|error| FailureKind::of(&error))?;
    Ok(Cleared::Emptied)
}

/// The SHA-256 of `text`.
#[cfg(target_os = "linux")]
fn digest(text: &str) -> Mark {
    let mut mark = [0; 32];
    mark.copy_from_slice(ring::digest::digest(&ring::digest::SHA256, text.as_bytes()).as_ref());
    mark
}
