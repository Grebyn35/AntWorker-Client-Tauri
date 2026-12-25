//! The tests of `new-area`.

use super::*;
use crate::failure::Failure;
use crate::fixture::{Tree, lines, owned};
use crate::{check_docs, check_tests};

/// The window's composition file, as far as the task reads it.
const MAIN: &str = "import type { Profile, WorkspaceItem } from './contract';\nimport { useMembersPage } from './members';\n\nfunction Drawn() {\n  const pages: Pages = {\n    own: pagesOf(),\n    workspace: pagesOf(useMembersPage()),\n    everyWorkspace: pagesOf(),\n    account: pagesOf(),\n  };\n  return pages;\n}\n";

/// A repository in which an area can start.
fn repository() -> Tree {
    let tree = Tree::repository();
    tree.write(COMPOSITION, MAIN).write(
        specs::README,
        "# Area specs\n\n## Specs\n\n- [members](members.md)\n- [workspaces](workspaces.md)\n",
    );
    tree
}

fn text(tree: &Tree, path: &str) -> String {
    fs::read_to_string(tree.root().join(path)).expect("the file is read")
}

fn start(tree: &Tree, arguments: &[&str]) -> Result<NewArea, String> {
    started(tree.root(), &owned(arguments))
}

#[test]
fn ops_09_an_area_starts_with_a_page_its_words_a_test_and_a_spec_named_for_it() {
    let tree = repository();

    start(&tree, &["project_notes", "Project notes"]).expect("the area starts");

    let index = text(&tree, "src/project_notes/index.ts");
    assert!(index.ends_with("export { useProjectNotesPage } from './page';\n"));
    assert!(text(&tree, "src/project_notes/words.ts").contains("title: 'Project notes',"));
    let page = text(&tree, "src/project_notes/page.tsx");
    assert!(page.contains("export function useProjectNotesPage(): Page {"));
    assert!(page.contains("key: 'project_notes'"));
    let test = text(&tree, "src/project_notes/page.test.ts");
    assert!(test.contains("test('project_notes_001_"));
    let spec = text(&tree, "docs/spec/project_notes.md");
    assert!(spec.contains("| PROJECT_NOTES-001 |") && spec.contains("| `project_notes_001_` |"));
    for file in [index, page, test, spec] {
        for unfilled in [
            "{area}",
            "{AREA}",
            "{Area}",
            "{title}",
            "{place}",
            "{a page}",
            "{entry}",
            "{navigation}",
            "{of the test}",
            "{contract}",
            "{imported}",
            "{opened}",
        ] {
            assert!(!file.contains(unfilled), "{file}");
        }
    }
}

#[test]
fn ops_09_a_title_has_up_to_40_letters_digits_and_spaces() {
    let longest = format!("Top 10 {}", "a".repeat(33));
    for (title, starts) in [(longest.clone(), true), (longest + "a", false)] {
        let tree = repository();

        assert_eq!(start(&tree, &["notes", &title]).is_ok(), starts, "{title}");
    }
}

#[test]
fn ops_09_the_composition_file_takes_each_page_after_those_of_its_place_and_among_the_own_where_none_is_named()
 {
    let tree = repository();

    for arguments in [
        &["notes", "Notes"][..],
        &["project_notes", "Project notes", "own"],
        &["files", "Files", "workspace"],
        &["api_tokens", "API tokens", "account"],
    ] {
        start(&tree, arguments).expect("the area starts");
    }

    let main = text(&tree, COMPOSITION);
    assert!(
        main.contains(
            "    own: pagesOf(useNotesPage(), useProjectNotesPage()),
    workspace: pagesOf(useMembersPage(), useFilesPage()),
    everyWorkspace: pagesOf(),
    account: pagesOf(useApiTokensPage()),
"
        ),
        "{main}"
    );
    assert!(main.contains("import { useNotesPage } from './notes';\n"));
    assert!(main.contains("import { useProjectNotesPage } from './project_notes';\n"));
}

#[test]
fn ops_09_the_composition_file_takes_the_page_where_the_formatter_broke_the_list() {
    let tree = repository();
    tree.write(
        COMPOSITION,
        &MAIN.replace(
            "pagesOf(useMembersPage()),",
            "pagesOf(\n      useMembersPage(),\n      useFilesPage(),\n    ),",
        ),
    );

    start(&tree, &["notes", "Notes", "workspace"]).expect("the area starts");

    let main = text(&tree, COMPOSITION);
    assert!(
        main.contains("workspace: pagesOf(useMembersPage(), useFilesPage(), useNotesPage()),"),
        "{main}"
    );
}

#[test]
fn ops_09_the_test_and_the_spec_say_where_the_pages_entry_stands() {
    for (place, navigation, entry, a_page) in [
        (
            "own",
            "The fork's own pages",
            "| The sidebar of an open workspace holds, among the product's own pages (NAVIGATION-003), the entry `Notes`,",
            "Notes: a page of the product's own.",
        ),
        (
            "workspace",
            "This workspace",
            "| The sidebar of an open workspace holds, in its section `Workspace` (NAVIGATION-003), the entry `Notes`,",
            "Notes: a page of the open workspace.",
        ),
        (
            "account",
            "Account",
            "| The Account sidebar holds (NAVIGATION-009) the entry `Notes`,",
            "Notes: a page of the account.",
        ),
    ] {
        let tree = repository();

        start(&tree, &["notes", "Notes", place]).expect("the area starts");

        let test = text(&tree, "src/notes/page.test.ts");
        assert!(
            test.contains(&format!("{{ name: \"{navigation}\" }}")),
            "{test}"
        );
        assert_eq!(test.contains("await toAccount();"), place == "account");
        let spec = text(&tree, "docs/spec/notes.md");
        assert!(spec.contains(entry) && spec.contains(a_page), "{spec}");
    }
}

