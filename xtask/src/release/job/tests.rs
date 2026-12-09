use test_support::SigningKey;

use super::*;
use crate::fixture::{Tree, owned};
use crate::release::version::v;

/// The secret of the private half, as the release job names it: a test that read the code's
/// constant would pass where that is wrong (TEST-06).
const PRIVATE_KEY: &str = "TAURI_SIGNING_PRIVATE_KEY";

/// The secret of its password, as the release job names it: a test that read the code's constant
/// would pass where that is wrong (TEST-06).
const PASSWORD: &str = "TAURI_SIGNING_PRIVATE_KEY_PASSWORD";

/// The platforms of a release, as the updater names them: a test that read the code's constant would
/// pass where that is wrong (TEST-06).
const PLATFORMS: [&str; 4] = [
    "darwin-aarch64",
    "darwin-x86_64",
    "linux-x86_64",
    "windows-x86_64",
];

const CHANGELOG: &str =
    "# Changelog\n\n## [Unreleased]\n\n## [1.4.0] - 2026-01-31\n\n### Upgrade notes\n\nNone.\n";

/// A run on `main` whose manifest holds 1.4.0-rc.2, after the releases of `releases`, with the
/// subjects of the commits since the latest of them in `subjects`, a changelog with the section
/// of 1.4.0, and both halves of the key.
fn asked<'a>(releases: &'a [Version], subjects: &'a [String]) -> Run<'a> {
    Run {
        git_ref: "refs/heads/main",
        version: Some("1.4.0-rc.2"),
        releases,
        subjects,
        changelog: CHANGELOG,
        key: true,
        unread_key: None,
        private_key: true,
        misfit: None,
    }
}

#[test]
fn ops_03_a_run_on_main_releases_the_version_that_a_commit_since_the_latest_release_asks_for() {
    let releases = [v("1.4.0-rc.1")];
    let subjects = owned(&["A fix", "Release 1.4.0-rc.2", "A screen"]);

    assert_eq!(
        decision(&asked(&releases, &subjects)),
        Ok(Decision::Release(v("1.4.0-rc.2")))
    );
}

#[test]
fn ops_03_a_run_of_another_ref_releases_nothing() {
    let releases = [v("1.4.0-rc.1")];
    let subjects = owned(&["Release 1.4.0-rc.2"]);
    for git_ref in [
        "refs/heads/fix",
        "refs/pull/7/merge",
        "refs/tags/v1.4.0-rc.2",
        "main",
    ] {
        let run = Run {
            git_ref,
            ..asked(&releases, &subjects)
        };
        assert!(
            matches!(decision(&run), Ok(Decision::Nothing(_))),
            "{git_ref}"
        );
    }
}

#[test]
fn ops_03_a_version_that_no_commit_asks_for_is_not_released() {
    let releases = [v("1.4.0-rc.1")];
    for none in [
        owned(&[]),
        owned(&["A fix", "Set the version to 1.4.0-rc.2"]),
        owned(&["Release 1.4.0-rc.3", "Release 1.4.0"]),
    ] {
        let decided = decision(&asked(&releases, &none));
        assert!(matches!(decided, Ok(Decision::Nothing(_))), "{none:?}");
    }
}

#[test]
fn ops_03_a_version_that_a_release_has_already_is_not_released_again() {
    let releases = [v("1.4.0-rc.1"), v("1.4.0-rc.2")];
    let subjects = owned(&["Release 1.4.0-rc.2"]);

    let decided = decision(&asked(&releases, &subjects));

    assert!(matches!(decided, Ok(Decision::Nothing(why)) if why.contains("released already")));
}

#[test]
fn ops_03_a_manifest_with_no_version_of_a_release_releases_nothing() {
    let releases = [v("1.4.0-rc.1")];
    let subjects = owned(&["Release 1.4.0-rc.2"]);
    for version in [None, Some("1.4"), Some("1.4.0-beta.1")] {
        let run = Run {
            version,
            ..asked(&releases, &subjects)
        };
        assert!(
            matches!(decision(&run), Ok(Decision::Nothing(_))),
            "{version:?}"
        );
    }
}

#[test]
fn ops_03_a_version_asked_for_that_comes_before_the_latest_release_fails_the_run() {
    let releases = [v("1.4.0-rc.1"), v("1.4.0")];
    let subjects = owned(&["Release 1.4.0-rc.2"]);

    let failed = decision(&asked(&releases, &subjects)).unwrap_err();

    assert!(
        failed.contains("comes before the latest release, 1.4.0"),
        "{failed}"
    );
}

#[test]
fn ops_03_a_released_version_asked_for_after_a_later_release_fails_the_run() {
    let releases = [v("1.4.0-rc.2"), v("1.4.0")];
    let subjects = owned(&["Release 1.4.0-rc.2"]);

    let failed = decision(&asked(&releases, &subjects)).unwrap_err();

    assert!(
        failed.contains("comes before the latest release, 1.4.0"),
        "{failed}"
    );
}

