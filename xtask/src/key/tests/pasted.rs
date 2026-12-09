//! The tests of the private half that `just update-secrets` asks to be pasted, where no file of it
//! is there ([`pasted`]).

use super::*;

#[test]
fn ops_05_with_no_file_of_the_private_half_it_is_pasted_and_set_without_the_white_space_around_it()
{
    let root = Tree::empty();
    root.write(SETTINGS, &settings(PUBLIC));
    let home = Tree::empty();

    for home in [Some(home.root()), None] {
        let hub = Stand::new(true, None);
        let person = Person::typing(&["  the private half ", RIGHT]);

        let (done, lines) = updating(&hub, &person, root.root(), &[], home);

        assert_eq!(done, Ok(()));
        assert_eq!(
            *hub.asked.borrow(),
            vec![
                (KEY_SECRET.to_owned(), Given::Text(PRIVATE.to_owned())),
                (PASSWORD_SECRET.to_owned(), Given::Text(RIGHT.to_owned())),
            ]
        );
        assert!(
            lines[0].contains("so paste the key instead"),
            "the person is told before they are asked: {lines:?}"
        );
    }
}

#[test]
fn ops_05_a_paste_that_is_no_key_is_asked_again_and_three_set_nothing_and_ask_no_password() {
    let root = Tree::empty();
    root.write(SETTINGS, &settings(PUBLIC));
    let again = Stand::new(true, None);
    let never = Stand::new(true, None);
    let pasted_again = Person::typing(&["one", PRIVATE, RIGHT]);
    let pasted_never = Person::typing(&["one", "two", "three", RIGHT]);

    let (done_again, _) = updating(&again, &pasted_again, root.root(), &[], None);
    let (done_never, said_never) = updating(&never, &pasted_never, root.root(), &[], None);

    assert_eq!(done_again, Ok(()));
    assert_eq!(again.asked.borrow().len(), 2);
    assert!(done_never.is_err());
    assert!(never.asked.borrow().is_empty());
    assert_eq!(
        pasted_never.lines.borrow().len(),
        1,
        "the password is not asked for"
    );
    assert_eq!(
        said_never
            .iter()
            .filter(|line| line.starts_with("That is no key: "))
            .count(),
        3
    );
    let all = said_never.join("\n");
    assert!(all.contains("Nothing is set: none of the 3 lines"), "{all}");
    assert!(all.contains("`just update-secrets` sets the two"), "{all}");
    assert!(
        all.contains("By hand, on GitHub") && all.contains(PASSWORD_SECRET),
        "{all}"
    );
}

#[test]
fn ops_05_a_paste_that_cant_be_read_sets_nothing() {
    let root = Tree::empty();
    root.write(SETTINGS, &settings(PUBLIC));
    let hub = Stand::new(true, None);

    let (done, lines) = updating(&hub, &Person::typing(&[]), root.root(), &[], None);

    assert!(done.is_err());
    assert!(hub.asked.borrow().is_empty());
    let all = lines.join("\n");
    assert!(all.contains("Nothing is set: no terminal."), "{all}");
    assert!(all.contains("`just update-secrets` sets the two"), "{all}");
    assert!(all.contains("By hand, on GitHub"), "{all}");
}
