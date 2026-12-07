use super::*;

fn arguments(arguments: &[&str]) -> Vec<String> {
    arguments
        .iter()
        .map(|argument| (*argument).to_owned())
        .collect()
}

fn named(name: &str, identifier: &str, updates: &str) -> Result<Names, String> {
    names(&arguments(&[name, identifier, updates]))
}

#[test]
fn ops_04_a_name_an_identifier_and_a_repository_are_taken() {
    assert_eq!(
        named("Acme Notes", "com.acme.notes", "acme/notes-client"),
        Ok(Names {
            name: "Acme Notes".to_owned(),
            identifier: "com.acme.notes".to_owned(),
            updates: "https://github.com/acme/notes-client/releases/latest/download/latest.json"
                .to_owned(),
        })
    );
    for name in ["A", "Acme", "Acme-Notes 2", "a1 b2 c3", &"N".repeat(40)] {
        assert!(
            named(name, "com.acme.notes", "acme/notes").is_ok(),
            "{name}"
        );
    }
    for identifier in ["acme.notes", "com.Acme-Inc.notes2", "a.b.c.d"] {
        assert!(
            named("Acme", identifier, "acme/notes").is_ok(),
            "{identifier}"
        );
    }
}

#[test]
fn ops_04_an_address_over_https_is_taken_as_the_place_of_the_updates() {
    let address = "https://updates.acme.example/notes/latest.json";

    assert_eq!(
        named("Acme", "com.acme.notes", address).map(|names| names.updates),
        Ok(address.to_owned())
    );
}

#[test]
fn ops_04_a_name_of_another_form_is_refused() {
    for name in [
        "",
        " Acme",
        "Acme ",
        "Acme  Notes",
        "Acme - Notes",
        "-Acme",
        "2 Acme",
        "Acme/Notes",
        "Acme: Notes",
        "Acme \"Notes\"",
        "Åcme",
        "Acme.Notes",
        &"N".repeat(41),
    ] {
        assert!(
            named(name, "com.acme.notes", "acme/notes").is_err(),
            "{name}"
        );
    }
}

#[test]
fn ops_04_an_identifier_of_another_form_is_refused() {
    for identifier in [
        "",
        "notes",
        "com..notes",
        ".com.acme",
        "com.acme.",
        "com.2acme.notes",
        "com.acme_notes",
        "com.acme notes",
        "com.acme.-notes",
        "com.acme--inc.notes",
        "com.acme.app",
        "com.tauri.dev",
        "com.acme.nötes",
        "com.acme.\"notes",
    ] {
        assert!(
            named("Acme", identifier, "acme/notes").is_err(),
            "{identifier}"
        );
    }
}

#[test]
fn ops_04_a_place_of_the_updates_of_another_form_is_refused() {
    for updates in [
        "",
        "acme",
        "acme/",
        "/notes",
        "acme/notes/more",
        "acme notes/x",
        "acme/no\"tes",
        "http://updates.acme.example/latest.json",
        "https://",
        "https://a.example/\"x",
        "https://a.example/a b",
        "https://a.example/a\\b",
        "ftp://a.example/latest.json",
    ] {
        assert!(
            named("Acme", "com.acme.notes", updates).is_err(),
            "{updates}"
        );
    }
}

#[test]
fn ops_04_other_than_three_arguments_are_refused() {
    assert!(names(&arguments(&[])).is_err());
    assert!(names(&arguments(&["Acme", "com.acme.notes"])).is_err());
    assert!(
        names(&arguments(&[
            "Acme",
            "com.acme.notes",
            "acme/notes",
            "more"
        ]))
        .is_err()
    );
}

const SETTINGS_TEXT: &str = r#"{
  "productName": "AntWorker",
  "identifier": "com.antworker.client",
  "bundle": {
    "icon": ["icons/32x32.png", "icons/icon.ico"]
  },
  "plugins": {
    "updater": {
      "endpoints": ["https://github.com/owner/template/releases/latest/download/latest.json"],
      "pubkey": "dGhlIHRlbXBsYXRlJ3M=",
      "requireSignedVersion": true
    }
  }
}
"#;

fn acme() -> Names {
    named("Acme Notes", "com.acme.notes", "acme/notes-client").expect("the names are taken")
}

#[test]
fn ops_04_the_settings_take_the_three_names_and_lose_the_templates_key() {
    let settings = renamed(SETTINGS_TEXT, &acme()).expect("the settings are renamed");

    let expected = SETTINGS_TEXT
        .replace("\"AntWorker\"", "\"Acme Notes\"")
        .replace("\"com.antworker.client\"", "\"com.acme.notes\"")
        .replace("owner/template", "acme/notes-client")
        .replace("\"dGhlIHRlbXBsYXRlJ3M=\"", "\"\"");
    assert_eq!(settings, expected);
    let read: serde_json::Value = serde_json::from_str(&settings).expect("the settings are JSON");
    assert_eq!(read["plugins"]["updater"]["pubkey"], "");
    assert_eq!(
        renamed(&settings, &acme()).as_deref(),
        Ok(settings.as_str()),
        "a second run with the same names changes nothing"
    );
}

