use super::check;
use crate::fixture::{Tree, assert_failures};

const PLAN: &str = "docs/plan.md";
const UNUSED: &str = "contract/unused.json";

/// The line of the members' row in the plan of the repository.
const MEMBERS_ROW: usize = 7;

#[test]
fn doc_14_a_contract_whose_items_each_stand_once_passes() {
    assert_failures(&check(Tree::repository().root()), &[]);
}

#[test]
fn doc_14_an_item_that_stands_nowhere_fails() {
    let tree = Tree::repository();
    tree.replace(PLAN, "`GET /v1/members`<br>", "");
    tree.replace(PLAN, "| `member.joined` |", "| |");
    assert_failures(
        &check(tree.root()),
        &[
            "contract/openapi.json:3: `GET /v1/members` stands in no row of the plan, no spec's Contract section and not in contract/unused.json",
            "contract/openapi.json:10: `member.joined` stands in no row of the plan, no spec's Contract section and not in contract/unused.json",
        ],
    );
}

#[test]
fn doc_14_an_item_that_stands_in_two_places_fails() {
    let tree = Tree::repository();
    tree.replace(
        UNUSED,
        "\"operations\": [",
        "\"operations\": [{ \"operation\": \"GET /v1/members\", \"reason\": \"Twice.\" }, ",
    );
    tree.write(
        "docs/spec/members.md",
        "## Purpose\n\nA.\n\n## Contract\n\n| Item | Behaviors |\n|---|---|\n| `member.joined` | |\n| `member.joined` | |\n\n## Boards\n",
    );
    let unnamed = |line: usize| {
        format!(
            "docs/spec/members.md:{line}: `member.joined` stands in the section Contract, and no behavior names it in code font (DOC-14)"
        )
    };
    assert_failures(
        &check(tree.root()),
        &[
            &format!(
                "contract/unused.json:2: `GET /v1/members` stands here and at {PLAN}:{MEMBERS_ROW}: it stands in one place"
            ),
            &format!(
                "docs/spec/members.md:9: `member.joined` stands here and at {PLAN}:{MEMBERS_ROW}: it stands in one place"
            ),
            &format!(
                "docs/spec/members.md:10: `member.joined` stands here and at {PLAN}:{MEMBERS_ROW}: it stands in one place"
            ),
            &unnamed(9),
            &unnamed(10),
        ],
    );
}

#[test]
fn doc_14_an_item_twice_in_one_row_fails() {
    let tree = Tree::repository();
    tree.replace(
        PLAN,
        "`GET /v1/workspaces`",
        "`GET /v1/workspaces`<br>`GET /v1/workspaces`",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "docs/plan.md:8: `GET /v1/workspaces` stands here and at docs/plan.md:8: it stands in one place",
        ],
    );
}

#[test]
fn doc_14_an_item_that_the_contract_doesnt_hold_fails() {
    let tree = Tree::repository();
    tree.replace(
        PLAN,
        "`GET /v1/workspaces`",
        "`GET /v1/workspaces`<br>`PUT /v1/workspaces`<br>`workspace.updated`",
    );
    tree.replace(
        PLAN,
        "| `member.joined` |",
        "| `member.joined`<br>`member.renamed` |",
    );
    tree.write("docs/spec/members.md", "## Contract\n\n`PATCH /v1/members` and `GET /v1/members/{id}` with `request.not_found` and `member.joined2`.\n");
    tree.replace(
        UNUSED,
        "\"frame\": \"member.left\"",
        "\"frame\": \"member.gone\"",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "docs/plan.md:8: `PUT /v1/workspaces` is no operation of the contract",
            "docs/plan.md:8: `workspace.updated` is no operation of the contract",
            &format!("docs/plan.md:{MEMBERS_ROW}: `member.renamed` is no frame of the contract"),
            "docs/spec/members.md:3: `PATCH /v1/members` is no operation of the contract",
            "docs/spec/members.md:3: `GET /v1/members/{id}` is no operation of the contract",
            "contract/unused.json:3: `member.gone` is no frame of the contract",
            "contract/openapi.json:11: `member.left` stands in no row of the plan, no spec's Contract section and not in contract/unused.json",
        ],
    );
}

