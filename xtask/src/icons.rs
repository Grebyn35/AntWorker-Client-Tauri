//! `icons`: the app's icons, made again from the one picture that a product replaces (OPS-04).

use std::fs;
use std::path::Path;

use crate::builds::tauri;

/// The directory of the icons, from the root.
const ICONS: &str = "src-tauri/icons";

/// The picture that the icons are made from, in [`ICONS`].
const SOURCE: &str = "source.png";

/// Makes each file of [`ICONS`] but [`SOURCE`] again: it runs Tauri's command line on
/// [`SOURCE`], which writes the icons of every system into `target/icons/`, and copies from
/// there each file whose name a file of [`ICONS`] has.
///
/// # Errors
///
/// Fails, with what failed, where [`SOURCE`] is not there, where Tauri's command line fails, and
/// where it wrote no file under the name of a file of [`ICONS`].
pub fn make(root: &Path, _arguments: &[String]) -> Result<(), String> {
    let icons = root.join(ICONS);
    let source = icons.join(SOURCE);
    if !source.is_file() {
        return Err(format!(
            "{ICONS}/{SOURCE} is not there: the icons are made from it"
        ));
    }
    let made = root.join("target").join("icons");
    if made.exists() {
        fs::remove_dir_all(&made).map_err(|error| format!("{}: {error}", made.display()))?;
    }
    tauri(
        root,
        &["icon"],
        &[&source, Path::new("--output"), &made],
        &[],
    )?;
    let mut names = Vec::new();
    for entry in fs::read_dir(&icons).map_err(|error| format!("{ICONS}: {error}"))? {
        let entry = entry.map_err(|error| format!("{ICONS}: {error}"))?;
        let name = entry.file_name().to_string_lossy().into_owned();
        if name != SOURCE && entry.path().is_file() {
            names.push(name);
        }
    }
    names.sort();
    for name in &names {
        let from = made.join(name);
        if !from.is_file() {
            return Err(format!(
                "Tauri's command line made no {name}, which {ICONS} holds"
            ));
        }
        fs::copy(&from, icons.join(name)).map_err(|error| format!("{ICONS}/{name}: {error}"))?;
    }
    crate::output::print(&[format!("Made {} from {ICONS}/{SOURCE}.", names.join(", "))]);
    Ok(())
}
