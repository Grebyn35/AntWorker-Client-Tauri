use std::cell::RefCell;

use super::*;
use crate::fixture::{Tree, owned, settings_holding as settings};

mod pasted;
mod secrets;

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

/// What a secret was set to, as the stand-in keeps it.
#[derive(Debug, PartialEq, Eq)]
enum Given {
    File(PathBuf),
    Text(String),
}

/// A stand-in for GitHub's command line, which keeps what it was asked to set.
struct Stand {
    signed_in: bool,
    /// The secret that it fails to set, where there is one.
    fails: Option<&'static str>,
    asked: RefCell<Vec<(String, Given)>>,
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

    fn set_secret(&self, name: &str, value: Secret<'_>) -> Result<(), String> {
        let given = match value {
            Secret::File(file) => Given::File(file.to_path_buf()),
            Secret::Text(text) => Given::Text(text.to_owned()),
        };
        self.asked.borrow_mut().push((name.to_owned(), given));
        if self.fails == Some(name) {
            Err("refused".to_owned())
        } else {
            Ok(())
        }
    }
}

/// A stand-in for the person, who types each of its lines in turn, and then none.
struct Person {
    lines: RefCell<Vec<&'static str>>,
}

impl Person {
    fn typing(lines: &[&'static str]) -> Self {
        Self {
            lines: RefCell::new(lines.iter().rev().copied().collect()),
        }
    }
}

impl Typing for Person {
    fn hidden(&self, _asked: &str) -> Result<String, String> {
        self.lines
            .borrow_mut()
            .pop()
            .map(str::to_owned)
            .ok_or_else(|| "no terminal".to_owned())
    }
}

/// The password that fits [`fits`].
const RIGHT: &str = "the right password";

/// The text of the file of the private half that the tests make.
const PRIVATE: &str = "the private half";

/// A stand-in for the check that a text has the form of a private half: only [`PRIVATE`] has.
fn reads(private: &str) -> Result<(), String> {
    if private == PRIVATE {
        Ok(())
    } else {
        Err("the private half doesn't have the form of a key that a password opens".to_owned())
    }
}

/// A stand-in for the check of a private half and its password against a public half: only
/// [`RIGHT`] and an empty password fit, and only [`PRIVATE`] with [`PUBLIC`], so that a task that
/// gives the check another half than the file's or the settings' sets nothing.
fn fits(private: &str, password: &str, public: &str) -> Result<(), String> {
    if private == PRIVATE && public == PUBLIC && (password == RIGHT || password.is_empty()) {
        Ok(())
    } else {
        Err("the password doesn't open the private half".to_owned())
    }
}

/// What a task goes through in a test: `hub`, `person` typing, and the stand-ins of the checks.
fn through<'a>(hub: &'a Stand, person: &'a Person) -> Through<'a> {
    Through {
        hub,
        typing: person,
        reads: &reads,
        fits: &fits,
    }
}

/// [`set_secrets`] through `hub`, with `person` typing, for a file of a private half: whether it
/// set the secrets, and what it said.
fn said_typing(hub: &Stand, person: &Person, file: &Path) -> (bool, Vec<String>) {
    let mut lines = Vec::new();
    let through = through(hub, person);
    let set = set_secrets(
        &through,
        Private::File(file),
        PRIVATE,
        PUBLIC,
        &mut |line| {
            lines.push(line);
        },
    );
    (set, lines)
}

/// [`said_typing`], with the person typing [`RIGHT`].
fn said(hub: &Stand, file: &Path) -> (bool, Vec<String>) {
    said_typing(hub, &Person::typing(&[RIGHT]), file)
}

/// What a task said, on `lines`, where the person's terminal couldn't be read: fails unless it set
/// nothing on `hub`, and says why, and which task sets the two secrets.
fn said_without_a_terminal(hub: &Stand, lines: &[String]) -> String {
    assert!(hub.asked.borrow().is_empty());
    let all = lines.join("\n");
    assert!(all.contains("Nothing is set: no terminal."), "{all}");
    assert!(all.contains("`just update-secrets` sets the two"), "{all}");
    all
}

/// A repository whose settings hold `public` as the public half.
fn repository(public: &str) -> Tree {
    let root = Tree::empty();
    root.write(SETTINGS, &settings(public));
    root
}

/// A repository whose settings hold `public`, and a directory with a private half's file in it,
/// beside the file of `beside` as its public half where that is given.
fn made(public: &str, beside: Option<&str>) -> (Tree, Tree, PathBuf) {
    let root = repository(public);
    let home = Tree::empty();
    home.write("com.acme.notes-updates.key", PRIVATE);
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
    assert_eq!(read(&file), Ok(PRIVATE.to_owned()));
    assert!(!PathBuf::from(format!("{}.pub", file.display())).exists());
    assert_eq!(read(&root.root().join(SETTINGS)), Ok(settings("")));
}

/// A stand-in for Tauri's command line: it writes a private half to `file`, and [`PUBLIC`] with
/// the end of a line to the file of that name with `.pub` after it.
fn generate(file: &Path) -> Result<(), String> {
    fs::write(file, PRIVATE).map_err(|error| error.to_string())?;
    fs::write(format!("{}.pub", file.display()), format!("{PUBLIC}\n"))
        .map_err(|error| error.to_string())
}

/// [`make_through`] with `generate` in the place of Tauri's command line, through `hub`, with
/// `person` typing, in the repository at `root`, with `home` as the home directory: how it ended,
/// and what it said.
fn making(
    generate: &dyn Fn(&Path) -> Result<(), String>,
    hub: &Stand,
    person: &Person,
    root: &Path,
    home: &Path,
) -> (Result<(), String>, Vec<String>) {
    let mut lines = Vec::new();
    let made = make_through(
        generate,
        &through(hub, person),
        root,
        &[],
        Some(home),
        &mut |line| lines.push(line),
    );
    (made, lines)
}

#[test]
fn ops_05_a_key_that_is_made_puts_its_public_half_into_the_settings_and_sets_the_secrets() {
    for in_a_checkout in [false, true] {
        let root = repository("");
        let home = Tree::empty();
        // Git finds no checkout around a bare repository, wherever the system's temporary
        // directory is.
        if in_a_checkout {
            home.git(&["init", "--quiet"]);
        } else {
            home.git(&["init", "--quiet", "--bare"]);
        }
        let hub = Stand::new(true, None);
        let person = Person::typing(&[RIGHT]);

        let (made, lines) = making(&generate, &hub, &person, root.root(), home.root());

        assert_eq!(made, Ok(()));
        assert_eq!(read(&root.root().join(SETTINGS)), Ok(settings(PUBLIC)));
        let file = home.root().join("com.acme.notes-updates.key");
        assert_eq!(
            hub.asked.borrow()[0],
            (KEY_SECRET.to_owned(), Given::File(file.clone()))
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

#[test]
fn ops_05_a_key_whose_password_doesnt_fit_three_times_is_made_and_the_secrets_are_left_to_just_update_secrets()
 {
    let root = repository("");
    let home = Tree::empty();
    let hub = Stand::new(true, None);
    let person = Person::typing(&["one", "two", "three"]);

    let (made, lines) = making(&generate, &hub, &person, root.root(), home.root());

    assert_eq!(made, Ok(()));
    assert_eq!(read(&root.root().join(SETTINGS)), Ok(settings(PUBLIC)));
    assert!(hub.asked.borrow().is_empty());
    let all = lines.join("\n");
    assert!(all.contains("`just update-secrets` sets the two"), "{all}");
    assert!(
        all.contains(KEY_SECRET) && all.contains(PASSWORD_SECRET),
        "{all}"
    );
    assert!(!all.contains("Run the task again"), "{all}");
}

/// [`secrets_through`] with the file arguments `named`, through `hub`, with `person` typing, in the
/// repository at `root`, with `home` as the home directory: how it ended, and what it said.
fn updating(
    hub: &Stand,
    person: &Person,
    root: &Path,
    named: &[&str],
    home: Option<&Path>,
) -> (Result<(), String>, Vec<String>) {
    let mut lines = Vec::new();
    let done = secrets_through(
        &through(hub, person),
        root,
        &owned(named),
        home,
        &mut |line| lines.push(line),
    );
    (done, lines)
}

/// [`updating`], with the person typing [`RIGHT`] and what it said left out.
fn again(hub: &Stand, root: &Path, named: &[&str], home: &Path) -> Result<(), String> {
    updating(hub, &Person::typing(&[RIGHT]), root, named, Some(home)).0
}

#[test]
fn ops_05_the_secrets_are_set_again_from_the_file_of_the_settings_key() {
    for beside in [Some(format!("{PUBLIC}\n")), None] {
        let (root, home, file) = made(PUBLIC, beside.as_deref());
        let hub = Stand::new(true, None);

        assert_eq!(again(&hub, root.root(), &[], home.root()), Ok(()));
        assert_eq!(
            hub.asked.borrow()[0],
            (KEY_SECRET.to_owned(), Given::File(file))
        );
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
