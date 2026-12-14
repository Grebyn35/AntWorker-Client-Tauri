use super::*;
use crate::fixture::Tree;

/// A repository's directory with the three lists and a lock file.
fn repository(rule: &str, deny: &str, about: &str, lock: &str) -> Tree {
    let root = Tree::empty();
    root.write(
        "docs/standards/code.md",
        &format!(
            "### CODE-11 Licenses\nEach part is under a license of this list: {rule}. A typeface may also be under OFL-1.1.\n"
        ),
    )
    .write("deny.toml", &format!("[licenses]\nallow = [\n{deny}]\n"))
    .write("about.toml", &format!("accepted = [\n{about}]\n"))
    .write("package-lock.json", lock);
    root
}

const TWO: &str = "    \"MIT\",\n    \"Apache-2.0\",\n";
const NO_PACKAGES: &str = r#"{"packages": {"": {}}}"#;

/// A part that the crate `w` carries, under `license`.
fn carried(license: &'static str) -> Carried {
    Carried {
        part: "w.lib, the part of w",
        carrier: "w",
        version: "1.0.0",
        license,
        source: "w's own page",
        file: "licenses/w.txt",
    }
}

#[test]
fn code_11_a_part_that_a_crate_carries_under_a_license_off_the_list_fails() {
    let root = repository("MIT and Apache-2.0", TWO, TWO, NO_PACKAGES);

    let failures = check_against(root.root(), &[carried("GPL-3.0"), carried("MIT")]);

    assert_eq!(failures.len(), 1, "{failures:?}");
    let failure = format!("{:?}", failures[0]);
    assert!(failure.contains("w.lib, the part of w"), "{failure}");
    assert!(failure.contains("GPL-3.0"), "{failure}");
}

#[test]
fn code_11_lists_that_agree_and_packages_on_the_list_pass() {
    let lock = r#"{"packages": {"": {}, "node_modules/a": {"version": "1.0.0", "license": "MIT"},
        "node_modules/b": {"version": "2.0.0", "license": "(GPL-3.0 OR Apache-2.0)"},
        "node_modules/c": {"version": "3.0.0", "license": "GPL-3.0", "dev": true}}}"#;
    let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

    assert_eq!(check_against(root.root(), &[]), Vec::new());
}

#[test]
fn code_11_a_package_under_a_license_off_the_list_fails() {
    let lock =
        r#"{"packages": {"": {}, "node_modules/a": {"version": "1.0.0", "license": "GPL-3.0"}}}"#;
    let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

    let failures = check_against(root.root(), &[]);

    assert_eq!(failures.len(), 1);
    assert!(
        failures[0].message.contains("a 1.0.0 is under `GPL-3.0`"),
        "{failures:?}"
    );
}

#[test]
fn code_11_a_package_that_names_no_license_fails() {
    let lock = r#"{"packages": {"": {}, "node_modules/@scope/a": {"version": "1.0.0"}}}"#;
    let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

    let failures = check_against(root.root(), &[]);

    assert_eq!(
        failures,
        [Failure::file(
            "package-lock.json",
            "@scope/a 1.0.0 names no license"
        )]
    );
}

#[test]
fn code_11_a_license_that_only_holds_a_listed_one_in_its_name_fails() {
    let lock = r#"{"packages": {"": {}, "node_modules/a": {"version": "1.0.0", "license": "MIT AND GPL-3.0"},
        "node_modules/b": {"version": "1.0.0", "license": "MIT-0"}}}"#;
    let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

    assert_eq!(check_against(root.root(), &[]).len(), 2);
}

#[test]
fn code_11_brackets_that_enclose_less_than_the_whole_or_what_is_no_identifier_fail() {
    let lock = r#"{"packages": {"": {},
        "node_modules/a": {"version": "1.0.0", "license": "(Apache-2.0 OR MIT) AND (GPL-3.0 OR AGPL-3.0)"},
        "node_modules/b": {"version": "1.0.0", "license": "MIT OR (GPL-3.0)"},
        "node_modules/c": {"version": "1.0.0", "license": "((MIT))"},
        "node_modules/d": {"version": "1.0.0", "license": "MIT OR GPL-3.0 WITH Classpath-exception-2.0"},
        "node_modules/e": {"version": "1.0.0", "license": "(MIT OR GPL-3.0"}}}"#;
    let root = repository("MIT and Apache-2.0", TWO, TWO, lock);

    let failures = check_against(root.root(), &[]);

    assert_eq!(failures.len(), 5, "{failures:?}");
    let allowed_too = r#"{"packages": {"": {},
        "node_modules/a": {"version": "1.0.0", "license": "(GPL-3.0 OR MIT)"},
        "node_modules/b": {"version": "1.0.0", "license": "GPL-2.0+ OR Apache-2.0"}}}"#;
    let root = repository("MIT and Apache-2.0", TWO, TWO, allowed_too);
    assert_eq!(check_against(root.root(), &[]), Vec::new());
}

#[test]
fn code_11_a_list_of_a_tool_that_is_not_the_rules_fails() {
    let more = "    \"MIT\",\n    \"Apache-2.0\",\n    \"GPL-3.0\",\n";
    let root = repository("MIT and Apache-2.0", more, TWO, NO_PACKAGES);

    let failures = check_against(root.root(), &[]);

    assert_eq!(failures.len(), 2, "{failures:?}");
    assert!(
        failures[0]
            .to_string()
            .starts_with("deny.toml: the list `allow` is not the list of CODE-11")
    );
    assert!(
        failures[1]
            .to_string()
            .starts_with("about.toml: the list `accepted` is not deny.toml's `allow`")
    );
}

