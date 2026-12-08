use super::version::v;
use super::*;

/// The shell's manifest, as the repository names it: a test that read the code's constant would
/// pass where that is wrong (TEST-06).
const MANIFEST: &str = "src-tauri/Cargo.toml";

/// The lock file of the crates, as the repository names it: a test that read the code's constant
/// would pass where that is wrong (TEST-06).
const LOCK: &str = "Cargo.lock";

/// The build's settings, as the repository names them: a test that read the code's constant would
/// pass where that is wrong (TEST-06).
const SETTINGS: &str = "src-tauri/tauri.conf.json";

/// A repository that can release: `main` checked out, nothing to commit, level with GitHub's,
/// two commits after its latest release, 1.4.0, with a key.
fn ready() -> State {
    State {
        changed: Vec::new(),
        branch: "main".to_owned(),
        behind: 0,
        ahead: 0,
        releases: vec![v("1.3.0"), v("1.4.0"), v("1.4.0-rc.1")],
        current: v("1.4.0"),
        pending: false,
        commits_since_latest: Some(2),
        key: true,
    }
}

#[test]
fn ops_03_a_repository_that_can_release_is_refused_nothing() {
    for version in ["1.4.1", "1.5.0", "2.0.0", "1.5.0-rc.1"] {
        assert_eq!(refusal(&ready(), v(version)), None, "{version}");
    }
}

#[test]
fn ops_03_a_change_that_is_not_committed_refuses_the_release() {
    let state = State {
        changed: vec!["src/main.ts".to_owned(), "notes.txt".to_owned()],
        ..ready()
    };
    let refused = refusal(&state, v("1.4.1")).expect("a refusal");
    assert!(refused.contains("src/main.ts, notes.txt"), "{refused}");
}

#[test]
fn ops_03_another_branch_than_main_refuses_the_release() {
    let state = State {
        branch: "fix".to_owned(),
        ..ready()
    };
    let refused = refusal(&state, v("1.4.1")).expect("a refusal");
    assert!(refused.contains("git switch main"), "{refused}");
}

#[test]
fn ops_03_commits_that_only_githubs_main_holds_refuse_the_release() {
    let state = State {
        behind: 1,
        ..ready()
    };
    let refused = refusal(&state, v("1.4.1")).expect("a refusal");
    assert!(refused.contains("git pull"), "{refused}");
    let ahead = State {
        ahead: 3,
        ..ready()
    };
    assert_eq!(refusal(&ahead, v("1.4.1")), None);
}

#[test]
fn ops_03_a_version_that_is_released_or_comes_before_the_latest_is_refused() {
    let released = refusal(&ready(), v("1.4.0")).expect("a refusal");
    assert!(released.contains("released already"), "{released}");
    assert!(released.contains("just release 1.4.1"), "{released}");
    for earlier in ["1.3.1", "1.4.0-rc.2", "0.9.0"] {
        let refused = refusal(&ready(), v(earlier)).expect("a refusal");
        assert!(
            refused.contains("comes before the latest release, 1.4.0"),
            "{refused}"
        );
    }
}

#[test]
fn ops_03_the_first_release_can_be_any_version() {
    let state = State {
        releases: Vec::new(),
        commits_since_latest: None,
        ..ready()
    };
    for version in ["0.1.0-rc.1", "0.1.0", "1.4.0", "3.0.0"] {
        assert_eq!(refusal(&state, v(version)), None, "{version}");
    }
}

#[test]
fn ops_03_nothing_changed_since_the_latest_release_refuses_the_release() {
    let state = State {
        commits_since_latest: Some(0),
        ..ready()
    };
    assert_eq!(
        refusal(&state, v("1.4.1")).as_deref(),
        Some("Nothing has changed since v1.4.0.")
    );
}

#[test]
fn ops_03_a_version_that_main_asks_for_already_is_not_asked_for_again() {
    let state = State {
        current: v("1.4.1"),
        pending: true,
        ..ready()
    };
    let refused = refusal(&state, v("1.4.1")).expect("a refusal");
    assert!(refused.contains("asks for 1.4.1 already"), "{refused}");
    assert_eq!(refusal(&state, v("1.4.2")), None);
    let held_only = State {
        current: v("1.4.1"),
        pending: false,
        ..ready()
    };
    assert_eq!(refusal(&held_only, v("1.4.1")), None);
}

#[test]
fn ops_03_settings_with_no_public_half_of_the_key_refuse_the_release() {
    let state = State {
        key: false,
        ..ready()
    };
    let refused = refusal(&state, v("1.4.1")).expect("a refusal");
    assert!(refused.contains("just update-key"), "{refused}");
}

