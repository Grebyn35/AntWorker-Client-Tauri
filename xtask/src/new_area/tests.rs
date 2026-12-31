//! The tests of `new-area`.

use super::*;
use crate::fixture::{Tree, lines, owned};
use crate::walk;

/// The window's composition file, as far as the task reads it.
const MAIN: &str = "import { createRoot } from 'react-dom/client';\nimport { useMembersPage } from './members';\n\nfunction Drawn() {\n  const pages: Pages = {\n    own: pagesOf(),\n    workspace: pagesOf(useMembersPage()),\n    everyWorkspace: pagesOf(),\n    account: pagesOf(),\n  };\n  return pages;\n}\n";

/// A repository in which an area can start, whose documents pass the checks, also with what a new
/// area cites: rules, behaviors of `navigation`, and the acronym of an ID.
fn repository() -> Tree {
    let tree = Tree::repository();
    let rules = |title: &str, ids: &[&str]| {
        let rules: String = ids
            .iter()
            .map(|id| {
                format!("\n### {id} A rule\nA statement.\n- Why: a reason.\n- Check: `review`.\n")
            })
            .collect();
        format!("# {title}\n{rules}")
    };
    tree.write(COMPOSITION, MAIN)
        .write(
            "vite.config.ts",
            "export default defineConfig({\n  test: {\n    include: ['src/**/*.test.{ts,tsx}'],\n  },\n});\n",
        )
        .replace(
            "docs/standards/README.md",
            "| `CODE` | [code.md](code.md) | Code |\n",
            "| `CODE` | [code.md](code.md) | Code |\n| `ARCH` | [architecture.md](architecture.md) | The architecture |\n| `UI` | [ui.md](ui.md) | The window |\n",
        )
        .write(
            "docs/standards/architecture.md",
            &rules("The architecture", &["ARCH-10", "ARCH-12"]),
        )
        .write("docs/standards/ui.md", &rules("The window", &["UI-02", "UI-03"]))
        .replace("docs/architecture.md", "API and CI.", "API, CI and ID.")
        .replace(
            plan::PLAN,
            "| `shell` | The device |\n",
            "| `navigation` | The sidebar |\n| `shell` | The device |\n",
        )
        .write("docs/spec/navigation.md", &spec_of_navigation())
        .write("src/navigation/a.test.ts", &tests_of_navigation())
        .write(
            specs::README,
            "# Area specs\n\n## Specs\n\n- [navigation](navigation.md)\n",
        );
    tree
}

/// The numbers of the behaviors of `navigation`, of which the task's specs cite 3 and 9.
const OF_NAVIGATION: std::ops::RangeInclusive<u32> = 1..=9;

/// A spec of `navigation`, with the behaviors of [`OF_NAVIGATION`].
fn spec_of_navigation() -> String {
    let rows: String = OF_NAVIGATION
        .map(|number| format!("| NAVIGATION-00{number} | A | None | `navigation_00{number}_` |\n"))
        .collect();
    format!(
        "# Navigation\n\n## Purpose\n\nA.\n\n## Boards\n\nNone.\n\n## Behaviors\n\n| ID | Behavior | Rules | Test prefix |\n|---|---|---|---|\n{rows}\n## Design\n\nNone.\n\n## Open design questions\n\nNone.\n"
    )
}

/// A test of each behavior of [`OF_NAVIGATION`].
fn tests_of_navigation() -> String {
    OF_NAVIGATION
        .map(|number| format!("test('navigation_00{number}_a', () => {{}});\n"))
        .collect()
}

fn text(tree: &Tree, path: &str) -> String {
    fs::read_to_string(tree.root().join(path)).expect("the file is read")
}

