//! `release`, which `just release <version>` runs: it sets the app's version on `main`, commits it
//! as the request to release it, and pushes it. The run on `main` that passes with that version
//! releases it (OPS-03), in the jobs that `docs/operations/releases.md` lists, three of whose
//! tasks are here: [`ready`] decides whether the run releases the app's version, [`build::build`]
//! builds each system's installer, and [`publish`] publishes the release. Without a version, it
//! shows what OPS-03 says it shows, which [`overview`] gives.
//!
//! The decisions are functions of what git reports, which the tests give them without a
//! repository. [`run`] gathers that state, and makes the change.

mod build;
mod job;
mod notes;
mod signature;
mod version;

use std::fs;
use std::path::Path;
use std::process::Command;

pub use build::build;
pub use job::{publish, ready, secret, version};
pub use version::Version;

/// The manifest that holds the app's version, as the `version` of its `[package]`.
const MANIFEST: &str = "src-tauri/Cargo.toml";
/// The lock file, which records the version too, under the name of the app's crate.
const LOCK: &str = "Cargo.lock";
/// The line by which the lock file names the app's crate.
const CRATE_LINE: &str = "name = \"client\"";
/// The build's settings, which hold the public half of the key of the updates.
const SETTINGS: &str = "src-tauri/tauri.conf.json";
/// The branch that every release comes from.
const MAIN: &str = "main";

/// The subject of the commit that asks for the release of `version`.
fn request(version: Version) -> String {
    format!("Release {version}")
}

/// Whether a commit with `subject` asks for the release of `version`: the subject that
/// [`request`] writes, or that subject with the number that GitHub appends when it squash-merges
/// a pull request, such as `Release 1.4.0 (#12)`.
pub fn asks_for(subject: &str, version: Version) -> bool {
    let Some(rest) = subject.strip_prefix(&request(version)) else {
        return false;
    };
    rest.is_empty()
        || rest
            .strip_prefix(" (#")
            .and_then(|rest| rest.strip_suffix(')'))
            .is_some_and(|number| {
                !number.is_empty() && number.bytes().all(|byte| byte.is_ascii_digit())
            })
}

/// What git and the files report of the repository, which decides whether a release may start.
#[derive(Debug)]
pub struct State {
    /// The files with changes that aren't committed.
    pub changed: Vec<String>,
    /// The branch that is checked out.
    pub branch: String,
    /// The commits on GitHub's `main` that this one lacks.
    pub behind: u32,
    /// The commits on this `main` that GitHub's lacks, which the release's push takes with it.
    pub ahead: u32,
    /// The versions of the release tags.
    pub releases: Vec<Version>,
    /// The version that the manifest holds.
    pub current: Version,
    /// Whether a commit since the latest release asks for the release of `current`.
    pub pending: bool,
    /// The commits after the latest release, where there is one.
    pub commits_since_latest: Option<u32>,
    /// Whether the settings hold a public half of the key of the updates.
    pub key: bool,
}

/// Why `requested` can't be released, with what to do, or `None` where it can be.
pub fn refusal(state: &State, requested: Version) -> Option<String> {
    if !state.changed.is_empty() {
        return Some(format!(
            "There are changes that aren't committed: {}. Commit them, or set them aside with `git stash --include-untracked`, and run this again.",
            state.changed.join(", ")
        ));
    }
    if state.branch != MAIN {
        return Some(format!(
            "A release comes from {MAIN}, and {} is checked out. Switch with `git switch {MAIN}`, and run this again.",
            state.branch
        ));
    }
    if state.behind > 0 {
        return Some(format!(
            "GitHub's {MAIN} has commits that this one doesn't. Get them with `git pull`, and run this again."
        ));
    }
    if let Some(refused) = version_refusal(&state.releases, requested) {
        return Some(refused);
    }
    let latest = state.releases.iter().max();
    if let (Some(latest), Some(0)) = (latest, state.commits_since_latest) {
        return Some(format!("Nothing has changed since v{latest}."));
    }
    if state.pending && state.current == requested {
        return Some(format!(
            "{MAIN} asks for {requested} already, and the first run on {MAIN} that passes releases it. If a run failed, fix what failed and push the fix: its run releases {requested}."
        ));
    }
    if !state.key {
        return Some(format!(
            "{SETTINGS} holds no public half of the key that signs the updates, so no installed app would take the release. Make the key with `just update-key`, as docs/operations/updates.md says, commit the settings, and run this again."
        ));
    }
    None
}

