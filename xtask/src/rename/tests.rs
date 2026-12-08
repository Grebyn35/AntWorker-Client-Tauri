use super::*;
use crate::fixture::Tree;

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
    for address in [
        "https://updates.acme.example/notes/latest.json",
        "https://a",
    ] {
        assert_eq!(
            named("Acme", "com.acme.notes", address).map(|names| names.updates),
            Ok(address.to_owned())
        );
    }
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

/// The build's settings before the task, under a name and an identifier that are no product's.
const SETTINGS_TEXT: &str = r#"{
  "productName": "Old Product",
  "identifier": "example.old.product",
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

/// The tests' settings that go with [`SETTINGS_TEXT`].
const TEST_SETTINGS_TEXT: &str = "{\n  \"identifier\": \"example.old.product.test\"\n}\n";

/// A tree that holds the two files of settings, [`SETTINGS_TEXT`] and [`TEST_SETTINGS_TEXT`].
fn settings() -> Tree {
    let tree = Tree::empty();
    tree.write(SETTINGS, SETTINGS_TEXT)
        .write(TEST_SETTINGS, TEST_SETTINGS_TEXT);
    tree
}

fn acme() -> Names {
    named("Acme Notes", "com.acme.notes", "acme/notes-client").expect("the names are taken")
}

#[test]
fn ops_04_the_settings_take_the_three_names_and_lose_the_templates_key() {
    let settings = renamed(SETTINGS_TEXT, &acme()).expect("the settings are renamed");

    let expected = SETTINGS_TEXT
        .replace("\"Old Product\"", "\"Acme Notes\"")
        .replace("\"example.old.product\"", "\"com.acme.notes\"")
        .replace("owner/template", "acme/notes-client")
        .replace("\"dGhlIHRlbXBsYXRlJ3M=\"", "\"\"");
    assert_eq!(settings, expected);
    let read: serde_json::Value = serde_json::from_str(&settings).expect("the settings are JSON");
    assert_eq!(read["plugins"]["updater"]["pubkey"], "");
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
    let tree = settings();

    run(
        tree.root(),
        &arguments(&["Acme Notes", "com.acme.notes", "acme/notes-client"]),
    )
    .expect("the product is renamed");

    let settings = fs::read_to_string(tree.root().join(SETTINGS)).expect("the settings");
    assert!(settings.contains("\"identifier\": \"com.acme.notes\""));
    assert_eq!(
        fs::read_to_string(tree.root().join(TEST_SETTINGS)).expect("the tests' settings"),
        "{\n  \"identifier\": \"com.acme.notes.test\"\n}\n"
    );
    assert_eq!(
        walk::files(tree.root()).expect("the tree's files"),
        [SETTINGS, TEST_SETTINGS]
    );
}

#[test]
fn ops_04_a_refused_name_changes_no_file() {
    let tree = settings();
    // The tests' settings hold no identifier, so the task can't set it.
    tree.write(TEST_SETTINGS, "{}\n");

    assert!(
        run(
            tree.root(),
            &arguments(&["Acme", "com.acme.app", "acme/notes"])
        )
        .is_err()
    );
    assert!(
        run(
            tree.root(),
            &arguments(&["Acme", "com.acme.notes", "acme/notes"])
        )
        .is_err()
    );

    assert_eq!(
        fs::read_to_string(tree.root().join(SETTINGS)).expect("the settings"),
        SETTINGS_TEXT
    );
    assert_eq!(
        fs::read_to_string(tree.root().join(TEST_SETTINGS)).expect("the tests' settings"),
        "{}\n"
    );
}

/// Runs git with `arguments` in `tree`, which it must end well.
fn git(tree: &Tree, arguments: &[&str]) {
    let status = Command::new("git")
        .args([
            "-c",
            "user.name=A test",
            "-c",
            "user.email=test@example.com",
        ])
        .args(arguments)
        .current_dir(tree.root())
        .output()
        .expect("git runs")
        .status;
    assert!(status.success(), "git {arguments:?}");
}

/// A checkout of git at a new directory, with the two files of [`settings`], one commit, and
/// each of `tags` on it.
fn checkout(tags: &[&str]) -> Tree {
    let tree = settings();
    git(&tree, &["init", "--quiet"]);
    git(
        &tree,
        &[
            "commit",
            "--quiet",
            "--allow-empty",
            "--message",
            "A commit",
        ],
    );
    for tag in tags {
        git(&tree, &["tag", tag]);
    }
    tree
}

#[test]
fn ops_04_a_checkout_in_which_a_tag_names_a_release_is_not_renamed() {
    let acme = arguments(&["Acme Notes", "com.acme.notes", "acme/notes-client"]);
    for tags in [&["v0.1.0-rc.1"][..], &["vendor", "v1.4.0"][..]] {
        let tree = checkout(tags);

        let refused = run(tree.root(), &acme).unwrap_err();

        assert!(refused.contains("has released v"), "{refused}");
        assert_eq!(
            fs::read_to_string(tree.root().join(SETTINGS)).expect("the settings"),
            SETTINGS_TEXT
        );
    }
}

#[test]
fn ops_04_a_checkout_whose_tags_name_no_release_is_renamed() {
    let acme = arguments(&["Acme Notes", "com.acme.notes", "acme/notes-client"]);
    for tags in [&[][..], &["vendor", "v2"][..]] {
        let tree = checkout(tags);

        run(tree.root(), &acme).expect("the product is renamed");

        let settings = fs::read_to_string(tree.root().join(SETTINGS)).expect("the settings");
        assert!(settings.contains("\"productName\": \"Acme Notes\""));
    }
}

#[test]
fn ops_04_a_checkout_with_no_commit_yet_is_renamed() {
    let tree = settings();
    git(&tree, &["init", "--quiet"]);

    run(
        tree.root(),
        &arguments(&["Acme Notes", "com.acme.notes", "acme/notes-client"]),
    )
    .expect("the product is renamed");

    let settings = fs::read_to_string(tree.root().join(SETTINGS)).expect("the settings");
    assert!(settings.contains("\"productName\": \"Acme Notes\""));
}
