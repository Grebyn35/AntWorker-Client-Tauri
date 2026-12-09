use serde_json::json;

use super::*;
use crate::fixture::key_pairs;

/// The text of the build's settings, with `public` as the public half of the key.
fn holding(public: &str) -> String {
    json!({ "plugins": { "updater": { "pubkey": public } } }).to_string()
}

/// A public half that is base64 of a text that is no key.
const NO_PUBLIC_KEY: &str = "dGhlIHB1YmxpYyBoYWxm";

#[test]
fn ops_03_a_private_half_that_doesnt_fit_the_settings_key_is_a_misfit_and_one_that_fits_or_a_missing_half_is_none()
 {
    let (private, public) = &key_pairs()[0];
    let private = Some(private.as_str());
    let with_key = holding(public);

    let no_key = misfit(Some("bm8ga2V5"), "the password", &with_key).expect("read");
    let wrong = misfit(private, "another password", &with_key).expect("read");
    let fitting = misfit(private, "the password", &with_key).expect("read");
    let no_private = misfit(None, "the password", &with_key).expect("read");
    let no_public = misfit(private, "the password", &holding(" ")).expect("read");
    let unread = misfit(private, "the password", &holding(NO_PUBLIC_KEY)).expect("read");

    assert!(
        no_key.as_deref().is_some_and(|why| why.contains("no key")),
        "{no_key:?}"
    );
    assert!(
        wrong
            .as_deref()
            .is_some_and(|why| why.starts_with("the password doesn't open")),
        "{wrong:?}"
    );
    assert_eq!(fitting, None);
    assert_eq!(no_private, None);
    assert_eq!(no_public, None);
    assert_eq!(unread, None, "the check of the public half says it");
}

#[test]
fn ops_03_a_public_half_that_an_installed_app_cant_read_is_said_and_one_that_it_reads_or_none_is_not()
 {
    let (_, public) = &key_pairs()[0];

    let no_key = unread_key(&holding(NO_PUBLIC_KEY)).expect("read");
    let spaced = unread_key(&holding(&format!("{public}\n"))).expect("read");
    let read = unread_key(&holding(public)).expect("read");
    let none = unread_key(&holding(" ")).expect("read");

    assert!(
        no_key
            .as_deref()
            .is_some_and(|why| why.starts_with("the public half of the key can't be read")),
        "{no_key:?}"
    );
    assert!(
        spaced
            .as_deref()
            .is_some_and(|why| why.contains("no base64 of a text")),
        "{spaced:?}"
    );
    assert_eq!(read, None);
    assert_eq!(none, None);
}

#[test]
fn code_14_settings_that_are_no_json_fail_the_check_of_the_key_with_why() {
    let unread = unread_key("no settings").unwrap_err();
    let misfit = misfit(Some("bm8ga2V5"), "", "no settings").unwrap_err();

    assert!(
        unread.starts_with("src-tauri/tauri.conf.json: "),
        "{unread}"
    );
    assert!(
        misfit.starts_with("src-tauri/tauri.conf.json: "),
        "{misfit}"
    );
}
