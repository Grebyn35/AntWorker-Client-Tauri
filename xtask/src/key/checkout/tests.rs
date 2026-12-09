use std::path::Path;
use std::process::Command;

use super::*;
use crate::fixture::Tree;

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
