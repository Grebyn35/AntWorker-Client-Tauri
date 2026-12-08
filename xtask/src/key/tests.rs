use std::cell::RefCell;

use super::*;
use crate::fixture::{Tree, owned};

/// The build's settings, as the repository names them: a test that read the code's constant would
/// pass where that is wrong (TEST-06).
const SETTINGS: &str = "src-tauri/tauri.conf.json";

/// The secret of the private half, as the release job names it: a test that read the code's
/// constant would pass where that is wrong (TEST-06).
const KEY_SECRET: &str = "TAURI_SIGNING_PRIVATE_KEY";

/// The secret of its password, as the release job names it: a test that read the code's constant
/// would pass where that is wrong (TEST-06).
const PASSWORD_SECRET: &str = "TAURI_SIGNING_PRIVATE_KEY_PASSWORD";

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
fn ops_05_an_empty_path_or_one_that_names_no_file_in_a_folder_is_refused() {
    let root = Tree::empty();

    assert!(outside(root.root(), Path::new("")).is_err());
    let top = std::path::absolute(root.root())
        .expect("the directory")
        .ancestors()
        .last()
        .expect("the system's root")
        .to_path_buf();
    assert_eq!(
        outside(root.root(), &top),
        Err(format!("{} names no file in a folder", top.display()))
    );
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
    let named = owned(&["/keys/notes.key"]);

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
    let two = owned(&["a.key", "b.key"]);
    assert!(file_named("update-key", &two, &settings(""), Some(home)).is_err());
}

#[test]
fn code_14_settings_that_are_no_json_fail_just_update_key_with_why() {
    let failed = file_named(
        "update-key",
        &[],
        "no settings",
        Some(Path::new("/home/ada")),
    )
    .unwrap_err();

    assert!(
        failed.starts_with(&format!("{SETTINGS}: ")) && failed.ends_with("at line 1 column 2"),
        "{failed}"
    );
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
    let named = owned(&[&file.display().to_string()]);

    let refused = make(root.root(), &named).unwrap_err();

    assert!(refused.contains("holds a public half already"), "{refused}");
    assert!(!file.exists());
    assert_eq!(read(&root.root().join(SETTINGS)), Ok(settings(PUBLIC)));
}

#[test]
fn ops_05_a_file_for_the_private_half_inside_the_repository_makes_no_key() {
    let (root, _home, _file) = made("", None);
    let file = root.root().join("keys").join("updates.key");
    root.make_dir("keys");
    let named = owned(&[&file.display().to_string()]);

    let refused = make(root.root(), &named).unwrap_err();

    assert!(refused.contains("is inside the repository"), "{refused}");
    assert!(!file.exists());
    assert_eq!(read(&root.root().join(SETTINGS)), Ok(settings("")));
}

#[test]
fn ops_05_a_file_for_the_private_half_that_is_there_already_makes_no_key() {
    let (root, _home, file) = made("", None);
    let named = owned(&[&file.display().to_string()]);

    let refused = make(root.root(), &named).unwrap_err();

    assert!(refused.contains("is there already"), "{refused}");
    assert_eq!(read(&file), Ok("the private half".to_owned()));
    assert!(!PathBuf::from(format!("{}.pub", file.display())).exists());
    assert_eq!(read(&root.root().join(SETTINGS)), Ok(settings("")));
}

/// A stand-in for Tauri's command line: it writes a private half to `file`, and [`PUBLIC`] with
/// the end of a line to the file of that name with `.pub` after it.
fn generate(file: &Path) -> Result<(), String> {
    fs::write(file, "the private half").map_err(|error| error.to_string())?;
    fs::write(format!("{}.pub", file.display()), format!("{PUBLIC}\n"))
        .map_err(|error| error.to_string())
}

