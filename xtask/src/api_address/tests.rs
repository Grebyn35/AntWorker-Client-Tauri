use super::*;
use crate::fixture::{Tree, owned};
use crate::walk;

/// The build's settings.
const BUILD_SETTINGS: &str = "src-tauri/tauri.conf.json";

/// The settings of an installer's build.
const INSTALLER_SETTINGS: &str = "src-tauri/tauri.bundle.conf.json";

/// Settings of an installer's build as the template holds them.
const INSTALLER_TEXT: &str = r#"{
  "plugins": {
    "shell": {
      "api": "https://api.example.old"
    }
  },
  "bundle": {
    "resources": {
      "../target/notices/": "licenses/"
    }
  }
}
"#;

/// The build's settings, with the address of a development build.
const BUILD_TEXT: &str = r#"{
  "plugins": {
    "shell": {
      "api": "http://127.0.0.1:8080"
    }
  }
}
"#;

/// A tree that holds the two files of settings, [`BUILD_TEXT`] and [`INSTALLER_TEXT`].
fn settings() -> Tree {
    let tree = Tree::empty();
    tree.write(BUILD_SETTINGS, BUILD_TEXT)
        .write(INSTALLER_SETTINGS, INSTALLER_TEXT);
    tree
}

fn taken(text: &str) -> Result<String, String> {
    address(&owned(&[text])).map(String::from)
}

#[test]
fn ops_08_an_address_over_https_is_taken_in_the_form_in_which_the_app_reads_it() {
    for (text, read) in [
        ("https://api.acme.example", "https://api.acme.example/"),
        ("https://api.acme.example/", "https://api.acme.example/"),
        ("https://acme.example/api", "https://acme.example/api"),
        (
            "https://api.acme.example:8443",
            "https://api.acme.example:8443/",
        ),
        (
            "HTTPS://API.Acme.example:443/a/../b",
            "https://api.acme.example/b",
        ),
        ("https://bücher.example", "https://xn--bcher-kva.example/"),
        ("https://127.0.0.1", "https://127.0.0.1/"),
    ] {
        assert_eq!(taken(text), Ok(read.to_owned()), "{text}");
    }
}

#[test]
fn ops_08_an_address_of_another_form_is_refused() {
    let relative = "relative URL without a base";
    let scheme = "it is not https://";
    let credential = "it holds a user name or a password";
    let query = "it holds a query or a fragment";
    let letter = "it holds a `\"`, a `\\`, a space or a control character";
    for (text, why) in [
        ("", relative),
        ("api.acme.example", relative),
        ("https://", "empty host"),
        ("https://acme.example:65536", "invalid port number"),
        ("http://api.acme.example", scheme),
        ("http://127.0.0.1:8080", scheme),
        ("ftp://acme.example", scheme),
        ("https://user@acme.example", credential),
        ("https://:password@acme.example", credential),
        ("https://user:password@acme.example", credential),
        ("https://acme.example/?", query),
        ("https://acme.example/?key=value", query),
        ("https://acme.example/#", query),
        ("https://acme.example/#part", query),
        ("https://ac\"me.example", letter),
        ("https://acme.example\\api", letter),
        (" https://acme.example", letter),
        ("https://acme.example/ api", letter),
        ("https://acme.example\n", letter),
        ("https://acme.example/\u{7}", letter),
    ] {
        let refused = taken(text).unwrap_err();
        assert!(
            refused.starts_with(&format!(
                "`{text}` is no address of an API that the task takes: {why}"
            )),
            "{text}: {refused}"
        );
    }
}

#[test]
fn ops_08_other_than_one_argument_is_refused() {
    for arguments in [
        &[][..],
        &["https://api.acme.example", "https://api.acme.example"][..],
    ] {
        let refused = address(&owned(arguments)).unwrap_err();
        assert!(
            refused.starts_with("just api-address takes the address"),
            "{refused}"
        );
    }
}

fn acme() -> Url {
    address(&owned(&["https://api.acme.example"])).expect("the address is taken")
}

#[test]
fn ops_08_the_settings_take_the_address_and_keep_the_rest() {
    assert_eq!(
        with_address(INSTALLER_TEXT, &acme()),
        Ok(INSTALLER_TEXT.replace("https://api.example.old", "https://api.acme.example/"))
    );
}

#[test]
fn ops_08_settings_that_hold_the_address_twice_elsewhere_or_not_at_all_are_not_changed() {
    let twice = INSTALLER_TEXT.replace(
        "\"bundle\": {",
        "\"other\": { \"api\": \"https://b.example\" },\n  \"bundle\": {",
    );
    let elsewhere = INSTALLER_TEXT.replace("\"shell\"", "\"other\"");
    let none = INSTALLER_TEXT.replace("\"api\": \"https://api.example.old\"", "\"api\": null");
    for settings in [twice, elsewhere, none] {
        assert!(with_address(&settings, &acme()).is_err(), "{settings}");
    }
}