#[test]
fn ops_03_a_final_release_asked_for_without_its_section_fails_the_run() {
    let releases = [v("1.4.0")];
    let subjects = owned(&["Release 1.5.0"]);
    let run = Run {
        version: Some("1.5.0"),
        ..asked(&releases, &subjects)
    };

    let failed = decision(&run).unwrap_err();

    assert!(failed.contains("no section for 1.5.0"), "{failed}");
    let with_section = Run {
        version: Some("1.4.0"),
        releases: &[],
        subjects: &owned(&["Release 1.4.0"]),
        ..asked(&[], &[])
    };
    assert_eq!(decision(&with_section), Ok(Decision::Release(v("1.4.0"))));
}

#[test]
fn ops_03_a_release_asked_for_without_a_half_of_the_key_fails_the_run() {
    let releases = [v("1.4.0-rc.1")];
    let subjects = owned(&["Release 1.4.0-rc.2"]);

    let no_public = Run {
        key: false,
        ..asked(&releases, &subjects)
    };
    assert!(
        decision(&no_public)
            .unwrap_err()
            .contains("just update-key")
    );
    let no_private = Run {
        private_key: false,
        ..asked(&releases, &subjects)
    };
    assert!(decision(&no_private).unwrap_err().contains(PRIVATE_KEY));
}

#[test]
fn ops_03_a_release_asked_for_with_a_public_half_that_an_installed_app_cant_read_fails_the_run() {
    let releases = [v("1.4.0-rc.1")];
    let asking = owned(&["Release 1.4.0-rc.2"]);
    let not_asking = owned(&["Another change"]);
    let why = "the public half of the key is no base64 of a text";

    let failed = decision(&Run {
        unread_key: Some(why),
        ..asked(&releases, &asking)
    })
    .unwrap_err();
    let not_asked = decision(&Run {
        unread_key: Some(why),
        ..asked(&releases, &not_asking)
    });

    assert!(
        failed.contains(why) && failed.contains("plugins.updater.pubkey"),
        "{failed}"
    );
    assert!(!failed.contains("Set the two again"), "{failed}");
    assert!(
        matches!(not_asked, Ok(Decision::Nothing(_))),
        "{not_asked:?}"
    );
}

#[test]
fn ops_03_a_release_asked_for_with_secrets_that_dont_fit_the_settings_key_fails_the_run() {
    let releases = [v("1.4.0-rc.1")];
    let asking = owned(&["Release 1.4.0-rc.2"]);
    let not_asking = owned(&["Another change"]);
    let why = "the password doesn't open the private half";

    let failed = decision(&Run {
        misfit: Some(why),
        ..asked(&releases, &asking)
    })
    .unwrap_err();
    let not_asked = decision(&Run {
        misfit: Some(why),
        ..asked(&releases, &not_asking)
    });

    assert!(
        failed.contains(why) && failed.contains("TAURI_SIGNING_PRIVATE_KEY_PASSWORD"),
        "{failed}"
    );
    assert!(failed.contains("docs/operations/updates.md"), "{failed}");
    assert!(
        matches!(not_asked, Ok(Decision::Nothing(_))),
        "{not_asked:?}"
    );
}

/// A directory with a package of each platform of [`PLATFORMS`], signed by `key` for `version`,
/// and the file that names each.
fn built(key: &SigningKey, version: &str) -> Tree {
    let files = Tree::empty();
    for platform in PLATFORMS {
        let file = format!("Product_{version}_{platform}.package");
        let bytes = format!("the package of {platform}");
        let named = json!({
            "platform": platform,
            "package": file,
            "signature": key.sign(bytes.as_bytes(), version),
        });
        files
            .write(&file, &bytes)
            .write(&format!("{platform}.json"), &named.to_string());
    }
    files
}

#[test]
fn ops_03_packages_of_every_system_signed_by_the_settings_key_pass_and_are_named() {
    let key = SigningKey::generate();
    let files = built(&key, "1.4.0");

    let packages = packages(files.root()).expect("the packages");

    assert_eq!(
        check(&packages, files.root(), &key.public(), "1.4.0"),
        Ok(())
    );
    let newest = newest(&packages, "1.4.0", "acme/notes", "v1.4.0");
    assert_eq!(newest["version"], "1.4.0");
    for platform in PLATFORMS {
        assert_eq!(
            newest["platforms"][platform]["url"],
            format!(
                "https://github.com/acme/notes/releases/download/v1.4.0/Product_1.4.0_{platform}.package"
            )
        );
        assert!(newest["platforms"][platform]["signature"].is_string());
    }
    assert_eq!(
        newest["platforms"].as_object().map(serde_json::Map::len),
        Some(4)
    );
}