/// Why `requested` can't be a new release after `releases`, with the versions that can, or
/// `None` where it can be.
fn version_refusal(releases: &[Version], requested: Version) -> Option<String> {
    let latest = releases.iter().max()?;
    let refused = if releases.contains(&requested) {
        format!("{requested} is released already, as v{requested}.")
    } else if requested < *latest {
        format!("{requested} comes before the latest release, {latest}.")
    } else {
        return None;
    };
    Some(format!("{refused} {}", choices(*latest)))
}

/// The versions that can follow `latest`, each with what it is for, as the commands that
/// release them.
fn choices(latest: Version) -> String {
    let [patch, minor, major] = latest.next();
    let (purpose, prerelease) = match latest.next_prerelease() {
        Some(next) => (
            format!("as the release that {latest} leads to"),
            format!(" Another prerelease of {patch} is {next}: `just release {next}`."),
        ),
        None => ("for fixes".to_owned(), String::new()),
    };
    format!(
        "Release {patch} {purpose}, {minor} for new features that keep everything working, or {major} for changes that make a fork change something: run `just release {patch}`, `just release {minor}` or `just release {major}`.{prerelease}"
    )
}

/// What `just release` shows without a version, in the cases that OPS-03 lists: while a commit
/// since the latest release asks for the version that the manifest holds ([`State::pending`]),
/// that version and the versions that can follow it; where no release exists yet, that the first
/// can be any version; where no commit follows the latest release, that nothing has changed since
/// it; and otherwise the latest release, how many commits `main` has since, and the versions that
/// can follow it.
pub fn overview(state: &State) -> String {
    if state.pending {
        return format!(
            "{MAIN} asks for the release of {} already, which the first run on {MAIN} that passes makes. After it: {}",
            state.current,
            choices(state.current)
        );
    }
    let Some(latest) = state.releases.iter().max().copied() else {
        return "No release exists yet, so the first can be any version, such as `just release 0.1.0`, or `just release 0.1.0-rc.1` for a prerelease.".to_owned();
    };
    match state.commits_since_latest {
        Some(0) => format!("Nothing has changed since v{latest}, the latest release."),
        Some(1) => format!(
            "The latest release is {latest}, and {MAIN} has a commit since. {}",
            choices(latest)
        ),
        commits => format!(
            "The latest release is {latest}, and {MAIN} has {} commits since. {}",
            commits.unwrap_or_default(),
            choices(latest)
        ),
    }
}

/// The app's version as the manifest's text holds it: what stands between the quotes of the
/// first line that starts with `version = "`, after the line `[package]` and before the next
/// line that starts with `[`.
pub fn manifest_version(manifest: &str) -> Option<&str> {
    manifest
        .lines()
        .map(str::trim_end)
        .skip_while(|line| *line != "[package]")
        .skip(1)
        .take_while(|line| !line.starts_with('['))
        .find_map(|line| line.strip_prefix("version = \""))
        .and_then(|rest| rest.strip_suffix('"'))
}

