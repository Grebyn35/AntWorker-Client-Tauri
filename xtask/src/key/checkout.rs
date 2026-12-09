//! Where the private half of a key is, as git sees it: inside a checkout, which a commit could add
//! it to, or not (OPS-05).

use std::path::Path;
use std::process::Command;

/// What git writes, in English, where it ends otherwise and finds no work tree of a checkout
/// around the folder that it runs in: no repository holds the folder, or the folder is a bare
/// repository, a repository's own directory, such as a checkout's `.git`, or inside one.
const NO_CHECKOUT: [&str; 2] = [
    "not a git repository (or any of the parent directories)",
    "this operation must be run in a work tree",
];

/// The root of the work tree of the git checkout that holds `folder`, as git, run in `folder`,
/// names it (`git rev-parse --show-toplevel`), where git ends well, and none where git ends
/// otherwise and writes a text of [`NO_CHECKOUT`]. Git runs as [`checkout_found`] says.
///
/// # Errors
///
/// Fails, naming `folder` and why, where git can't be run in `folder`, as where git is not on
/// this machine or `folder` is not there, and where git ends otherwise and writes no text of
/// [`NO_CHECKOUT`], as in a checkout that another account owns, with the first line that git
/// wrote.
fn checkout_around(folder: &Path) -> Result<Option<String>, String> {
    checkout_found(Command::new("git"), folder)
}

/// What [`checkout_around`] gives, with `git` as the command of git. Git writes in English
/// (`LC_ALL=C`), reads none of the settings of the machine or of the person, and none that the
/// environment gives it, takes no repository or work tree that the environment names, so that
/// the answer is the same whatever they say, and looks for a checkout past the end of a file
/// system too.
fn checkout_found(mut git: Command, folder: &Path) -> Result<Option<String>, String> {
    let output = git
        .args(["rev-parse", "--show-toplevel"])
        .env("LC_ALL", "C")
        .env("GIT_CONFIG_NOSYSTEM", "1")
        .env("GIT_CONFIG_GLOBAL", "/dev/null")
        .env_remove("GIT_CONFIG_COUNT")
        .env_remove("GIT_CONFIG_PARAMETERS")
        .env_remove("GIT_DIR")
        .env_remove("GIT_WORK_TREE")
        .env("GIT_DISCOVERY_ACROSS_FILESYSTEM", "1")
        .current_dir(folder)
        .output()
        .map_err(|error| format!("git can't be run in {}: {error}", folder.display()))?;
    if output.status.success() {
        return Ok(Some(
            String::from_utf8_lossy(&output.stdout).trim().to_owned(),
        ));
    }
    let written = String::from_utf8_lossy(&output.stderr);
    if NO_CHECKOUT.iter().any(|text| written.contains(text)) {
        return Ok(None);
    }
    Err(format!(
        "git, run in {}, says: {}",
        folder.display(),
        written.lines().next().unwrap_or_default().trim()
    ))
}

/// What `update-key` says of the git checkout around `folder`, the folder of the private half:
/// that the file is inside it, where [`checkout_around`] names one; that whether the file is
/// inside one is not known, where [`checkout_around`] fails; and nothing where it names none.
pub(super) fn checkout_said(folder: &Path) -> Option<String> {
    match checkout_around(folder) {
        Ok(Some(checkout)) => Some(format!(
            "Mind: the file is inside a git checkout, {checkout}. Take it out of there before anything adds it to that repository."
        )),
        Ok(None) => None,
        Err(failed) => Some(format!(
            "Mind: whether the file is inside a git checkout is not known, since {failed}. Where it is, take it out of there before anything adds it to that repository."
        )),
    }
}

#[cfg(test)]
mod tests;
