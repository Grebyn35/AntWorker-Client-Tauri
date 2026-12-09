use minisign::KeyPair;

use super::*;
use crate::fixture::key_pairs as pairs;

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
        (
            "not base64",
            public.as_str(),
            "the private half doesn't have the form",
        ),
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

#[test]
fn ops_05_a_private_half_is_read_with_the_white_space_around_it_and_a_text_that_is_no_key_is_not() {
    let (private, _) = &pairs()[0];

    let read = reads(&format!(" {private}\n"));
    let unread: Vec<String> = [
        "not base64",
        &STANDARD.encode("no key"),
        &holding_fields(b"no key"),
    ]
    .iter()
    .map(|text| reads(text).expect_err("refused"))
    .collect();

    assert_eq!(read, Ok(()));
    for why in unread {
        assert!(
            why.starts_with("the private half doesn't have the form"),
            "{why}"
        );
    }
}

/// The text of a private half's file whose fields are `fields`, in the form that minisign writes.
fn holding_fields(fields: &[u8]) -> String {
    STANDARD.encode(format!(
        "untrusted comment: a key\n{}",
        STANDARD.encode(fields)
    ))
}

#[test]
fn ops_05_a_private_half_that_no_password_opens_by_its_key_derivation_is_not_read() {
    let unencrypted = KeyPair::generate_unencrypted_keypair().expect("a key pair");
    let unencrypted = STANDARD.encode(unencrypted.sk.to_box(None).expect("a box").to_string());
    let mut other = vec![0; 158];
    other[0..6].copy_from_slice(b"EdXYB2");
    let mut scrypt = other.clone();
    scrypt[2..4].copy_from_slice(b"Sc");

    let unread: Vec<String> = [
        unencrypted,
        holding_fields(&[0; 158]),
        holding_fields(&other),
    ]
    .iter()
    .map(|text| reads(text).expect_err("refused"))
    .collect();
    let read = reads(&holding_fields(&scrypt));

    for why in unread {
        assert!(
            why.starts_with("the private half doesn't have the form"),
            "{why}"
        );
    }
    assert_eq!(read, Ok(()), "the form alone is read without the password");
}
