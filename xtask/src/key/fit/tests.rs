use std::sync::OnceLock;

use minisign::KeyPair;

use super::*;

/// Two key pairs as Tauri's signer makes them, the first with the password `the password` and the
/// second with an empty one: for each, the text of the private half's file, and the public half
/// as the build's settings hold it. They are made once, since opening or making a key takes a
/// second or more in a build for tests.
fn pairs() -> &'static [(String, String); 2] {
    static PAIRS: OnceLock<[(String, String); 2]> = OnceLock::new();
    PAIRS.get_or_init(|| {
        let pair = |password: &str| {
            let made =
                KeyPair::generate_encrypted_keypair(Some(password.to_owned())).expect("a key pair");
            let private = STANDARD.encode(made.sk.to_box(None).expect("a box").to_string());
            let public = STANDARD.encode(made.pk.to_box().expect("a box").to_string());
            (private, public)
        };
        [pair("the password"), pair("")]
    })
}

#[test]
fn ops_05_a_private_half_and_its_password_fit_the_public_half_of_the_settings() {
    let (private, public) = &pairs()[0];

    let fit = fits(
        &format!("{private}\n"),
        "the password",
        &format!(" {public}"),
    );

    assert_eq!(fit, Ok(()));
}

#[test]
fn ops_05_a_password_that_doesnt_open_the_private_half_doesnt_fit() {
    let (private, public) = &pairs()[0];

    let misfit = fits(private, "the password ", public).expect_err("refused");

    assert!(
        misfit.starts_with("the password doesn't open the private half"),
        "{misfit}"
    );
}

#[test]
fn ops_05_the_private_half_of_another_key_doesnt_fit() {
    let (private, _) = &pairs()[1];
    let (_, other) = &pairs()[0];

    let misfit = fits(private, "", other).expect_err("refused");

    assert!(misfit.contains("another key's"), "{misfit}");
}

#[test]
fn ops_05_a_private_or_public_half_that_is_no_key_doesnt_fit() {
    let (private, public) = &pairs()[1];

    for (one, other, said) in [
        ("not base64", public.as_str(), "the private half is no key"),
        (
            private.as_str(),
            "not base64",
            "the public half in the settings",
        ),
        (
            private.as_str(),
            &STANDARD.encode("no key"),
            "the public half in the settings",
        ),
    ] {
        let misfit = fits(one, "", other).expect_err("refused");

        assert!(misfit.starts_with(said), "{one} {other}: {misfit}");
    }
}
