//! The tests of how the two secrets are set ([`set_secrets`]).

use super::*;

#[test]
fn ops_05_the_private_half_is_set_from_the_file_and_then_the_password_that_fits_it() {
    let hub = Stand::new(true, None);
    let file = Path::new("/home/ada/com.acme.notes-updates.key");

    let (set, lines) = said(&hub, file);

    assert!(set);
    assert_eq!(
        *hub.asked.borrow(),
        vec![
            (KEY_SECRET.to_owned(), Given::File(file.to_path_buf())),
            (PASSWORD_SECRET.to_owned(), Given::Text(RIGHT.to_owned())),
        ]
    );
    assert!(
        lines[0].starts_with("Type the key's password"),
        "the person is told before they are asked: {lines:?}"
    );
    assert_eq!(lines[1], "The password fits the key.", "{lines:?}");
}

#[test]
fn ops_05_a_password_that_doesnt_fit_is_asked_again_and_three_set_nothing() {
    let again = Stand::new(true, None);
    let never = Stand::new(true, None);
    let file = Path::new("/keys/notes.key");

    let (set_again, said_again) = said_typing(&again, &Person::typing(&["wrong", RIGHT]), file);
    let (set_never, said_never) = said_typing(
        &never,
        &Person::typing(&["one", "two", "three", RIGHT]),
        file,
    );

    assert!(set_again);
    assert_eq!(again.asked.borrow()[1].1, Given::Text(RIGHT.to_owned()));
    assert!(
        said_again
            .iter()
            .any(|line| line.starts_with("That doesn't fit: ")),
        "{said_again:?}"
    );
    assert!(!set_never);
    assert!(never.asked.borrow().is_empty());
    assert_eq!(
        said_never
            .iter()
            .filter(|line| line.starts_with("That doesn't fit: "))
            .count(),
        3
    );
    let all = said_never.join("\n");
    assert!(
        all.contains("Nothing is set: the key didn't fit with any of the 3 passwords"),
        "{all}"
    );
    assert!(all.contains("`just update-secrets` sets the two"), "{all}");
    assert!(all.contains(PASSWORD_SECRET), "{all}");
}

#[test]
fn ops_05_a_password_that_cant_be_read_sets_nothing() {
    let hub = Stand::new(true, None);

    let (set, lines) = said_typing(&hub, &Person::typing(&[]), Path::new("/keys/notes.key"));

    assert!(!set);
    assert!(hub.asked.borrow().is_empty());
    let all = lines.join("\n");
    assert!(all.contains("Nothing is set: no terminal."), "{all}");
    assert!(all.contains("`just update-secrets` sets the two"), "{all}");
    assert!(all.contains(PASSWORD_SECRET), "{all}");
}

#[test]
fn ops_05_a_key_without_a_password_sets_the_private_half_alone() {
    let hub = Stand::new(true, None);
    let file = Path::new("/keys/notes.key");

    let (set, lines) = said_typing(&hub, &Person::typing(&[""]), file);

    assert!(set);
    assert_eq!(
        *hub.asked.borrow(),
        vec![(KEY_SECRET.to_owned(), Given::File(file.to_path_buf()))]
    );
    assert!(
        lines
            .last()
            .is_some_and(|line| line.contains(&format!("needs no {PASSWORD_SECRET}"))
                && line.contains("delete it")),
        "{lines:?}"
    );
}

#[test]
fn ops_05_without_the_command_line_signed_in_nothing_is_set_and_both_ways_are_said() {
    let hub = Stand::new(false, None);

    let (set, lines) = said(&hub, Path::new("/keys/notes.key"));

    assert!(!set);
    assert!(hub.asked.borrow().is_empty());
    let all = lines.join("\n");
    assert!(
        all.contains("is not on this machine, or not signed in"),
        "{all}"
    );
    assert!(all.contains("just update-secrets"), "{all}");
    assert!(
        all.contains("By hand, on GitHub")
            && all.contains("/keys/notes.key")
            && all.contains(PASSWORD_SECRET),
        "{all}"
    );
}

#[test]
fn ops_05_a_private_half_that_is_not_set_sets_no_password_and_both_ways_are_said() {
    let hub = Stand::new(true, Some(KEY_SECRET));

    let (set, lines) = said(&hub, Path::new("/keys/notes.key"));

    assert!(!set);
    assert_eq!(hub.asked.borrow().len(), 1);
    let all = lines.join("\n");
    assert!(
        all.contains(&format!("{KEY_SECRET} is not set: refused")),
        "{all}"
    );
    assert!(all.contains("just update-secrets"), "{all}");
    assert!(
        all.contains("By hand, on GitHub") && all.contains("/keys/notes.key"),
        "{all}"
    );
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
    assert!(
        last.contains("By hand, on GitHub") && last.contains("/keys/notes.key"),
        "{last}"
    );
}
