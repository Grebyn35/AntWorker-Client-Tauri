use std::cell::RefCell;

use super::*;

#[test]
fn ops_05_a_file_for_the_private_half_inside_the_repository_is_refused() {
    let root = tempfile::tempdir().expect("a temporary directory");

    fs::create_dir(root.path().join("keys")).expect("a directory");

    assert!(outside(root.path(), &root.path().join("keys").join("updates.key")).is_err());
    assert!(outside(root.path(), &root.path().join("updates.key")).is_err());
}

#[test]
fn ops_05_a_path_that_leads_back_into_the_repository_is_refused() {
    let root = tempfile::tempdir().expect("a temporary directory");
    let elsewhere = tempfile::tempdir().expect("a temporary directory");
    let name = root.path().file_name().expect("the directory has a name");
    let back = elsewhere.path().join("..").join(name).join("updates.key");

    assert!(outside(root.path(), &back).is_err());
}

#[test]
fn ops_05_a_file_for_the_private_half_outside_the_repository_is_taken() {
    let root = tempfile::tempdir().expect("a temporary directory");
    let elsewhere = tempfile::tempdir().expect("a temporary directory");
    let file = elsewhere.path().join("updates.key");

    assert_eq!(outside(root.path(), &file), Ok(file));
}

const PUBLIC: &str = "dGhlIHB1YmxpYyBoYWxm";

fn settings(public: &str) -> String {
    format!(
        r#"{{ "identifier": "com.acme.notes", "plugins": {{ "updater": {{ "pubkey": "{public}" }} }} }}"#
    )
}

fn arguments(arguments: &[&str]) -> Vec<String> {
    arguments
        .iter()
        .map(|argument| (*argument).to_owned())
        .collect()
}

#[test]
fn ops_05_with_no_file_named_the_private_half_goes_to_the_home_directory_under_the_identifier() {
    let home = Path::new("/home/ada");

    assert_eq!(
        file_named("update-key", &[], &settings(""), Some(home)),
        Ok(home.join("com.acme.notes-updates.key"))
    );
}

#[test]
fn ops_05_a_file_that_is_named_is_the_one_taken() {
    let named = arguments(&["/keys/notes.key"]);

    assert_eq!(
        file_named(
            "update-key",
            &named,
            &settings(""),
            Some(Path::new("/home/ada"))
        ),
        Ok(PathBuf::from("/keys/notes.key"))
    );
    assert_eq!(
        file_named("update-key", &named, "no settings", None),
        Ok(PathBuf::from("/keys/notes.key"))
    );
}

#[test]
fn ops_05_no_home_directory_or_no_identifier_asks_for_a_file_and_two_files_are_refused() {
    let home = Path::new("/home/ada");

    assert!(file_named("update-key", &[], &settings(""), None).is_err());
    assert!(file_named("update-key", &[], "{}", Some(home)).is_err());
    assert!(file_named("update-key", &[], "no settings", Some(home)).is_err());
    let two = arguments(&["a.key", "b.key"]);
    assert!(file_named("update-key", &two, &settings(""), Some(home)).is_err());
}

/// A stand-in for GitHub's command line, which keeps what it was asked to set.
struct Stand {
    signed_in: bool,
    /// The secret that it fails to set, where there is one.
    fails: Option<&'static str>,
    asked: RefCell<Vec<(String, Option<PathBuf>)>>,
}

impl Stand {
    fn new(signed_in: bool, fails: Option<&'static str>) -> Self {
        Self {
            signed_in,
            fails,
            asked: RefCell::new(Vec::new()),
        }
    }
}

impl Hub for Stand {
    fn signed_in(&self) -> bool {
        self.signed_in
    }

    fn set_secret(&self, name: &str, file: Option<&Path>) -> Result<(), String> {
        self.asked
            .borrow_mut()
            .push((name.to_owned(), file.map(Path::to_path_buf)));
        if self.fails == Some(name) {
            Err("refused".to_owned())
        } else {
            Ok(())
        }
    }
}

fn said(hub: &Stand, file: &Path) -> (bool, Vec<String>) {
    let mut lines = Vec::new();
    let set = set_secrets(hub, file, &mut |line| lines.push(line));
    (set, lines)
}

#[test]
fn ops_05_the_private_half_is_set_from_the_file_and_then_the_password_from_what_is_typed() {
    let hub = Stand::new(true, None);
    let file = Path::new("/home/ada/com.acme.notes-updates.key");

    let (set, lines) = said(&hub, file);

    assert!(set);
    assert_eq!(
        *hub.asked.borrow(),
        vec![
            (KEY_SECRET.to_owned(), Some(file.to_path_buf())),
            (PASSWORD_SECRET.to_owned(), None),
        ]
    );
    let asks = lines
        .iter()
        .position(|line| line.contains("now asks for the key's password"))
        .expect("the person is told before they are asked");
    assert_eq!(lines.len(), asks + 2, "{lines:?}");
}