#[test]
fn ops_04_settings_that_hold_a_name_twice_or_not_at_all_are_not_changed() {
    let twice = SETTINGS_TEXT.replace(
        "\"bundle\": {",
        "\"bundle\": {\n    \"identifier\": \"com.other\",",
    );
    assert!(renamed(&twice, &acme()).unwrap_err().contains("2 times"));
    for key in ["productName", "identifier", "pubkey"] {
        let without = SETTINGS_TEXT.replace(&format!("\"{key}\": \""), &format!("\"{key}\":\""));
        assert!(
            renamed(&without, &acme()).unwrap_err().contains("0 times"),
            "{key}"
        );
    }
}

#[test]
fn ops_04_settings_with_two_addresses_of_updates_or_none_are_not_changed() {
    let two = SETTINGS_TEXT.replace(
        "latest.json\"]",
        "latest.json\", \"https://b.example/latest.json\"]",
    );
    assert!(renamed(&two, &acme()).is_err());
    let none = SETTINGS_TEXT.replace(
        "[\"https://github.com/owner/template/releases/latest/download/latest.json\"]",
        "[]",
    );
    assert!(renamed(&none, &acme()).is_err());
}

#[test]
fn ops_04_the_task_writes_both_files_of_settings_and_no_other() {
    let root = tempfile::tempdir().expect("a temporary directory");
    let write = |path: &str, text: &str| {
        let file = root.path().join(path);
        fs::create_dir_all(file.parent().expect("a file is in a directory")).expect("a directory");
        fs::write(file, text).expect("a file");
    };
    write(SETTINGS, SETTINGS_TEXT);
    write(
        TEST_SETTINGS,
        "{\n  \"identifier\": \"com.antworker.client.test\"\n}\n",
    );

    run(
        root.path(),
        &arguments(&["Acme Notes", "com.acme.notes", "acme/notes-client"]),
    )
    .expect("the product is renamed");

    let settings = fs::read_to_string(root.path().join(SETTINGS)).expect("the settings");
    assert!(settings.contains("\"identifier\": \"com.acme.notes\""));
    assert_eq!(
        fs::read_to_string(root.path().join(TEST_SETTINGS)).expect("the tests' settings"),
        "{\n  \"identifier\": \"com.acme.notes.test\"\n}\n"
    );
}

#[test]
fn ops_04_a_refused_name_changes_no_file() {
    let root = tempfile::tempdir().expect("a temporary directory");
    fs::create_dir_all(root.path().join("src-tauri")).expect("a directory");
    fs::create_dir_all(root.path().join("tests/app")).expect("a directory");
    fs::write(root.path().join(SETTINGS), SETTINGS_TEXT).expect("a file");
    // The tests' settings hold no identifier, so the task can't set it.
    fs::write(root.path().join(TEST_SETTINGS), "{}\n").expect("a file");

    assert!(
        run(
            root.path(),
            &arguments(&["Acme", "com.acme.app", "acme/notes"])
        )
        .is_err()
    );
    assert!(
        run(
            root.path(),
            &arguments(&["Acme", "com.acme.notes", "acme/notes"])
        )
        .is_err()
    );

    assert_eq!(
        fs::read_to_string(root.path().join(SETTINGS)).expect("the settings"),
        SETTINGS_TEXT
    );
}

/// A checkout of git at a new directory, with the two files of settings, one commit, and each of
/// `tags` on it.
fn checkout(tags: &[&str]) -> tempfile::TempDir {
    let root = tempfile::tempdir().expect("a temporary directory");
    fs::create_dir_all(root.path().join("src-tauri")).expect("a directory");
    fs::create_dir_all(root.path().join("tests/app")).expect("a directory");
    fs::write(root.path().join(SETTINGS), SETTINGS_TEXT).expect("a file");
    fs::write(
        root.path().join(TEST_SETTINGS),
        "{\n  \"identifier\": \"com.antworker.client.test\"\n}\n",
    )
    .expect("a file");
    let git = |arguments: &[&str]| {
        let status = Command::new("git")
            .args([
                "-c",
                "user.name=A test",
                "-c",
                "user.email=test@example.com",
            ])
            .args(arguments)
            .current_dir(root.path())
            .output()
            .expect("git runs")
            .status;
        assert!(status.success(), "git {arguments:?}");
    };
    git(&["init", "--quiet"]);
    git(&[
        "commit",
        "--quiet",
        "--allow-empty",
        "--message",
        "A commit",
    ]);
    for tag in tags {
        git(&["tag", tag]);
    }
    root
}

#[test]
fn ops_04_a_checkout_in_which_a_tag_names_a_release_is_not_renamed() {
    let acme = arguments(&["Acme Notes", "com.acme.notes", "acme/notes-client"]);
    for tags in [&["v0.1.0-rc.1"][..], &["vendor", "v1.4.0"][..]] {
        let root = checkout(tags);

        let refused = run(root.path(), &acme).unwrap_err();

        assert!(refused.contains("has released v"), "{refused}");
        assert_eq!(
            fs::read_to_string(root.path().join(SETTINGS)).expect("the settings"),
            SETTINGS_TEXT
        );
    }
}

#[test]
fn ops_04_a_checkout_whose_tags_name_no_release_is_renamed() {
    let acme = arguments(&["Acme Notes", "com.acme.notes", "acme/notes-client"]);
    for tags in [&[][..], &["vendor", "v2"][..]] {
        let root = checkout(tags);

        run(root.path(), &acme).expect("the product is renamed");

        let settings = fs::read_to_string(root.path().join(SETTINGS)).expect("the settings");
        assert!(settings.contains("\"productName\": \"Acme Notes\""));
    }
}