#[test]
fn ops_03_a_release_with_a_system_missing_is_not_published() {
    let key = SigningKey::generate();
    let files = built(&key, "1.4.0");
    files.remove("darwin-x86_64.json");

    let packages = packages(files.root()).expect("the packages");
    let failed = check(&packages, files.root(), &key.public(), "1.4.0").unwrap_err();

    assert!(
        failed.contains("darwin-aarch64, linux-x86_64, windows-x86_64, and"),
        "{failed}"
    );
}

#[test]
fn ops_03_a_package_signed_by_another_key_than_the_settings_is_not_published() {
    let (key, other) = (SigningKey::generate(), SigningKey::generate());
    let files = built(&other, "1.4.0");

    let packages = packages(files.root()).expect("the packages");
    let failed = check(&packages, files.root(), &key.public(), "1.4.0").unwrap_err();

    assert!(failed.contains("nothing is published"), "{failed}");
}

#[test]
fn ops_03_a_signature_or_a_public_half_with_whitespace_around_it_is_not_published() {
    let key = SigningKey::generate();
    let files = built(&key, "1.4.0");
    let mut held =
        json_of(&files.root().join("linux-x86_64.json")).expect("the file that names the package");
    held["signature"] = json!(format!("{}\n", held["signature"].as_str().expect("a text")));
    files.write("linux-x86_64.json", &held.to_string());

    let padded = packages(files.root()).expect("the packages");
    let failed = check(&padded, files.root(), &key.public(), "1.4.0").unwrap_err();
    assert!(
        failed.contains("Product_1.4.0_linux-x86_64.package: the signature is no base64"),
        "{failed}"
    );

    let files = built(&key, "1.4.0");
    let signed = packages(files.root()).expect("the packages");
    let public = format!("{}\n", key.public());
    let failed = check(&signed, files.root(), &public, "1.4.0").unwrap_err();
    assert!(
        failed.contains("the public half of the key is no base64"),
        "{failed}"
    );
}

#[test]
fn ops_03_a_package_signed_for_another_version_or_missing_is_not_published() {
    let key = SigningKey::generate();
    let files = built(&key, "1.4.0");
    let packages = packages(files.root()).expect("the packages");

    assert!(check(&packages, files.root(), &key.public(), "1.4.1").is_err());

    files.remove("Product_1.4.0_linux-x86_64.package");
    assert!(check(&packages, files.root(), &key.public(), "1.4.0").is_err());
}

/// A value of the environment that is no Unicode.
fn no_unicode() -> OsString {
    #[cfg(unix)]
    {
        use std::os::unix::ffi::OsStringExt;
        OsString::from_vec(vec![b'a', 0xff])
    }
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStringExt;
        OsString::from_wide(&[u16::from(b'a'), 0xd800])
    }
}

#[test]
fn code_14_a_secret_that_is_no_unicode_fails_with_why_and_is_not_taken_as_none() {
    assert_eq!(
        held(PRIVATE_KEY, Some(no_unicode())),
        Err(format!(
            "{PRIVATE_KEY} holds a value that is no Unicode, which the task can't read"
        ))
    );
}

#[test]
fn code_14_a_password_that_is_no_unicode_fails_with_why() {
    assert_eq!(
        password_of(Some(no_unicode())),
        Err(format!(
            "{PASSWORD} holds a value that is no Unicode, which the task can't read"
        ))
    );
}

#[test]
fn ops_03_the_password_is_taken_as_the_secret_holds_it_and_is_empty_where_it_holds_none() {
    assert_eq!(password_of(None), Ok(String::new()));
    assert_eq!(
        password_of(Some(" a password\n".into())),
        Ok(" a password\n".to_owned())
    );
}

#[test]
fn ops_03_a_secret_that_is_unset_empty_or_white_space_holds_no_half_of_the_key() {
    assert_eq!(held(PRIVATE_KEY, Some(" \n".into())), Ok(None));
    assert_eq!(held(PRIVATE_KEY, Some(String::new().into())), Ok(None));
    assert_eq!(held(PRIVATE_KEY, None), Ok(None));
    assert_eq!(
        held(PRIVATE_KEY, Some("a key".into())),
        Ok(Some("a key".to_owned()))
    );
}

#[test]
fn code_14_the_release_job_keeps_what_its_outputs_hold_and_fails_where_it_cant_open_them() {
    let tree = Tree::empty();
    tree.write_bytes("held", b"earlier=\xff\n");
    let held = tree.root().join("held");
    let missing = tree.root().join("missing");

    add_output(&held, "1.4.0").expect("the line is added");
    add_output(&missing, "").expect("the file is made");

    assert_eq!(
        fs::read(&held).expect("the file is read"),
        b"earlier=\xff\nversion=1.4.0\n"
    );
    assert_eq!(
        fs::read_to_string(&missing).expect("the file is read"),
        "version=\n"
    );
    let failed = add_output(tree.root(), "1.4.0").unwrap_err();
    assert!(
        failed.starts_with(&format!("{}: ", tree.root().display())),
        "{failed}"
    );
}
