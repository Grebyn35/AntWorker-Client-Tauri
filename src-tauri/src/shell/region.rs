//! The device's region, which the window writes dates, times and numbers in the form of (UI-12):
//! what the `region` command answers of the system's setting.

use std::sync::Arc;

use serde::Serialize;
use tauri::State;

use super::device::Device;
use super::log::Log;

/// The code of a region, as a language tag holds it: two capital letters, as `SE`, or three
/// digits, as `419`.
#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(transparent)]
pub struct Region(String);

/// Answers the device's region, which the system's setting of how dates and numbers are written
/// names (SHELL-019). The answer is none where the system holds no setting, where the setting
/// names no region, and where it can't be read, which is then a line of the log.
#[tauri::command]
pub fn region(device: State<'_, Arc<dyn Device>>, log: State<'_, Arc<Log>>) -> Option<Region> {
    match device.region_setting() {
        Ok(setting) => setting.as_deref().and_then(region_of),
        Err(kind) => {
            log.warn("region.unread", &[("kind", kind.name())]);
            None
        }
    }
}

/// The region that `setting` names after its language and any script, as `SE` in `sv-SE`,
/// `en_SE`, `sv_SE.UTF-8` and `en_SE@rg=gbzzzz`, or `RS` in `sr-Latn-RS`. The language is two
/// or three letters, a script four, and the region two letters or three digits, in either case.
/// A setting of another form, such as `C.UTF-8`, names none.
fn region_of(setting: &str) -> Option<Region> {
    // A setting of Linux may end in a codeset and a modifier, as `.UTF-8` and `@euro`, and one of
    // macOS in keywords, as `@rg=gbzzzz`: the region is before them.
    let tag = setting.split(['.', '@']).next()?;
    let mut subtags = tag.split(['-', '_']);
    let language = subtags.next()?;
    if !(2..=3).contains(&language.len()) || !language.chars().all(|c| c.is_ascii_alphabetic()) {
        return None;
    }
    let mut subtag = subtags.next()?;
    if subtag.len() == 4 && subtag.chars().all(|c| c.is_ascii_alphabetic()) {
        subtag = subtags.next()?;
    }
    let letters = subtag.len() == 2 && subtag.chars().all(|c| c.is_ascii_alphabetic());
    let digits = subtag.len() == 3 && subtag.chars().all(|c| c.is_ascii_digit());
    (letters || digits).then(|| Region(subtag.to_ascii_uppercase()))
}
