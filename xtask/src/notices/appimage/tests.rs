use super::*;
use crate::fixture::Tree;

/// A list of two packages and a tool, as the file of [`FILES`] gives it, with a second line of
/// the first package.
const LIST: &str = "# The list.\n\nliba1: usr/lib/liba.so.1\nlibb2 : usr/lib/libb.so.2 usr/lib/libb-x.so.2 \n[toolc]: AppRun\nliba1: usr/lib/a/module.so\n";

/// The packages of `owned`, each with its files.
fn packages(owned: &[Owned]) -> Vec<(&str, &[String])> {
    owned
        .iter()
        .filter_map(|each| match &each.owner {
            Owner::Package(package) => Some((package.as_str(), each.files.as_slice())),
            Owner::Tool(_) => None,
        })
        .collect()
}

#[test]
fn code_12_the_list_of_the_appimages_files_gives_each_owner_with_its_files() {
    let owned = listed(LIST).expect("the owners");

    assert_eq!(
        owned,
        [
            Owned {
                owner: Owner::Package("liba1".to_owned()),
                files: vec![
                    "usr/lib/liba.so.1".to_owned(),
                    "usr/lib/a/module.so".to_owned()
                ],
            },
            Owned {
                owner: Owner::Package("libb2".to_owned()),
                files: vec![
                    "usr/lib/libb.so.2".to_owned(),
                    "usr/lib/libb-x.so.2".to_owned()
                ],
            },
            Owned {
                owner: Owner::Tool("toolc".to_owned()),
                files: vec!["AppRun".to_owned()],
            },
        ]
    );
}

#[test]
fn code_12_a_line_of_the_list_that_names_no_owner_or_no_path_fails_it() {
    for line in [
        "liba.so.1",
        ": liba.so.1",
        "lib a: liba.so.1",
        "../a: liba.so.1",
        "[]: AppRun",
        "[a b]: AppRun",
        "[a: AppRun",
        "a]: AppRun",
        "[[a]]: AppRun",
        "liba1:",
        "liba1: /usr/lib/liba.so.1",
        "liba1: usr/../liba.so.1",
        "liba1: usr/./liba.so.1",
        "liba1: usr//liba.so.1",
        "liba1: usr/lib/",
    ] {
        let error = listed(&format!("liba1: usr/lib/liba.so.1\n{line}\n")).expect_err(line);

        assert!(error.contains(line), "{line}: {error}");
    }
}

/// The source packages of the two packages of [`LIST`], as [`sources_of`] gives them.
fn sources() -> BTreeMap<String, (String, String)> {
    sources_of("liba1 a 1.0-1\nlibb2 b-src 2.0-3ubuntu1\n").expect("the sources")
}

#[test]
fn code_12_the_word_on_the_systems_files_names_the_system_ubuntus_archive_and_each_package() {
    let release =
        "NAME=\"Ubuntu\"\nPRETTY_NAME=\"Ubuntu 22.04.5 LTS\"\nID=ubuntu\nPRETTY_NAME=\"Other\"\n";
    let owned = listed(LIST).expect("the owners");

    let word = of_the_system(release, &packages(&owned), &sources()).expect("the word");

    assert!(
        word.contains("built on, Ubuntu 22.04.5 LTS, so that"),
        "{word}"
    );
    assert!(
        word.contains("https://launchpad.net/ubuntu/+source/"),
        "{word}"
    );
    assert!(
        word.ends_with(
            "\n\nliba1, of a 1.0-1: usr/lib/liba.so.1 usr/lib/a/module.so\nlibb2, of b-src 2.0-3ubuntu1: usr/lib/libb.so.2 usr/lib/libb-x.so.2\n"
        ),
        "{word}"
    );
}

#[test]
fn code_12_the_word_on_the_files_of_a_system_that_is_not_ubuntu_names_no_address() {
    let release = "PRETTY_NAME='Debian GNU/Linux 12 (bookworm)'\nID=debian\nID_LIKE=ubuntu\n";

    let word = of_the_system(release, &[], &sources()).expect("the word");

    assert!(
        word.contains("built on, Debian GNU/Linux 12 (bookworm), so that"),
        "{word}"
    );
    assert!(!word.contains("launchpad"), "{word}");
}

#[test]
fn code_12_a_system_that_names_no_pretty_name_fails_the_word_on_its_files() {
    let error = of_the_system("NAME=Ubuntu\nID=ubuntu\nPRETTY_NAMES=x\n", &[], &sources())
        .expect_err("refused");

    assert!(error.contains("PRETTY_NAME"), "{error}");
}

#[test]
fn code_12_a_package_whose_source_dpkg_query_doesnt_name_fails_the_word() {
    let owned = listed("liba1: liba.so.1\nlibc3: libc.so.3\n").expect("the owners");

    let error =
        of_the_system("PRETTY_NAME=x\n", &packages(&owned), &sources()).expect_err("refused");

    assert!(error.contains("libc3"), "{error}");
}