/// A lock file with a package under a license off the list.
const OFF_THE_LIST: &str =
    r#"{"packages": {"": {}, "node_modules/a": {"version": "1.0.0", "license": "GPL-3.0"}}}"#;

#[test]
fn code_14_a_list_that_is_missing_fails_with_why_and_no_package_is_checked() {
    for file in ["docs/standards/code.md", "deny.toml", "about.toml"] {
        let tree = repository("MIT and Apache-2.0", TWO, TWO, OFF_THE_LIST);
        tree.remove(file);
        let error = tree.text_error(file);

        let failures = check_against(tree.root(), &[carried("GPL-3.0")]);

        assert_eq!(failures, [Failure::file(file, error)], "{file}");
    }
}

#[test]
fn code_14_a_list_of_a_tool_that_the_check_cant_read_fails_with_why() {
    for (list, why) in [
        (
            "[licenses]\nallowed = [\n    \"MIT\",\n]\n",
            "no line `allow = [`",
        ),
        (
            "[licenses]\nallow = [\"MIT\", \"Apache-2.0\"]\n",
            "no line `allow = [`",
        ),
        (
            "[licenses]\nallow = [\n    \"MIT\",\n    \"Apache-2.0\",\n",
            "the list `allow` has no end",
        ),
        (
            "[licenses]\nallow = [\n    \"MIT\"\n]\n",
            "`\"MIT\"` is no license of the list `allow`",
        ),
    ] {
        let tree = repository("MIT and Apache-2.0", TWO, TWO, OFF_THE_LIST);
        tree.write("deny.toml", list);

        let failures = check_against(tree.root(), &[]);

        assert_eq!(failures, [Failure::file("deny.toml", why)], "{list}");
    }
}

#[test]
fn code_14_a_rule_whose_list_the_check_cant_read_fails_with_why() {
    for (rule, why) in [
        (
            "### CODE-11 Licenses\nEach part is under a license of the list.\n",
            "no text `is under a license of this list: `",
        ),
        (
            "### CODE-11 Licenses\nEach part is under a license of this list: MIT and Apache-2.0.\n",
            "the list of CODE-11 has no end",
        ),
    ] {
        let tree = repository("MIT and Apache-2.0", TWO, TWO, OFF_THE_LIST);
        tree.write("docs/standards/code.md", rule);

        let failures = check_against(tree.root(), &[]);

        assert_eq!(
            failures,
            [Failure::file("docs/standards/code.md", why)],
            "{rule}"
        );
    }
}

#[test]
fn code_14_a_lock_file_that_the_check_cant_read_fails_with_why() {
    let tree = repository("MIT and Apache-2.0", TWO, TWO, NO_PACKAGES);
    tree.remove("package-lock.json");
    let error = tree.text_error("package-lock.json");
    assert_eq!(
        check_against(tree.root(), &[]),
        [Failure::file("package-lock.json", error)]
    );

    for (lock, why) in [
        (
            "{\"packages\": ",
            "EOF while parsing a value at line 1 column 13",
        ),
        ("{\"lockfileVersion\": 3}", "no `packages`"),
        (
            r#"{"packages": {"": {}, "node_modules/a": {"license": "MIT"}}}"#,
            "node_modules/a has no version",
        ),
    ] {
        tree.write("package-lock.json", lock);

        let failures = check_against(tree.root(), &[]);

        assert_eq!(
            failures,
            [Failure::file("package-lock.json", why)],
            "{lock}"
        );
    }
}

#[test]
fn code_14_a_list_of_the_bundle_s_parts_or_a_lock_file_that_the_check_cant_read_fails_with_why() {
    let tree = repository("MIT and Apache-2.0", TWO, TWO, NO_PACKAGES);
    let list = BTreeSet::from(["MIT".to_owned()]);
    let error = tree.text_error(bundled::LIST);
    assert_eq!(
        check_bundled(tree.root(), &[], &list),
        [Failure::file(bundled::LIST, error)]
    );

    tree.write(bundled::LIST, "{}");
    assert_eq!(
        check_bundled(tree.root(), &[], &list),
        [Failure::file(bundled::LIST, "it is no array")]
    );

    tree.write(bundled::LIST, "[]");
    tree.remove(LOCK);
    let error = tree.text_error(LOCK);

    assert_eq!(
        check_bundled(tree.root(), &[], &list),
        [Failure::file(LOCK, error)]
    );
}

#[test]
fn code_14_the_check_fails_at_a_lock_file_that_it_cant_read_for_the_packages_and_for_the_bundle_s_parts()
 {
    let tree = repository("MIT and Apache-2.0", TWO, TWO, NO_PACKAGES);
    tree.write(bundled::LIST, "[]");
    tree.remove(LOCK);
    let error = tree.text_error(LOCK);

    let failures = check(tree.root());

    // The check reads the parts of `CARRIED` and `OWN` too, which fail against this tree.
    let at_the_lock: Vec<&Failure> = failures
        .iter()
        .filter(|failure| failure.path == LOCK)
        .collect();
    let why = Failure::file(LOCK, error);
    assert_eq!(at_the_lock, [&why, &why]);
}
