use super::{PLAN, read};
use crate::fixture::{Tree, assert_failures};
use crate::repo;
use crate::walk;

#[test]
fn doc_14_the_areas_and_their_rows_are_read_from_the_plan() {
    let tree = Tree::repository();
    let (plan, failures) = read(tree.root()).expect("the plan exists");
    assert!(failures.is_empty(), "{failures:?}");
    let areas: Vec<(&str, bool)> = plan
        .areas
        .iter()
        .map(|area| (area.name.as_str(), area.holds_contract))
        .collect();
    assert_eq!(
        areas,
        [("members", true), ("workspaces", true), ("shell", false)]
    );
    let rows: Vec<(usize, Vec<String>, Vec<String>)> = plan
        .rows
        .iter()
        .map(|row| (row.line, row.operations.clone(), row.frames.clone()))
        .collect();
    assert_eq!(
        rows,
        [
            (
                7,
                vec![
                    "GET /v1/members".to_owned(),
                    "DELETE /v1/members/{id}".to_owned()
                ],
                vec!["member.joined".to_owned()]
            ),
            (8, vec!["GET /v1/workspaces".to_owned()], vec![]),
        ]
    );
}

#[test]
fn doc_14_without_the_plan_the_areas_are_the_specs() {
    let tree = Tree::repository();
    tree.remove(PLAN)
        .write("docs/spec/sign_in.md", "")
        .write("docs/spec/shell.md", "");
    assert!(read(tree.root()).is_none());
    let files = walk::files(tree.root()).expect("the tree is read");
    assert_eq!(
        repo::areas(tree.root(), &files),
        (vec!["shell".to_owned(), "sign_in".to_owned()], vec![])
    );
}

#[test]
fn doc_14_a_plan_whose_areas_the_check_cannot_read_fails() {
    for (old, new, failure) in [
        (
            "## The areas",
            "## Areas",
            "docs/plan.md: the plan has no one section `## The areas`, which gives the areas",
        ),
        (
            "| `shell` | The device |",
            "| `shell` | The device |\n\n| Area | Notes |\n|---|---|\n| `x` | y |",
            "docs/plan.md:3: the section's tables are not one of [\"Area\", \"Holds\", \"Operations\", \"Frames\"] and then one of [\"Area\", \"Holds\"]",
        ),
        (
            "| Area | Holds |\n",
            "| Area | Holds | Notes |\n",
            "docs/plan.md:13: a table's second line is no delimiter row of as many cells as its header",
        ),
        (
            "| `shell` |",
            "| `members` |",
            "docs/plan.md:14: a second row of the area `members`",
        ),
        (
            "| `shell` |",
            "| `Shell` |",
            "docs/plan.md:14: the cell ``Shell`` is no area's name in code font",
        ),
        (
            "| `shell` |",
            "| `sign-in` |",
            "docs/plan.md:14: the cell ``sign-in`` is no area's name in code font",
        ),
        (
            "| `shell` |",
            "| `a`, `b` |",
            "docs/plan.md:14: the cell ``a`, `b`` is no area's name in code font",
        ),
        (
            "| `member.joined` |",
            "| member.joined |",
            "docs/plan.md:7: `member.joined` in the column Frames is no span of code font",
        ),
    ] {
        let tree = Tree::repository();
        tree.replace(PLAN, old, new);
        let (_, failures) = read(tree.root()).expect("the plan exists");
        assert_failures(&failures, &[failure]);
    }
}

#[test]
fn doc_14_a_row_that_the_check_cannot_read_leaves_the_others() {
    let tree = Tree::repository();
    tree.replace(PLAN, "`GET /v1/workspaces` |", "`GET /v1/workspaces`<br> |");
    tree.replace(PLAN, "| `shell` |", "| shell |");
    let (plan, failures) = read(tree.root()).expect("the plan exists");
    assert_failures(
        &failures,
        &[
            "docs/plan.md:8: an empty item in the column Operations is no span of code font",
            "docs/plan.md:14: the cell `shell` is no area's name in code font",
        ],
    );
    let areas: Vec<&str> = plan.areas.iter().map(|area| area.name.as_str()).collect();
    assert_eq!(areas, ["members", "workspaces"]);
    let operations: Vec<usize> = plan.rows.iter().map(|row| row.operations.len()).collect();
    assert_eq!(
        operations,
        [2, 0],
        "the cell that can't be read gives no item"
    );
}