#[test]
fn ops_03_the_settings_hold_a_key_where_the_public_half_is_a_text_with_something_in_it() {
    let with = |key: &str| format!(r#"{{ "plugins": {{ "updater": {{ "pubkey": {key} }} }} }}"#);
    assert_eq!(holds_key(&with(r#""dW50cnVzdGVk""#)), Ok(true));
    for none in [r#""""#, r#""  ""#, "null", "7", r#"["dW50cnVzdGVk"]"#] {
        assert_eq!(holds_key(&with(none)), Ok(false), "{none}");
    }
    assert_eq!(holds_key(r#"{ "plugins": {} }"#), Ok(false));
}

#[test]
fn code_14_settings_that_are_no_json_fail_just_release_with_why() {
    let failed = holds_key("no settings").unwrap_err();

    assert!(
        failed.starts_with(&format!("{SETTINGS}: ")) && failed.ends_with("at line 1 column 2"),
        "{failed}"
    );
}

#[test]
fn ops_03_a_commit_asks_for_a_release_by_its_whole_subject() {
    assert!(asks_for("Release 1.4.0", v("1.4.0")));
    assert!(asks_for("Release 1.4.0 (#12)", v("1.4.0")));
    assert!(asks_for("Release 1.4.0-rc.2", v("1.4.0-rc.2")));
    for other in [
        "Release 1.4.0-rc.2",
        "Release 1.4.01",
        "Release 1.4.0 (#)",
        "Release 1.4.0 (#12) again",
        "Release 1.4.0 (12)",
        "release 1.4.0",
        "Revert \"Release 1.4.0\"",
        "Release 1.4.1",
    ] {
        assert!(!asks_for(other, v("1.4.0")), "{other}");
    }
}

#[test]
fn ops_03_without_a_version_the_task_shows_what_can_come_next() {
    let shown = overview(&ready());
    assert!(shown.contains("The latest release is 1.4.0"), "{shown}");
    assert!(shown.contains("2 commits since"), "{shown}");
    assert!(shown.contains("`just release 1.4.1`, `just release 1.5.0` or `just release 2.0.0`"));

    let after_a_prerelease = State {
        releases: vec![v("1.5.0-rc.1")],
        commits_since_latest: Some(1),
        ..ready()
    };
    let shown = overview(&after_a_prerelease);
    assert!(shown.contains("a commit since"), "{shown}");
    assert!(shown.contains("`just release 1.5.0-rc.2`"), "{shown}");

    let first = State {
        releases: Vec::new(),
        commits_since_latest: None,
        ..ready()
    };
    assert!(overview(&first).contains("No release exists yet"));

    let pending = State {
        current: v("1.4.1"),
        pending: true,
        ..ready()
    };
    assert!(overview(&pending).contains("asks for the release of 1.4.1 already"));

    let nothing = State {
        commits_since_latest: Some(0),
        ..ready()
    };
    assert_eq!(
        overview(&nothing),
        "Nothing has changed since v1.4.0, the latest release."
    );
}

const MANIFEST_TEXT: &str = "[workspace]\nversion = \"9.9.9\"\n\n[package]\nname = \"client\"\nversion = \"0.1.0-rc.1\"\nedition.workspace = true\n\n[dependencies]\nversion = \"7.7.7\"\n";

const LOCK_TEXT: &str = "[[package]]\nname = \"cfg-if\"\nversion = \"1.0.4\"\n\n[[package]]\nname = \"client\"\nversion = \"0.1.0-rc.1\"\ndependencies = [\n \"serde\",\n]\n\n[[package]]\nname = \"client-of-another\"\nversion = \"0.1.0-rc.1\"\n";

#[test]
fn ops_03_the_version_is_read_from_the_manifests_package_alone() {
    assert_eq!(manifest_version(MANIFEST_TEXT), Some("0.1.0-rc.1"));
    assert_eq!(
        manifest_version("[package]\nname = \"client\"\n\n[dependencies]\nversion = \"7.7.7\"\n"),
        None
    );
    assert_eq!(manifest_version("version = \"1.0.0\"\n"), None);
    assert_eq!(
        manifest_version(&MANIFEST_TEXT.replace('\n', "\r\n")),
        Some("0.1.0-rc.1")
    );
}

#[test]
fn ops_03_a_release_sets_the_version_of_the_app_and_of_nothing_else() {
    let manifest = with_version(MANIFEST, MANIFEST_TEXT, v("0.1.0")).expect("a manifest");
    assert_eq!(
        manifest,
        MANIFEST_TEXT.replace("version = \"0.1.0-rc.1\"", "version = \"0.1.0\"")
    );
    assert!(manifest.contains("version = \"9.9.9\"") && manifest.contains("version = \"7.7.7\""));

    let lock = with_version(LOCK, LOCK_TEXT, v("0.1.0")).expect("a lock file");
    assert_eq!(
        lock,
        LOCK_TEXT.replacen(
            "name = \"client\"\nversion = \"0.1.0-rc.1\"",
            "name = \"client\"\nversion = \"0.1.0\"",
            1
        )
    );
    assert!(lock.contains("name = \"client-of-another\"\nversion = \"0.1.0-rc.1\""));
}

#[test]
fn ops_03_a_file_with_carriage_returns_keeps_them() {
    let manifest = MANIFEST_TEXT.replace('\n', "\r\n");
    let written = with_version(MANIFEST, &manifest, v("2.0.0")).expect("a manifest");
    assert_eq!(
        written,
        manifest.replace("version = \"0.1.0-rc.1\"", "version = \"2.0.0\"")
    );
}

#[test]
fn ops_03_a_file_that_holds_no_version_of_the_app_is_not_written() {
    assert!(
        with_version(
            MANIFEST,
            "[dependencies]\nversion = \"1.0.0\"\n",
            v("1.0.0")
        )
        .is_err()
    );
    assert!(with_version(LOCK, "name = \"client\"\nchecksum = \"00\"\n", v("1.0.0")).is_err());
}