fn start(tree: &Tree, arguments: &[&str]) -> Result<NewArea, String> {
    started(tree.root(), &owned(arguments), |_, _| Ok(()))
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
fn ops_09_the_repository_s_own_composition_file_takes_a_page_of_each_place() {
    let main = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join(COMPOSITION);
    let main = fs::read_to_string(main).expect("the composition file is read");
    let tree = repository();
    tree.write(COMPOSITION, &main);

    for Place { name, .. } in PLACES {
        start(&tree, &[&format!("notes_{name}"), "Notes", name]).expect("the area starts");
    }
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
    assert_eq!(lines(&refused(tree.root())), Vec::<String>::new());

    for name in ["zoo_notes", "early_notes", "notes"] {
        start(&tree, &[name, "Notes"]).expect("the area starts");
    }

    assert!(text(&tree, plan::PLAN).contains(
        "| `shell` | The device |\n| `zoo_notes` | Notes, a page of the product's own |\n| `early_notes` | Notes, a page of the product's own |\n"
    ));
    assert!(text(&tree, specs::README).ends_with(
        "- [early_notes](early_notes.md)\n- [navigation](navigation.md)\n- [notes](notes.md)\n- [zoo_notes](zoo_notes.md)\n"
    ));
    assert_eq!(lines(&refused(tree.root())), Vec::<String>::new());
}

#[test]
fn ops_09_an_area_that_the_plan_names_already_gets_no_second_row_and_an_empty_contract() {
    let tree = repository();
    let plan = text(&tree, plan::PLAN);

    start(&tree, &["workspaces", "Workspaces"]).expect("the area starts");

    assert_eq!(text(&tree, plan::PLAN), plan);
    assert!(text(&tree, "docs/spec/workspaces.md").contains("## Contract\n\nNone.\n\n## Boards"));
}

#[test]
fn ops_09_a_plan_that_names_an_area_twice_is_refused() {
    let tree = repository();
    let device = "| `shell` | The device |\n";
    tree.replace(plan::PLAN, device, &device.repeat(2));

    start(&tree, &["notes", "Notes"]).expect_err("the area doesn't start");

    assert_eq!(text(&tree, COMPOSITION), MAIN);
}

#[test]
fn ops_09_an_area_starts_where_the_plan_is_gone() {
    let tree = repository();
    tree.remove(plan::PLAN).replace(
        "docs/standards/docs.md",
        ", with [the plan](../plan.md#the-areas)",
        "",
    );

    start(&tree, &["notes", "Notes"]).expect("the area starts");

    assert!(!tree.root().join(plan::PLAN).exists());
    assert!(!text(&tree, "docs/spec/notes.md").contains("## Contract"));
}

/// The text of each file of `tree`, by its path.
fn everything(tree: &Tree) -> Vec<(String, String)> {
    walk::files(tree.root())
        .expect("the files are listed")
        .into_iter()
        .map(|path| {
            let held = text(tree, &path);
            (path, held)
        })
        .collect()
}

#[test]
fn ops_09_an_area_that_the_checks_refuse_changes_nothing() {
    for (arguments, why) in [
        (["doc", "Docs"], "`DOC-001` is no rule"),
        (["adr", "Adr"], "`ADR-001` is no ADR"),
        (["notes", "CSV notes"], "CSV is not spelled out"),
    ] {
        let tree = repository();
        let before = everything(&tree);

        let failed = start(&tree, &arguments).expect_err("the area doesn't start");

        assert!(failed.contains(why), "{failed}");
        assert_eq!(everything(&tree), before);
        assert!(!tree.root().join("src").join(arguments[0]).exists());
    }
}

#[test]
fn ops_09_a_formatter_that_refuses_the_files_changes_nothing() {
    let tree = repository();
    let before = everything(&tree);

    let failed = started(tree.root(), &owned(&["notes", "Notes"]), |root, _| {
        assert!(root.join("src/notes/page.tsx").exists());
        Err("the formatter failed".to_owned())
    })
    .expect_err("the area doesn't start");

    assert_eq!(failed, "the formatter failed\nNothing is changed.");
    assert_eq!(everything(&tree), before);
    assert!(!tree.root().join("src/notes").exists());
}

#[test]
fn ops_09_a_plan_or_a_spec_readme_that_can_t_be_read_changes_nothing() {
    for (path, bytes) in [
        (plan::PLAN, &b"# The plan\n"[..]),
        (specs::README, &[0xff, 0xfe]),
    ] {
        let tree = repository();
        tree.write_bytes(path, bytes);

        start(&tree, &["notes", "Notes"]).expect_err("the area doesn't start");

        assert_eq!(
            fs::read(tree.root().join(path)).expect("it is there"),
            bytes
        );
        assert_eq!(text(&tree, COMPOSITION), MAIN);
        assert!(!tree.root().join("src/notes").exists());
    }
}

#[test]
fn ops_09_a_name_or_a_title_of_another_form_and_an_area_that_is_there_change_nothing() {
    for (arguments, why) in [
        (vec!["notes"], "takes the area's name and its page's title"),
        (
            vec!["notes", "Notes", "own", "more"],
            "takes the area's name and its page's title",
        ),
        (vec!["Notes", "Notes"], "is no name of an area"),
        (vec!["project-notes", "Notes"], "is no name of an area"),
        (vec!["notes", "notes"], "is no title that the task takes"),
        (vec!["notes", "Notes'"], "is no title that the task takes"),
        (vec!["notes", "Notes "], "is no title that the task takes"),
        (
            vec!["notes", "My  notes"],
            "is no title that the task takes",
        ),
        (
            vec!["notes", "Notes", "everyWorkspace"],
            "`everyWorkspace` is no place that the task takes: own, workspace, account.",
        ),
        (vec!["there", "There"], "src/there is there"),
        (vec!["main", "Main"], "src/main.ts is there"),
        (vec!["beside", "Beside"], "src/beside.tsx is there"),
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
            .write("src/beside.tsx", "")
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
        MAIN.replace(" own: pagesOf(),", " own: pagesOf(), own: pagesOf(),"),
        MAIN.replace("import { createRoot } from 'react-dom/client';\n", ""),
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
