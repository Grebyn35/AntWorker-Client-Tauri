//! A release's version, as semantic versioning orders it, and the versions that can follow it.

use std::cmp::Ordering;
use std::fmt;
use std::str::FromStr;

/// A release's version: `X.Y.Z`, or `X.Y.Z-rc.N` for a prerelease, as the tag `vX.Y.Z` names it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Version {
    major: u64,
    minor: u64,
    patch: u64,
    /// The prerelease's number, for `-rc.N`.
    rc: Option<u64>,
}

impl Version {
    /// The next patch, minor and major versions after `self`. After a prerelease, the next patch
    /// is the release that the prerelease leads to.
    pub fn next(self) -> [Self; 3] {
        let final_release = |major, minor, patch| Self {
            major,
            minor,
            patch,
            rc: None,
        };
        let patch = match self.rc {
            Some(_) => final_release(self.major, self.minor, self.patch),
            None => final_release(self.major, self.minor, self.patch + 1),
        };
        [
            patch,
            final_release(self.major, self.minor + 1, 0),
            final_release(self.major + 1, 0, 0),
        ]
    }

    /// Whether `self` is a prerelease, such as 1.4.0-rc.2, and no final release.
    pub fn is_prerelease(self) -> bool {
        self.rc.is_some()
    }

    /// The next prerelease of the same number after a prerelease, such as 1.4.0-rc.3 after
    /// 1.4.0-rc.2.
    pub fn next_prerelease(self) -> Option<Self> {
        self.rc.map(|rc| Self {
            rc: Some(rc + 1),
            ..self
        })
    }

    /// The version that the release tag `tag` names, where `tag` is `v` and a text that
    /// [`Version::from_str`] reads, such as `v1.4.0`, and otherwise `None`.
    pub fn of_tag(tag: &str) -> Option<Self> {
        tag.strip_prefix('v')?.parse().ok()
    }
}

impl FromStr for Version {
    type Err = ();

    /// Reads `X.Y.Z` or `X.Y.Z-rc.N`, and nothing before or after it, each number in digits
    /// alone with no leading zero.
    fn from_str(text: &str) -> Result<Self, ()> {
        let (core, rc) = match text.split_once('-') {
            Some((core, pre)) => (core, Some(number(pre.strip_prefix("rc.").ok_or(())?)?)),
            None => (text, None),
        };
        let parts: Vec<&str> = core.split('.').collect();
        let [major, minor, patch] = parts.as_slice() else {
            return Err(());
        };
        Ok(Self {
            major: number(major)?,
            minor: number(minor)?,
            patch: number(patch)?,
            rc,
        })
    }
}

fn number(text: &str) -> Result<u64, ()> {
    let leading_zero = text.len() > 1 && text.starts_with('0');
    if text.is_empty() || leading_zero || !text.bytes().all(|byte| byte.is_ascii_digit()) {
        return Err(());
    }
    text.parse().map_err(|_| ())
}

impl Ord for Version {
    /// Semantic versioning's order: a prerelease comes before the release that it leads to.
    fn cmp(&self, other: &Self) -> Ordering {
        (self.major, self.minor, self.patch)
            .cmp(&(other.major, other.minor, other.patch))
            .then(match (self.rc, other.rc) {
                (None, None) => Ordering::Equal,
                (None, Some(_)) => Ordering::Greater,
                (Some(_), None) => Ordering::Less,
                (Some(mine), Some(theirs)) => mine.cmp(&theirs),
            })
    }
}

impl PartialOrd for Version {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl fmt::Display for Version {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}.{}.{}", self.major, self.minor, self.patch)?;
        match self.rc {
            Some(rc) => write!(f, "-rc.{rc}"),
            None => Ok(()),
        }
    }
}

/// The version that `text` writes, for the tests of a release, which fail where it writes none.
#[cfg(test)]
pub fn v(text: &str) -> Version {
    text.parse().expect("a version")
}

#[cfg(test)]
mod tests {
    use super::{Version, v};

    #[test]
    fn ops_03_a_version_is_three_numbers_or_those_and_a_numbered_prerelease() {
        for text in ["0.1.0", "1.4.0-rc.1", "10.20.30-rc.12"] {
            assert!(text.parse::<Version>().is_ok(), "{text}");
        }
        for text in [
            "",
            "v1.4.0",
            "v1.4.0-rc.1",
            "V1.4.0",
            "1.4",
            "1.4.0.0",
            "1.4.x",
            "01.4.0",
            "1.4.0-rc",
            "1.4.0-rc.",
            "1.4.0-rc.01",
            "1.4.0-beta.1",
            "1.4.0+build",
            "1.4.0-rc.1-rc.2",
            " 1.4.0",
            "1.4.0 ",
            "-1.4.0",
        ] {
            assert!(text.parse::<Version>().is_err(), "{text}");
        }
    }

    #[test]
    fn ops_03_a_prerelease_comes_before_the_release_that_it_leads_to() {
        assert!(v("1.4.0-rc.1") < v("1.4.0-rc.2"));
        assert!(v("1.4.0-rc.2") < v("1.4.0-rc.10"));
        assert!(v("1.4.0-rc.10") < v("1.4.0"));
        assert!(v("1.4.0") < v("1.4.1-rc.1"));
        assert!(v("1.9.0") < v("1.10.0"));
    }

    #[test]
    fn ops_03_the_versions_that_follow_one() {
        assert_eq!(v("1.4.2").next(), [v("1.4.3"), v("1.5.0"), v("2.0.0")]);
        assert_eq!(v("1.4.0-rc.2").next(), [v("1.4.0"), v("1.5.0"), v("2.0.0")]);
        assert_eq!(v("1.4.0-rc.2").next_prerelease(), Some(v("1.4.0-rc.3")));
        assert_eq!(v("1.4.0").next_prerelease(), None);
    }

    #[test]
    fn ops_03_a_release_tag_is_v_and_a_version() {
        assert_eq!(Version::of_tag("v1.4.0"), Some(v("1.4.0")));
        assert_eq!(
            Version::of_tag("v1.4.0-rc.2").map(|version| version.to_string()),
            Some("1.4.0-rc.2".to_owned())
        );
        for tag in ["1.4.0", "vv1.4.0", "V1.4.0", "v", "v2", "vendor", "v1.4.0 "] {
            assert_eq!(Version::of_tag(tag), None, "{tag}");
        }
    }
}