#[test]
fn ops_05_a_key_that_is_made_puts_its_public_half_into_the_settings_and_sets_the_secrets() {
    for in_a_checkout in [false, true] {
        let root = Tree::empty();
        root.write(SETTINGS, &settings(""));
        let home = Tree::empty();
        // Git finds no checkout around a bare repository, wherever the system's temporary
        // directory is.
        if in_a_checkout {
            home.git(&["init", "--quiet"]);
        } else {
            home.git(&["init", "--quiet", "--bare"]);
        }
        let hub = Stand::new(true, None);
        let mut lines = Vec::new();

        let made = make_through(
            &generate,
            &hub,
            root.root(),
            &[],
            Some(home.root()),
            &mut |line| lines.push(line),
        );

        assert_eq!(made, Ok(()));
        assert_eq!(read(&root.root().join(SETTINGS)), Ok(settings(PUBLIC)));
        let file = home.root().join("com.acme.notes-updates.key");
        assert_eq!(
            hub.asked.borrow()[0],
            (KEY_SECRET.to_owned(), Some(file.clone()))
        );
        assert_eq!(hub.asked.borrow().len(), 2);
        let all = lines.join("\n");
        assert!(
            all.contains(&format!("The private half is {}.", file.display())),
            "{all}"
        );
        assert_eq!(
            all.contains("the file is inside a git checkout"),
            in_a_checkout,
            "{all}"
        );
    }
}

fn again(hub: &Stand, root: &Path, named: &[&str], home: &Path) -> Result<(), String> {
    secrets_through(hub, root, &owned(named), Some(home), &mut |_| {})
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
fn code_14_settings_that_are_no_json_fail_just_update_secrets_before_it_sets_anything() {
    let (root, home, file) = made(PUBLIC, None);
    root.write(SETTINGS, "no settings");
    let hub = Stand::new(true, None);
    let named = file.display().to_string();

    let failed = again(&hub, root.root(), &[&named], home.root()).unwrap_err();

    assert!(
        failed.starts_with(&format!("{SETTINGS}: ")) && failed.ends_with("at line 1 column 2"),
        "{failed}"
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
fn ops_05_a_folder_inside_a_git_checkout_is_told_from_one_that_git_finds_in_none() {
    let checkout = Tree::empty();
    checkout.git(&["init", "--quiet"]).make_dir("keys");
    let inside = checkout.root().join("keys");
    let bare = Tree::empty();
    bare.git(&["init", "--quiet", "--bare"]);
    let plain = Tree::empty();
    plain.make_dir("keys");
    // Git looks no higher than the folder of the test, whatever holds it on this machine.
    let mut below_the_test = Command::new("git");
    below_the_test.env("GIT_CEILING_DIRECTORIES", plain.root());

    let around = checkout_around(&inside)
        .expect("git runs")
        .expect("the folder is inside a checkout");
    let elsewhere = checkout_around(bare.root());
    let in_its_repository = checkout_around(&checkout.root().join(".git"));
    let in_none = checkout_found(below_the_test, &plain.root().join("keys"));

    let named = Path::new(&around)
        .canonicalize()
        .expect("the checkout's root");
    assert_eq!(
        named,
        checkout.root().canonicalize().expect("the directory")
    );
    assert_eq!(elsewhere, Ok(None));
    assert_eq!(in_its_repository, Ok(None));
    assert_eq!(in_none, Ok(None));
}

#[test]
fn ops_05_of_a_folder_where_git_says_neither_that_a_checkout_holds_it_nor_that_none_does_it_is_not_known()
 {
    let owned_by_another = Tree::empty();
    owned_by_another.git(&["init", "--quiet"]);
    let mut git = Command::new("git");
    git.env("GIT_TEST_ASSUME_DIFFERENT_OWNER", "1");
    let broken = Tree::empty();
    broken.write(".git", "no checkout's file\n");

    let refused = checkout_found(git, owned_by_another.root());
    let unread = checkout_around(broken.root());

    let refused = refused.expect_err("git refuses a checkout that another account owns");
    assert!(refused.contains("dubious ownership"), "{refused}");
    let unread = unread.expect_err("git reads no checkout");
    assert!(unread.starts_with("git, run in "), "{unread}");
    let said = checkout_said(broken.root()).unwrap_or_default();
    assert!(
        said.starts_with(
            "Mind: whether the file is inside a git checkout is not known, since git, run in "
        ),
        "{said}"
    );
}

#[test]
fn ops_05_of_a_folder_where_git_cant_run_it_is_said_that_its_checkout_is_not_known() {
    let tree = Tree::empty();
    let gone = tree.root().join("gone");

    let said = checkout_said(&gone).unwrap_or_default();

    assert!(
        said.starts_with("Mind: whether the file is inside a git checkout is not known, since git can't be run in "),
        "{said}"
    );
    assert!(said.contains(&gone.display().to_string()), "{said}");
}
