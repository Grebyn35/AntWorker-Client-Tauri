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

#[test]
fn ops_05_a_private_half_is_read_with_the_white_space_around_it_and_a_text_that_is_no_key_is_not() {
    let (private, _) = &pairs()[0];

    let read = reads(&format!(" {private}\n"));
    let unread: Vec<String> = [
        "not base64",
        &STANDARD.encode("no key"),
        &STANDARD.encode("untrusted comment: a key\nbm8ga2V5"),
    ]
    .iter()
    .map(|text| reads(text).expect_err("refused"))
    .collect();

    assert_eq!(read, Ok(()));
    for why in unread {
        assert!(why.starts_with("the private half is no key"), "{why}");
    }
}