#[test]
fn ops_08_the_task_writes_the_installers_settings_and_no_other_file() {
    let tree = settings();

    run(tree.root(), &owned(&["https://api.acme.example"])).expect("the address is set");

    assert_eq!(
        fs::read_to_string(tree.root().join(INSTALLER_SETTINGS)).expect("the settings"),
        INSTALLER_TEXT.replace("https://api.example.old", "https://api.acme.example/")
    );
    assert_eq!(
        fs::read_to_string(tree.root().join(BUILD_SETTINGS)).expect("the build's settings"),
        BUILD_TEXT
    );
    assert_eq!(
        walk::files(tree.root()).expect("the tree's files"),
        [INSTALLER_SETTINGS, BUILD_SETTINGS]
    );
}

#[test]
fn ops_08_a_refused_address_changes_no_file() {
    let tree = settings();

    assert!(run(tree.root(), &owned(&["http://api.acme.example"])).is_err());
    tree.replace(INSTALLER_SETTINGS, "\"shell\"", "\"other\"");
    assert!(run(tree.root(), &owned(&["https://api.acme.example"])).is_err());

    assert_eq!(
        fs::read_to_string(tree.root().join(INSTALLER_SETTINGS)).expect("the settings"),
        INSTALLER_TEXT.replace("\"shell\"", "\"other\"")
    );
    assert_eq!(
        fs::read_to_string(tree.root().join(BUILD_SETTINGS)).expect("the build's settings"),
        BUILD_TEXT
    );
}

#[test]
fn ops_08_a_checkout_in_which_a_tag_names_a_release_takes_an_address() {
    let tree = settings();
    tree.git(&["init", "--quiet"])
        .git(&[
            "commit",
            "--quiet",
            "--allow-empty",
            "--message",
            "A commit",
        ])
        .git(&["tag", "v1.4.0"]);

    run(tree.root(), &owned(&["https://api.acme.example"])).expect("the address is set");

    let settings = fs::read_to_string(tree.root().join(INSTALLER_SETTINGS)).expect("the settings");
    assert!(settings.contains("\"api\": \"https://api.acme.example/\""));
}

#[test]
fn code_14_settings_that_are_no_json_or_that_cant_be_read_fail_the_task_and_change_nothing() {
    let cut = INSTALLER_TEXT.trim_end().trim_end_matches('}');
    let not_unicode: Vec<u8> = [INSTALLER_TEXT.as_bytes(), &[0xff]].concat();
    let tree = settings();

    tree.write(INSTALLER_SETTINGS, cut);
    let no_json = run(tree.root(), &owned(&["https://api.acme.example"])).unwrap_err();
    let kept_cut = fs::read_to_string(tree.root().join(INSTALLER_SETTINGS)).expect("the settings");
    tree.write_bytes(INSTALLER_SETTINGS, &not_unicode);
    let unread = run(tree.root(), &owned(&["https://api.acme.example"])).unwrap_err();

    assert!(
        no_json.starts_with(&format!("{INSTALLER_SETTINGS}: EOF while parsing")),
        "{no_json}"
    );
    assert_eq!(kept_cut, cut);
    assert_eq!(
        unread,
        format!(
            "{}: {}",
            tree.root().join(INSTALLER_SETTINGS).display(),
            tree.text_error(INSTALLER_SETTINGS)
        )
    );
    assert_eq!(
        fs::read(tree.root().join(INSTALLER_SETTINGS)).expect("the settings"),
        not_unicode
    );
}

#[test]
fn code_14_settings_that_cant_be_written_fail_the_task_and_keep_what_they_held() {
    let tree = settings();
    let path = tree.root().join(INSTALLER_SETTINGS);
    let set_read_only = |read_only: bool| {
        let mut permissions = fs::metadata(&path).expect("the settings").permissions();
        permissions.set_readonly(read_only);
        fs::set_permissions(&path, permissions).expect("the settings' permissions are set");
    };
    set_read_only(true);

    let refused = run(tree.root(), &owned(&["https://api.acme.example"])).unwrap_err();
    let why = tree.write_error(INSTALLER_SETTINGS);
    let kept = fs::read_to_string(&path).expect("the settings");
    set_read_only(false);

    assert_eq!(refused, format!("{INSTALLER_SETTINGS}: {why}"));
    assert_eq!(kept, INSTALLER_TEXT);
}