/// `text`, the manifest's or the lock file's, with the app's version set to `new`. Each line
/// keeps its ending.
///
/// # Errors
///
/// Fails where the manifest holds no line that [`manifest_version`] reads, or the lock file no
/// line that starts with `version = "` directly after [`CRATE_LINE`].
pub fn with_version(path: &str, text: &str, new: Version) -> Result<String, String> {
    let mut written = String::with_capacity(text.len() + 8);
    let mut inside = false;
    let mut set = false;
    for line in text.split_inclusive('\n') {
        let content = line.trim_end_matches(['\r', '\n']);
        let is_version = content.starts_with("version = \"");
        if !set && inside && is_version {
            written.push_str(&format!("version = \"{new}\"{}", &line[content.len()..]));
            set = true;
            continue;
        }
        inside = if path == LOCK {
            content == CRATE_LINE
        } else {
            content == "[package]" || (inside && !content.starts_with('['))
        };
        written.push_str(line);
    }
    if set {
        Ok(written)
    } else {
        Err(format!(
            "{path} holds no version of the app where one is expected, so nothing is changed."
        ))
    }
}

/// Runs git in `root` with `arguments`, and gives what it wrote to its standard output, without
/// the whitespace at its end.
///
/// # Errors
///
/// Fails with what git wrote to its standard error, or with why it couldn't run.
pub fn git(root: &Path, arguments: &[&str]) -> Result<String, String> {
    let output = Command::new("git")
        .args(arguments)
        .current_dir(root)
        .output()
        .map_err(|error| format!("git can't run: {error}"))?;
    if output.status.success() {
        // Only the end: `git status --porcelain` begins a line with a space.
        Ok(String::from_utf8_lossy(&output.stdout)
            .trim_end()
            .to_owned())
    } else {
        Err(String::from_utf8_lossy(&output.stderr).trim().to_owned())
    }
}

/// The versions that the repository's tags name ([`Version::of_tag`]).
///
/// # Errors
///
/// Fails where git can't list the tags.
pub fn releases(root: &Path) -> Result<Vec<Version>, String> {
    Ok(git(root, &["tag", "--list", "v*"])?
        .lines()
        .filter_map(Version::of_tag)
        .collect())
}

/// The versions that the repository's tags name ([`releases`]), and the subjects of the commits
/// since the latest of them, or of every commit where no tag names a version.
///
/// # Errors
///
/// Fails where git does, as where the checkout has no commit yet.
pub fn released(root: &Path) -> Result<(Vec<Version>, Vec<String>), String> {
    let releases = releases(root)?;
    let since = releases
        .iter()
        .max()
        .map_or_else(|| "HEAD".to_owned(), |latest| format!("v{latest}..HEAD"));
    let subjects = git(root, &["log", "--format=%s", &since])?;
    Ok((releases, subjects.lines().map(str::to_owned).collect()))
}

/// The text of the file at `path`, from the root.
fn read(root: &Path, path: &str) -> Result<String, String> {
    fs::read_to_string(root.join(path)).map_err(|error| format!("{path}: {error}"))
}

/// Whether `settings`, the text of the build's settings, holds a public half of the key of the
/// updates: a `plugins.updater.pubkey` that is a text with more in it than whitespace.
///
/// # Errors
///
/// Fails, naming the settings and why, where `settings` is no JSON.
pub fn holds_key(settings: &str) -> Result<bool, String> {
    let settings: serde_json::Value =
        serde_json::from_str(settings).map_err(|error| format!("{SETTINGS}: {error}"))?;
    Ok(settings["plugins"]["updater"]["pubkey"]
        .as_str()
        .is_some_and(|key| !key.trim().is_empty()))
}

/// The state of the repository at `root`.
fn state(root: &Path) -> Result<State, String> {
    let changed = git(root, &["status", "--porcelain"])?
        .lines()
        .filter_map(|line| line.get(3..))
        .map(str::to_owned)
        .collect();
    let branch = git(root, &["rev-parse", "--abbrev-ref", "HEAD"])?;
    let counts = git(
        root,
        &[
            "rev-list",
            "--left-right",
            "--count",
            &format!("HEAD...origin/{MAIN}"),
        ],
    )?;
    let mut counts = counts.split_whitespace().map(str::parse::<u32>);
    let (Some(Ok(ahead)), Some(Ok(behind))) = (counts.next(), counts.next()) else {
        return Err(format!("git can't compare {MAIN} with GitHub's"));
    };
    let (releases, subjects) = released(root)?;
    let commits_since_latest = releases
        .iter()
        .max()
        .map(|_| u32::try_from(subjects.len()).unwrap_or(u32::MAX));
    let manifest = read(root, MANIFEST)?;
    let current = manifest_version(&manifest)
        .and_then(|version| version.parse().ok())
        .ok_or(format!(
            "{MANIFEST} holds no version that a release can have: X.Y.Z, or X.Y.Z-rc.N for a prerelease."
        ))?;
    let pending = subjects.iter().any(|subject| asks_for(subject, current));
    Ok(State {
        changed,
        branch,
        behind,
        ahead,
        releases,
        current,
        pending,
        commits_since_latest,
        key: holds_key(&read(root, SETTINGS)?)?,
    })
}