#[test]
fn ops_09_the_documents_name_the_area_and_hold_to_the_checks() {
    let tree = repository();
    for area in ["members", "workspaces"] {
        tree.write(&format!("docs/spec/{area}.md"), &text_of_a_spec(area))
            .write(
                &format!("src/{area}/a.test.ts"),
                &format!("test('{area}_001_a', () => {{}});\n"),
            );
    }
    let before = documents(&tree);

    start(&tree, &["notes", "Notes"]).expect("the area starts");

    assert!(
        text(&tree, plan::PLAN).contains(
            "| `shell` | The device |\n| `notes` | Notes, a page of the product's own |\n"
        )
    );
    assert!(text(&tree, specs::README).ends_with(
        "- [members](members.md)\n- [notes](notes.md)\n- [workspaces](workspaces.md)\n"
    ));
    let after: Vec<String> = documents(&tree)
        .into_iter()
        .filter(|line| !before.contains(line))
        .collect();
    // The fixture holds neither the rules and the other spec that the new one cites, nor a glossary
    // that lists the acronym `ID`.
    let of_the_fixture = |line: &String| line.contains("(DOC-12)") || line.contains("(DOC-06)");
    assert_eq!(
        after
            .iter()
            .filter(|line| !of_the_fixture(line))
            .collect::<Vec<_>>(),
        Vec::<&String>::new()
    );
}

/// A spec of `area` that holds one behavior.
fn text_of_a_spec(area: &str) -> String {
    let id = area.to_uppercase();
    format!(
        "# {area}\n\n## Purpose\n\nA.\n\n## Boards\n\nNone.\n\n## Behaviors\n\n| ID | Behavior | Rules | Test prefix |\n|---|---|---|---|\n| {id}-001 | A | None | `{area}_001_` |\n\n## Design\n\nNone.\n\n## Open design questions\n\nNone.\n"
    )
}

/// What the checks of the documents and of the tests say of `tree`.
fn documents(tree: &Tree) -> Vec<String> {
    let failures: Vec<Failure> = [
        check_docs::check(tree.root()),
        check_tests::check(tree.root()),
    ]
    .concat();
    lines(&failures)
}

#[test]
fn ops_09_an_area_that_the_plan_names_already_gets_no_second_row_and_an_empty_contract() {
    let tree = repository();
    let plan = text(&tree, plan::PLAN);

    start(&tree, &["members", "Members"]).expect("the area starts");

    assert_eq!(text(&tree, plan::PLAN), plan);
    assert!(text(&tree, "docs/spec/members.md").contains("## Contract\n\nNone.\n\n## Boards"));
    assert_eq!(
        text(&tree, specs::README).matches("(members.md)").count(),
        1
    );
}

#[test]
fn ops_09_a_name_or_a_title_of_another_form_and_an_area_that_is_there_change_nothing() {
    for (arguments, why) in [
        (vec!["notes"], "takes the area's name and its page's title"),
        (vec!["Notes", "Notes"], "is no name of an area"),
        (vec!["project-notes", "Notes"], "is no name of an area"),
        (vec!["notes", "notes"], "is no title that the task takes"),
        (vec!["notes", "Notes'"], "is no title that the task takes"),
        (vec!["notes", "Notes "], "is no title that the task takes"),
        (
            vec!["notes", "Notes", "everyWorkspace"],
            "`everyWorkspace` is no place that the task takes: own, workspace, account.",
        ),
        (vec!["there", "There"], "src/there is there"),
        (vec!["main", "Main"], "src/main.ts is there"),
        (
            vec!["of_the_shell", "There"],
            "src-tauri/src/of_the_shell is there",
        ),
        (
            vec!["with_a_spec", "There"],
            "docs/spec/with_a_spec.md is there",
        ),
    ] {
        let tree = repository();
        tree.write("src/there/index.ts", "")
            .write("src-tauri/src/of_the_shell/mod.rs", "")
            .write("docs/spec/with_a_spec.md", "");

        let failed = start(&tree, &arguments).expect_err("the area doesn't start");

        assert!(failed.contains(why), "{failed}");
        assert_eq!(text(&tree, COMPOSITION), MAIN);
        assert!(!tree.root().join("src/notes").exists());
    }
}

#[test]
fn ops_09_a_composition_file_of_another_form_changes_nothing() {
    for main in [
        MAIN.replace(" own: pagesOf(", " theirs: pagesOf("),
        MAIN.replace(
            "import type { Profile, WorkspaceItem } from './contract';\n",
            "",
        ),
    ] {
        let tree = repository();
        tree.write(COMPOSITION, &main);
        let plan = text(&tree, plan::PLAN);

        let failed = start(&tree, &["notes", "Notes"]).expect_err("the area doesn't start");

        assert!(failed.starts_with("src/main.ts holds `"), "{failed}");
        assert_eq!(text(&tree, plan::PLAN), plan);
        assert!(!tree.root().join("src/notes").exists());
    }
}