#[test]
fn code_12_what_dpkg_query_prints_gives_each_package_its_source_and_version() {
    let sources = sources_of("liba1 a 1.0-1\n\nliba1 a 1.0-1\n").expect("the sources");

    assert_eq!(
        sources.get("liba1"),
        Some(&("a".to_owned(), "1.0-1".to_owned()))
    );
    assert_eq!(sources.len(), 1);
}

#[test]
fn code_12_a_line_of_dpkg_query_that_is_not_three_words_or_names_a_package_twice_fails() {
    for printed in [
        "liba1 a\n",
        "liba1 a 1.0-1 extra\n",
        "liba1 a 1.0-1\nliba1 a 1.0-2\n",
    ] {
        let error = sources_of(printed).expect_err(printed);

        assert!(error.contains("liba1"), "{printed}: {error}");
    }
}

/// A tree that holds the license texts of the runtime and of the tools `toolc` and `toold`.
fn texts() -> Tree {
    let tree = Tree::empty();
    tree.write(
        &format!("{LICENSES}/runtime.txt"),
        "==== MIT ====\nThe runtime.\n",
    )
    .write(&format!("{LICENSES}/toolc.txt"), "==== MIT ====\nTool c.\n")
    .write(
        &format!("{LICENSES}/toold.txt"),
        "==== Zlib ====\nTool d.\n",
    );
    tree
}

#[test]
fn code_12_the_notices_of_the_appimage_tools_hold_the_runtimes_text_and_each_tools_with_its_files()
{
    let tree = texts();
    let files = ["AppRun".to_owned(), "usr/a.cache".to_owned()];
    let other = ["AppRun.wrapped".to_owned()];

    let notices =
        of_the_tools(tree.root(), &[("toolc", &files), ("toold", &other)]).expect("the notices");

    assert!(
        notices.starts_with("The license texts of the AppImage tools' parts"),
        "{notices}"
    );
    assert!(
        notices.ends_with(
            "\nFiles: the runtime, at the head of the .AppImage\n==== MIT ====\nThe runtime.\n\nFiles: AppRun usr/a.cache\n==== MIT ====\nTool c.\n\nFiles: AppRun.wrapped\n==== Zlib ====\nTool d.\n"
        ),
        "{notices}"
    );
}

#[test]
fn code_12_a_tool_of_the_list_without_its_text_fails_the_notices() {
    let files = ["AppRun".to_owned()];
    let tree = texts();
    tree.remove(&format!("{LICENSES}/toold.txt"));

    let error =
        of_the_tools(tree.root(), &[("toolc", &files), ("toold", &files)]).expect_err("refused");

    assert!(error.contains("toold.txt"), "{error}");
}

#[test]
fn code_12_the_notices_of_the_appimage_tools_without_the_runtimes_text_fail() {
    let files = ["AppRun".to_owned()];
    let tree = texts();
    tree.remove(&format!("{LICENSES}/runtime.txt"));

    let error =
        of_the_tools(tree.root(), &[("toolc", &files), ("toold", &files)]).expect_err("refused");

    assert!(error.contains("runtime.txt"), "{error}");
}

#[test]
fn code_12_a_text_of_no_tool_of_the_list_fails_the_notices() {
    let files = ["AppRun".to_owned()];
    let tree = texts();

    let error = of_the_tools(tree.root(), &[("toolc", &files)]).expect_err("refused");

    assert!(error.contains("toold.txt"), "{error}");
}

#[test]
fn code_12_a_file_of_the_tools_texts_that_is_no_text_fails_the_notices() {
    let files = ["AppRun".to_owned()];
    let tree = texts();
    tree.write(&format!("{LICENSES}/toolc.md"), "Tool c.\n");

    let error =
        of_the_tools(tree.root(), &[("toolc", &files), ("toold", &files)]).expect_err("refused");

    assert!(error.contains("toolc.md"), "{error}");
}

/// A lock file that pins Tauri's command line at `version`.
fn lock(version: &str) -> String {
    format!(
        "{{\"packages\": {{\"\": {{}}, \"node_modules/@tauri-apps/cli\": {{\"version\": \"{version}\"}}}}}}"
    )
}

#[test]
fn code_12_the_tools_texts_hold_for_the_command_line_that_they_were_read_for() {
    let pinned = lock(TOOLS_READ_FOR);

    let read = read_for_the_cli(&pinned);

    assert_eq!(read, Ok(()));
}

#[test]
fn code_12_another_version_of_the_command_line_or_none_fails_the_tools_texts() {
    for (lock, named) in [
        (lock("2.99.0"), "2.99.0"),
        ("{\"packages\": {}}".to_owned(), "no version"),
        (
            "{\"packages\": {\"node_modules/@tauri-apps/cli\": {\"version\": 2}}}".to_owned(),
            "no version",
        ),
        ("not json".to_owned(), "package-lock.json: "),
    ] {
        let error = read_for_the_cli(&lock).expect_err(&lock);

        assert!(error.contains(named), "{lock}: {error}");
    }
}
