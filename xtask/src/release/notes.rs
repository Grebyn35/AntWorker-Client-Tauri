//! A final release's section of `CHANGELOG.md`, which `just release` and the run that releases
//! read before the version is released (DOC-11).

use super::Version;

/// The release notes for forks.
pub const CHANGELOG: &str = "CHANGELOG.md";

/// The heading under which a section says what a fork does to take the release (DOC-11).
const UPGRADE_NOTES: &str = "### Upgrade notes";

/// What `changelog` lacks for the release of `requested`, or `None` where it lacks nothing. A
/// prerelease needs no section. A final release needs:
///
/// - a line that is `## [<version>] - ` and ten characters, digits but for a hyphen as the fifth
///   and the eighth, as a date is written with its year first. The section is the lines after
///   the first such line, up to the next line that starts with `## `;
/// - a line that isn't blank between the section's first line that is `### Upgrade notes` and
///   the next line that starts with `#`.
///
/// Whitespace at a line's end doesn't count.
pub fn lacks(changelog: &str, requested: Version) -> Option<String> {
    if requested.is_prerelease() {
        return None;
    }
    let heading = format!("## [{requested}] - ");
    let mut lines = changelog
        .lines()
        .map(str::trim_end)
        .skip_while(|line| !line.strip_prefix(&heading).is_some_and(is_date));
    if lines.next().is_none() {
        return Some(format!(
            "{CHANGELOG} has no section for {requested}: no line `{heading}` with the release's date, as 2026-01-31."
        ));
    }
    let section: Vec<&str> = lines.take_while(|line| !line.starts_with("## ")).collect();
    let said = section
        .iter()
        .position(|line| *line == UPGRADE_NOTES)
        .is_some_and(|start| {
            section
                .iter()
                .skip(start + 1)
                .take_while(|line| !line.starts_with('#'))
                .any(|line| !line.is_empty())
        });
    if said {
        None
    } else {
        Some(format!(
            "The section of {requested} in {CHANGELOG} has no upgrade notes: no line `{UPGRADE_NOTES}` with what a fork does to take the release under it, or that there is nothing to do."
        ))
    }
}

/// Whether `text` has a date's form: ten characters, digits but for a hyphen as the fifth and
/// the eighth.
fn is_date(text: &str) -> bool {
    text.len() == 10
        && text.bytes().enumerate().all(|(index, byte)| match index {
            4 | 7 => byte == b'-',
            _ => byte.is_ascii_digit(),
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn v(text: &str) -> Version {
        text.parse().expect("a version")
    }

    /// A changelog whose section of 1.4.0 lacks nothing, between the section of what no release
    /// holds yet and that of the release before.
    const WRITTEN: &str = "# Changelog\n\n## [Unreleased]\n\n## [1.4.0] - 2026-01-31\n\n### Added\n\n- A screen.\n\n### Upgrade notes\n\nNone.\n\n## [1.3.0] - 2026-01-02\n\n### Upgrade notes\n\nNone.\n";

    #[test]
    fn ops_03_a_final_release_whose_section_has_upgrade_notes_lacks_nothing() {
        assert_eq!(lacks(WRITTEN, v("1.4.0")), None);
        assert_eq!(lacks(&WRITTEN.replace('\n', "  \n"), v("1.4.0")), None);
    }

    #[test]
    fn ops_03_a_prerelease_needs_no_section() {
        assert_eq!(lacks("# Changelog\n", v("1.5.0-rc.1")), None);
    }

    #[test]
    fn ops_03_a_final_release_with_no_section_of_its_own_lacks_it() {
        for changelog in [
            "# Changelog\n\n## [Unreleased]\n\n### Upgrade notes\n\nNone.\n".to_owned(),
            WRITTEN.replace("## [1.4.0] - 2026-01-31", "## [1.4.0]"),
            WRITTEN.replace("## [1.4.0] - 2026-01-31", "## [1.4.0] - 31 January"),
            WRITTEN.replace("## [1.4.0] - 2026-01-31", "## 1.4.0 - 2026-01-31"),
        ] {
            let lack = lacks(&changelog, v("1.4.0")).expect("the section is missing");
            assert!(lack.contains("no section for 1.4.0"), "{lack}");
        }
        assert!(lacks(WRITTEN, v("1.5.0")).is_some());
    }

    #[test]
    fn ops_03_a_section_reads_no_upgrade_notes_of_the_release_before() {
        let without = WRITTEN.replacen("### Upgrade notes\n\nNone.\n\n", "", 1);
        let lack = lacks(&without, v("1.4.0")).expect("the upgrade notes are missing");
        assert!(lack.contains("no upgrade notes"), "{lack}");
    }

    #[test]
    fn ops_03_upgrade_notes_with_nothing_under_them_are_none() {
        let empty = WRITTEN.replacen("### Upgrade notes\n\nNone.\n", "### Upgrade notes\n", 1);
        assert!(lacks(&empty, v("1.4.0")).is_some());
        let then_a_heading = WRITTEN.replacen(
            "### Upgrade notes\n\nNone.\n",
            "### Upgrade notes\n\n### Fixed\n\n- A defect.\n",
            1,
        );
        assert!(lacks(&then_a_heading, v("1.4.0")).is_some());
    }
}