#[test]
fn doc_14_an_operation_listed_as_a_frame_or_a_frame_as_an_operation_fails() {
    let tree = Tree::repository();
    tree.write(
        UNUSED,
        r#"{
  "operations": [{ "operation": "member.left", "reason": "A frame." }],
  "frames": [{ "frame": "POST /v1/workspaces", "reason": "An operation." }]
}
"#,
    );
    assert_failures(
        &check(tree.root()),
        &[
            "contract/unused.json:2: `member.left` is no operation of the contract",
            "contract/unused.json:3: `POST /v1/workspaces` is no frame of the contract",
            "contract/openapi.json:5: `POST /v1/workspaces` stands in no row of the plan, no spec's Contract section and not in contract/unused.json",
            "contract/openapi.json:11: `member.left` stands in no row of the plan, no spec's Contract section and not in contract/unused.json",
        ],
    );
}

#[test]
fn doc_14_a_spec_names_its_items_in_its_contract_section_alone() {
    let tree = Tree::repository();
    tree.replace(PLAN, "`GET /v1/members`<br>`DELETE /v1/members/{id}`", "");
    tree.write(
        "docs/spec/members.md",
        "## Contract\n\n- `GET /v1/members`: MEMBERS-001\n- `DELETE /v1/members/{id}`, `members_001_`, `GET`: MEMBERS-002\n\n```\n`GET /v1/members`\n```\n\n## Behaviors\n\n`GET /v1/workspaces` is used too.\n",
    );
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn doc_14_a_span_of_a_spec_that_starts_with_a_method_and_has_no_operations_form_fails() {
    let tree = Tree::repository();
    tree.write(
        "docs/spec/members.md",
        "## Contract\n\n`GET /v1/members extra`, `GET\t/v1/members`, `POST  /v1/workspaces`, `DELETE members`, `GET` and `member.joined2`.\n",
    );
    let failure = |span: &str| {
        format!(
            "docs/spec/members.md:3: `{span}` is no operation that the check reads: a method, one space and a path that starts with `/` and holds no white space"
        )
    };
    assert_failures(
        &check(tree.root()),
        &[
            &failure("GET /v1/members extra"),
            &failure("GET\t/v1/members"),
            &failure("POST  /v1/workspaces"),
            &failure("DELETE members"),
        ],
    );
}

#[test]
fn doc_14_the_plan_is_not_read_once_it_is_gone() {
    let tree = Tree::repository();
    tree.remove(PLAN);
    let failures = check(tree.root());
    assert_eq!(failures.len(), 4, "{failures:?}");
    assert!(
        failures
            .iter()
            .all(|failure| failure.path == "contract/openapi.json"),
        "{failures:?}"
    );
}

#[test]
fn doc_14_a_cell_of_the_plan_that_the_check_cannot_read_fails() {
    let tree = Tree::repository();
    tree.replace(
        PLAN,
        "`GET /v1/workspaces` |",
        "`GET /v1/workspaces`, `POST /v1/workspaces` |",
    );
    let failures = check(tree.root());
    assert!(
        failures.contains(&crate::failure::Failure::at(
            PLAN,
            8,
            "``GET /v1/workspaces`, `POST /v1/workspaces`` in the column Operations is no span of code font"
        )),
        "{failures:?}"
    );
}

#[test]
fn doc_14_a_list_of_unused_items_of_another_form_fails() {
    for (text, failure) in [
        (
            "{}",
            "contract/unused.json: is no object of only the lists `operations` and `frames`",
        ),
        (
            "[]",
            "contract/unused.json: is no object of only the lists `operations` and `frames`",
        ),
        (
            "{ \"operations\": [], \"frames\": {} }",
            "contract/unused.json: is no object of only the lists `operations` and `frames`",
        ),
        (
            "{ \"operations\": [], \"frames\": [], \"notes\": [] }",
            "contract/unused.json: is no object of only the lists `operations` and `frames`",
        ),
        (
            "{ \"operations\": [{ \"operation\": \"POST /v1/workspaces\", \"reason\": \" \" }], \"frames\": [] }",
            "contract/unused.json:1: the entry {\"operation\":\"POST /v1/workspaces\",\"reason\":\" \"} of `operations` has an empty `reason`",
        ),
        (
            "{ \"operations\": [{ \"operation\": \"POST /v1/workspaces\", \"reason\": \"\\t\\n\" }], \"frames\": [] }",
            "contract/unused.json:1: the entry {\"operation\":\"POST /v1/workspaces\",\"reason\":\"\\t\\n\"} of `operations` has an empty `reason`",
        ),
        (
            "{ \"operations\": [{ \"operation\": \"POST /v1/workspaces\" }], \"frames\": [] }",
            "contract/unused.json:1: the entry {\"operation\":\"POST /v1/workspaces\"} of `operations` is no object of only the item and its `reason`",
        ),
        (
            "{ \"operations\": [{ \"operation\": \"POST /v1/workspaces\", \"why\": \"x\" }], \"frames\": [] }",
            "contract/unused.json:1: the entry {\"operation\":\"POST /v1/workspaces\",\"why\":\"x\"} of `operations` has no `reason` as a string",
        ),
        (
            "{ \"operations\": [{ \"operation\": 7, \"reason\": \"x\" }], \"frames\": [] }",
            "contract/unused.json: the entry {\"operation\":7,\"reason\":\"x\"} of `operations` names no item as a string",
        ),
        (
            "{ \"operations\": [{ \"operation\": \"POST /v1/workspaces\", \"reason\": 1 }], \"frames\": [] }",
            "contract/unused.json:1: the entry {\"operation\":\"POST /v1/workspaces\",\"reason\":1} of `operations` has no `reason` as a string",
        ),
    ] {
        let tree = Tree::repository();
        tree.write(UNUSED, text);
        let failures = check(tree.root());
        assert!(
            failures.iter().any(|found| found.to_string() == failure),
            "{text}: {failures:?}"
        );
    }
}

#[test]
fn doc_14_a_missing_list_of_unused_items_fails() {
    let tree = Tree::repository();
    tree.remove(UNUSED);
    let failures = check(tree.root());
    assert!(
        failures
            .iter()
            .any(|failure| failure.path == UNUSED && failure.line.is_none()),
        "{failures:?}"
    );
}

#[test]
fn doc_14_frames_are_read_from_their_schemas() {
    for (frames, failure) in [
        (
            r##"[{ "$ref": "#/components/schemas/Two" }]"##,
            r##"contract/openapi.json: the frame {"$ref":"#/components/schemas/Two"} names no schema whose property `event` has a `const` or one `enum`"##,
        ),
        (
            r##"[{ "$ref": "#/components/schemas/Gone" }]"##,
            r##"contract/openapi.json: the frame {"$ref":"#/components/schemas/Gone"} names no schema whose property `event` has a `const` or one `enum`"##,
        ),
        (
            "{}",
            "contract/openapi.json: has no list `components.schemas.Frame.oneOf`",
        ),
    ] {
        let tree = Tree::repository();
        tree.replace(
            "contract/openapi.json",
            r##"[{ "$ref": "#/components/schemas/Joined" }, { "$ref": "#/components/schemas/Left" }]"##,
            frames,
        );
        tree.replace("contract/openapi.json", "\"Left\": {", "\"Two\": { \"properties\": { \"event\": { \"enum\": [\"a.b\", \"c.d\"] } } },\n      \"Left\": {");
        assert_failures(&check(tree.root()), &[failure]);
    }
}

#[test]
fn doc_14_files_whose_lines_end_with_a_carriage_return_are_read_alike() {
    let tree = Tree::repository();
    tree.windows_line_ends();
    assert_failures(&check(tree.root()), &[]);
    tree.replace(PLAN, "`GET /v1/members`<br>", "");
    assert_failures(
        &check(tree.root()),
        &[
            "contract/openapi.json:3: `GET /v1/members` stands in no row of the plan, no spec's Contract section and not in contract/unused.json",
        ],
    );
}

/// A spec of `members` whose Contract section lists `listed` for `GET /v1/members`, and whose
/// behaviors 001, 002, 004, 005 and 006 name the operation, of which 006 stands first.
fn members_listing(listed: &str) -> String {
    let rows: String = [
        (6, "Waits for `GET /v1/members`"),
        (1, "Reads `GET /v1/members`"),
        (2, "Sends `GET /v1/members` again"),
        (3, "Reads the page of 001 again, and `GET /v1/members/{id}`"),
        (4, "Reads each page of `GET /v1/members`"),
        (5, "Sends no `GET /v1/members`"),
    ]
    .map(|(number, says)| {
        format!("| MEMBERS-00{number} | {says} | None | `members_00{number}_` |\n")
    })
    .concat();
    format!(
        "## Contract\n\n| Operation | Behaviors |\n|---|---|\n| `GET /v1/members` | {listed} |\n\n## Boards\n\nNone.\n\n## Behaviors\n\n| ID | Behavior | Rules | Test prefix |\n|---|---|---|---|\n{rows}"
    )
}

#[test]
fn doc_14_a_table_of_a_contract_section_that_can_t_be_read_fails() {
    let tree = Tree::repository();
    tree.replace(PLAN, "`GET /v1/members`<br>", "");
    let spec = members_listing("MEMBERS-001").replacen("|---|---|\n", "|---|\n", 1);
    tree.write("docs/spec/members.md", &spec);

    assert_failures(
        &check(tree.root()),
        &[
            "docs/spec/members.md:4: a table's second line is no delimiter row of as many cells as its header",
        ],
    );
}

#[test]
fn doc_14_a_row_of_a_contract_section_lists_the_behaviors_that_name_its_item_and_no_other() {
    let tree = Tree::repository();
    tree.replace(PLAN, "`GET /v1/members`<br>", "");
    let right = "MEMBERS-001, MEMBERS-002, MEMBERS-004 to MEMBERS-006";
    tree.write("docs/spec/members.md", &members_listing(right));
    assert_failures(&check(tree.root()), &[]);

    for wrong in [
        "MEMBERS-001 to MEMBERS-006",
        "MEMBERS-001, MEMBERS-002, MEMBERS-004, MEMBERS-005, MEMBERS-006",
        "MEMBERS-001, MEMBERS-002",
        "",
    ] {
        tree.write("docs/spec/members.md", &members_listing(wrong));
        assert_failures(
            &check(tree.root()),
            &[&format!(
                "docs/spec/members.md:5: the row of `GET /v1/members` lists `{wrong}`, where the behaviors that name it in code font are `{right}` (DOC-14)"
            )],
        );
    }
}

#[test]
fn doc_14_each_row_of_each_table_of_a_contract_section_is_read() {
    let tree = Tree::repository();
    tree.replace(
        PLAN,
        "`GET /v1/members`<br>`DELETE /v1/members/{id}` | `member.joined`",
        " | ",
    )
    .write(
        "docs/spec/members.md",
        "## Contract\n\n| Operation | Behaviors |\n|---|---|\n| `GET /v1/members` | MEMBERS-001 |\n| `DELETE /v1/members/{id}` | MEMBERS-001 |\n\n| Frame | Behaviors |\n|---|---|\n| `member.joined` | MEMBERS-001 |\n\n## Behaviors\n\n| ID | Behavior | Rules | Test prefix |\n|---|---|---|---|\n| MEMBERS-001 | Reads `GET /v1/members` | None | `members_001_` |\n| MEMBERS-002 | Sends `DELETE /v1/members/{id}`, and reads `member.joined` | None | `members_002_` |\n",
    );
    let wrong = |line: usize, item: &str| {
        format!(
            "docs/spec/members.md:{line}: the row of `{item}` lists `MEMBERS-001`, where the behaviors that name it in code font are `MEMBERS-002` (DOC-14)"
        )
    };

    assert_failures(
        &check(tree.root()),
        &[
            &wrong(6, "DELETE /v1/members/{id}"),
            &wrong(10, "member.joined"),
        ],
    );
}

#[test]
fn doc_14_a_row_of_a_contract_section_whose_item_no_behavior_names_fails() {
    let tree = Tree::repository();
    tree.replace(PLAN, "`GET /v1/members`<br>", "").write(
        "docs/spec/members.md",
        &members_listing("")
            .replace("`GET /v1/members`", "`GET /v1/others`")
            .replacen("`GET /v1/others`", "`GET /v1/members`", 1),
    );

    let failures: Vec<String> = check(tree.root())
        .iter()
        .map(ToString::to_string)
        .filter(|failure| failure.starts_with("docs/spec/members.md:5:"))
        .collect();

    assert_eq!(
        failures,
        [
            "docs/spec/members.md:5: `GET /v1/members` stands in the section Contract, and no behavior names it in code font (DOC-14)"
        ]
    );
}