/// Releases the version that `arguments` name: checks that `main` can release it, sets the
/// version, commits, and pushes `main`. With no argument, it prints what [`overview`] says, and
/// changes nothing but the `origin/main` and the tags that it first fetches.
///
/// # Errors
///
/// Fails, with what to do, where [`refusal`] or [`notes::lacks`] refuses the release, where the
/// arguments are no one version, where the manifest holds no version that a release can have,
/// where the settings are no JSON ([`holds_key`]), and where git or a file fails.
pub fn run(root: &Path, arguments: &[String]) -> Result<(), String> {
    let requested = match arguments {
        [] => None,
        [text] => Some(text.parse::<Version>().map_err(|()| {
            format!(
                "{text} isn't a version. A version is X.Y.Z, such as 1.4.0, or X.Y.Z-rc.N for a prerelease, such as 1.4.0-rc.1."
            )
        })?),
        _ => return Err("just release takes one version, or none".to_owned()),
    };
    git(root, &["fetch", "--quiet", "--tags", "origin", MAIN])
        .map_err(|error| format!("Can't reach GitHub to compare {MAIN}: {error}"))?;
    let state = state(root)?;
    let Some(requested) = requested else {
        crate::output::print(&[overview(&state)]);
        return Ok(());
    };
    if let Some(refused) = refusal(&state, requested) {
        return Err(refused);
    }
    if let Some(lack) = notes::lacks(&read(root, notes::CHANGELOG)?, requested) {
        return Err(format!(
            "{lack} Write it as docs/operations/releases.md says, commit it, and run this again."
        ));
    }
    let mut written = Vec::new();
    for path in [MANIFEST, LOCK] {
        written.push((path, with_version(path, &read(root, path)?, requested)?));
    }
    for (path, text) in written {
        fs::write(root.join(path), text).map_err(|error| format!("{path}: {error}"))?;
    }
    let message = request(requested);
    // A version that the manifest holds already changes no file, and its commit is the request
    // alone.
    git(root, &["add", MANIFEST, LOCK])
        .and_then(|_| {
            git(
                root,
                &["commit", "--quiet", "--allow-empty", "--message", &message],
            )
        })
        .map_err(|error| format!("Can't commit the version: {error}"))?;
    git(root, &["push", "--quiet", "origin", MAIN]).map_err(|error| {
        format!(
            "GitHub refused the push to {MAIN}: {error}\nIf {MAIN} takes changes only through pull requests, push {MAIN}'s new commits to a branch with `git push origin {MAIN}:release-{requested}`, open a pull request from it, and merge it: its run on {MAIN} releases {requested}. Then run `git fetch origin` and `git reset --hard origin/{MAIN}`."
        )
    })?;
    let pushed = match state.ahead {
        0 => format!("\"{message}\""),
        1 => format!("your commit and \"{message}\""),
        ahead => format!("your {ahead} commits and \"{message}\""),
    };
    crate::output::print(&[format!(
        "Pushed {pushed} to {MAIN}. The run on {MAIN} releases {requested} once this commit passes every check: follow it on the repository's Actions page on GitHub. docs/operations/releases.md says what to do if it fails."
    )]);
    Ok(())
}

#[cfg(test)]
mod tests;