#[test]
fn ops_05_without_the_command_line_signed_in_nothing_is_set_and_both_ways_are_said() {
    let hub = Stand::new(false, None);

    let (set, lines) = said(&hub, Path::new("/keys/notes.key"));

    assert!(!set);
    assert!(hub.asked.borrow().is_empty());
    let all = lines.join("\n");
    assert!(all.contains("just update-secrets"), "{all}");
    assert!(
        all.contains("/keys/notes.key") && all.contains(PASSWORD_SECRET),
        "{all}"
    );
}

#[test]
fn ops_05_a_private_half_that_is_not_set_asks_for_no_password() {
    let hub = Stand::new(true, Some(KEY_SECRET));

    let (set, lines) = said(&hub, Path::new("/keys/notes.key"));

    assert!(!set);
    assert_eq!(hub.asked.borrow().len(), 1);
    assert!(lines.join("\n").contains("is not set: refused"));
}

#[test]
fn ops_05_a_password_that_is_not_set_is_said_with_the_way_to_try_again() {
    let hub = Stand::new(true, Some(PASSWORD_SECRET));

    let (set, lines) = said(&hub, Path::new("/keys/notes.key"));

    assert!(!set);
    assert_eq!(hub.asked.borrow().len(), 2);
    let last = lines.join("\n");
    assert!(
        last.contains(&format!("{PASSWORD_SECRET} is not set")),
        "{last}"
    );
    assert!(last.contains("just update-secrets"), "{last}");
}

/// A repository whose settings hold `public`, and a directory with a private half's file in it,
/// beside the file of `beside` as its public half where that is given.
fn made(public: &str, beside: Option<&str>) -> (tempfile::TempDir, tempfile::TempDir, PathBuf) {
    let root = tempfile::tempdir().expect("a temporary directory");
    fs::create_dir(root.path().join("src-tauri")).expect("a directory");
    fs::write(root.path().join(SETTINGS), settings(public)).expect("a file");
    let home = tempfile::tempdir().expect("a temporary directory");
    let file = home.path().join("com.acme.notes-updates.key");
    fs::write(&file, "the private half").expect("a file");
    if let Some(beside) = beside {
        fs::write(format!("{}.pub", file.display()), beside).expect("a file");
    }
    (root, home, file)
}

fn again(hub: &Stand, root: &Path, named: &[&str], home: &Path) -> Result<(), String> {
    secrets_through(hub, root, &arguments(named), Some(home), &mut |_| {})
}

#[test]
fn ops_05_the_secrets_are_set_again_from_the_file_of_the_settings_key() {
    for beside in [Some(format!("{PUBLIC}\n")), None] {
        let (root, home, file) = made(PUBLIC, beside.as_deref());
        let hub = Stand::new(true, None);

        assert_eq!(again(&hub, root.path(), &[], home.path()), Ok(()));
        assert_eq!(hub.asked.borrow()[0], (KEY_SECRET.to_owned(), Some(file)));
        assert_eq!(hub.asked.borrow().len(), 2);
    }
}

#[test]
fn ops_05_the_file_of_another_key_than_the_settings_is_not_set() {
    let (root, home, _file) = made(PUBLIC, Some("YW5vdGhlciBrZXk="));
    let hub = Stand::new(true, None);

    let refused = again(&hub, root.path(), &[], home.path()).unwrap_err();

    assert!(refused.contains("another key"), "{refused}");
    assert!(hub.asked.borrow().is_empty());
}

#[test]
fn ops_05_settings_with_no_key_or_a_file_that_is_not_there_set_nothing() {
    let (root, home, _file) = made("", None);
    let hub = Stand::new(true, None);
    assert!(
        again(&hub, root.path(), &[], home.path())
            .unwrap_err()
            .contains("just update-key")
    );

    let (root, home, _file) = made(PUBLIC, None);
    let missing = home.path().join("other.key");
    let named = missing.display().to_string();
    assert!(
        again(&hub, root.path(), &[&named], home.path())
            .unwrap_err()
            .contains("is not there")
    );
    assert!(hub.asked.borrow().is_empty());
}

#[test]
fn ops_05_secrets_that_are_not_both_set_fail_the_task() {
    let (root, home, _file) = made(PUBLIC, None);

    assert!(again(&Stand::new(false, None), root.path(), &[], home.path()).is_err());
    let hub = Stand::new(true, Some(PASSWORD_SECRET));
    assert!(again(&hub, root.path(), &[], home.path()).is_err());
}

#[test]
fn ops_05_a_folder_inside_a_git_checkout_is_told_from_one_outside() {
    let checkout = tempfile::tempdir().expect("a temporary directory");
    let status = Command::new("git")
        .args(["init", "--quiet"])
        .current_dir(checkout.path())
        .status()
        .expect("git runs");
    assert!(status.success());
    let inside = checkout.path().join("keys");
    fs::create_dir(&inside).expect("a directory");

    let around = checkout_around(&inside).expect("the folder is inside a checkout");

    let named = Path::new(&around)
        .canonicalize()
        .expect("the checkout's root");
    assert_eq!(
        named,
        checkout.path().canonicalize().expect("the directory")
    );
}
