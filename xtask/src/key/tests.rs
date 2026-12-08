use std::cell::RefCell;

use super::*;
use crate::fixture::Tree;

#[test]
fn ops_05_a_file_for_the_private_half_inside_the_repository_is_refused() {
    let root = Tree::empty();

    root.make_dir("keys");

    assert!(outside(root.root(), &root.root().join("keys").join("updates.key")).is_err());
    assert!(outside(root.root(), &root.root().join("updates.key")).is_err());
}

#[test]
fn ops_05_a_path_that_leads_back_into_the_repository_is_refused() {
    let root = Tree::empty();
    let elsewhere = Tree::empty();
    let name = root.root().file_name().expect("the directory has a name");
    let back = elsewhere.root().join("..").join(name).join("updates.key");

    assert!(outside(root.root(), &back).is_err());
}

#[test]
fn ops_05_a_file_for_the_private_half_outside_the_repository_is_taken() {
    let root = Tree::empty();
    let elsewhere = Tree::empty();
    let file = elsewhere.root().join("updates.key");

    assert_eq!(outside(root.root(), &file), Ok(file));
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
fn made(public: &str, beside: Option<&str>) -> (Tree, Tree, PathBuf) {
    let root = Tree::empty();
    root.write(SETTINGS, &settings(public));
    let home = Tree::empty();
    home.write("com.acme.notes-updates.key", "the private half");
    if let Some(beside) = beside {
        home.write("com.acme.notes-updates.key.pub", beside);
    }
    let file = home.root().join("com.acme.notes-updates.key");
    (root, home, file)
}

#[test]
fn ops_05_settings_that_hold_a_public_half_make_no_key() {
    let (root, home, _file) = made(PUBLIC, None);
    let file = home.root().join("new.key");
    let named = arguments(&[&file.display().to_string()]);

    let refused = make(root.root(), &named).unwrap_err();

    assert!(refused.contains("holds a public half already"), "{refused}");
    assert!(!file.exists());
    assert_eq!(read(&root.root().join(SETTINGS)), Ok(settings(PUBLIC)));
}

#[test]
fn ops_05_a_file_for_the_private_half_that_is_there_already_makes_no_key() {
    let (root, _home, file) = made("", None);
    let named = arguments(&[&file.display().to_string()]);

    let refused = make(root.root(), &named).unwrap_err();

    assert!(refused.contains("is there already"), "{refused}");
    assert_eq!(read(&file), Ok("the private half".to_owned()));
    assert!(!PathBuf::from(format!("{}.pub", file.display())).exists());
    assert_eq!(read(&root.root().join(SETTINGS)), Ok(settings("")));
}

fn again(hub: &Stand, root: &Path, named: &[&str], home: &Path) -> Result<(), String> {
    secrets_through(hub, root, &arguments(named), Some(home), &mut |_| {})
}

#[test]
fn ops_05_the_secrets_are_set_again_from_the_file_of_the_settings_key() {
    for beside in [Some(format!("{PUBLIC}\n")), None] {
        let (root, home, file) = made(PUBLIC, beside.as_deref());
        let hub = Stand::new(true, None);

        assert_eq!(again(&hub, root.root(), &[], home.root()), Ok(()));
        assert_eq!(hub.asked.borrow()[0], (KEY_SECRET.to_owned(), Some(file)));
        assert_eq!(hub.asked.borrow().len(), 2);
    }
}

#[test]
fn ops_05_the_file_of_another_key_than_the_settings_is_not_set() {
    let (root, home, _file) = made(PUBLIC, Some("YW5vdGhlciBrZXk="));
    let hub = Stand::new(true, None);

    let refused = again(&hub, root.root(), &[], home.root()).unwrap_err();

    assert!(refused.contains("another key"), "{refused}");
    assert!(hub.asked.borrow().is_empty());
}

#[test]
fn ops_05_settings_with_no_key_or_a_file_that_is_not_there_set_nothing() {
    let (root, home, _file) = made("", None);
    let hub = Stand::new(true, None);
    assert!(
        again(&hub, root.root(), &[], home.root())
            .unwrap_err()
            .contains("just update-key")
    );

    let (root, home, _file) = made(PUBLIC, None);
    let missing = home.root().join("other.key");
    let named = missing.display().to_string();
    assert!(
        again(&hub, root.root(), &[&named], home.root())
            .unwrap_err()
            .contains("is not there")
    );
    assert!(hub.asked.borrow().is_empty());
}

#[test]
fn ops_05_secrets_that_are_not_both_set_fail_the_task() {
    let (root, home, _file) = made(PUBLIC, None);

    assert!(again(&Stand::new(false, None), root.root(), &[], home.root()).is_err());
    let hub = Stand::new(true, Some(PASSWORD_SECRET));
    assert!(again(&hub, root.root(), &[], home.root()).is_err());
}

#[test]
fn ops_05_a_folder_inside_a_git_checkout_is_told_from_one_outside() {
    let checkout = Tree::empty();
    let status = Command::new("git")
        .args(["init", "--quiet"])
        .current_dir(checkout.root())
        .status()
        .expect("git runs");
    assert!(status.success());
    checkout.make_dir("keys");
    let inside = checkout.root().join("keys");

    let around = checkout_around(&inside).expect("the folder is inside a checkout");

    let named = Path::new(&around)
        .canonicalize()
        .expect("the checkout's root");
    assert_eq!(
        named,
        checkout.root().canonicalize().expect("the directory")
    );
}
