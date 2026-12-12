use super::check;
use crate::fixture::{Tree, assert_failures};

/// A repository whose areas are `members`, which may use `shell` and `workspaces`, `workspaces`,
/// which may use `shell`, and `shell`, which may use none, with each area's index files.
fn laid_out() -> Tree {
    let tree = Tree::repository();
    for area in ["members", "workspaces", "shell"] {
        tree.write(&format!("src/{area}/index.ts"), "export const a = 1;\n")
            .write(
                &format!("src-tauri/src/{area}/mod.rs"),
                "mod part;\npub use part::Thing;\n",
            )
            .write(
                &format!("src-tauri/src/{area}/part.rs"),
                "pub struct Thing;\n",
            );
    }
    tree.write("src/main.ts", "import { a } from './members';\nimport './shell/index';\nimport { x } from 'some-package';\n")
        .write("src-tauri/src/lib.rs", "mod members;\npub mod shell;\nuse crate::members::Thing;\n")
        .write("src-tauri/src/main.rs", "fn main() { client::run(); }\n")
        .write("src-tauri/tests/main.rs", "mod members;\nmod support;\n")
        .write("src-tauri/tests/support/mod.rs", "")
        .write("src-tauri/tests/members/mod.rs", "use crate::support::start;\n");
    tree
}

/// The failure of a use, by a file of the area `own`, of the area `other`, which the list doesn't
/// let `own` use.
fn uses(own: &str, other: &str) -> String {
    format!("`{own}` uses `{other}`, which the list doesn't let it use (ARCH-11)")
}

#[test]
fn arch_09_a_repository_laid_out_by_area_passes() {
    assert_failures(&check(laid_out().root()), &[]);
}

#[test]
fn arch_09_a_file_outside_every_areas_directory_fails() {
    let tree = laid_out();
    tree.write("src-tauri/src/util.rs", "")
        .write("src-tauri/src/utils/a.rs", "")
        .write("src-tauri/src/utils/b.rs", "")
        .write("src/helpers.ts", "")
        .write("src/vite-env.d.ts", "")
        .write("src/common/a.ts", "")
        .write("src-tauri/tests/helpers/mod.rs", "")
        .write("src-tauri/tests/other.rs", "");
    assert_failures(
        &check(tree.root()),
        &[
            "src-tauri/src/util.rs: a file directly in src-tauri/src/ but [\"lib.rs\", \"main.rs\"], outside every area's directory (ARCH-09)",
            "src-tauri/src/utils/: a directory named for no area of the plan (ARCH-09)",
            "src/helpers.ts: a file directly in src/ but [\"main.ts\"], outside every area's directory (ARCH-09)",
            "src/vite-env.d.ts: a file directly in src/ but [\"main.ts\"], outside every area's directory (ARCH-09)",
            "src/common/: a directory named for no area of the plan (ARCH-09)",
            "src-tauri/tests/helpers/: a directory named for no area of the plan (ARCH-09)",
        ],
    );
}

#[test]
fn arch_10_an_import_past_another_areas_index_file_fails() {
    let tree = laid_out();
    tree.write(
        "src/members/list/view.ts",
        "import { a } from '../../shell';\nimport { b } from '../../shell/index';\nimport { c } from '../../shell/bridge';\nexport { d } from '../../workspaces/state/x';\nimport { e } from '../row';\nimport { f } from './cell';\n",
    )
    .write(
        "src/members/list/row.tsx",
        "const a = <p>it's</p>;\nimport { s } from '../../shell/bridge';\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            "src/members/list/view.ts:3: imports `../../shell/bridge`, which reaches src/shell/bridge past the area's index file (ARCH-10)",
            "src/members/list/view.ts:4: imports `../../workspaces/state/x`, which reaches src/workspaces/state/x past the area's index file (ARCH-10)",
            "src/members/list/row.tsx:2: imports `../../shell/bridge`, which reaches src/shell/bridge past the area's index file (ARCH-10)",
        ],
    );
}

#[test]
fn arch_10_the_window_composition_file_imports_areas_alone() {
    let tree = laid_out();
    tree.write(
        "src/main.ts",
        "import './members';\nimport './members/index';\nimport './members/list';\nimport './styles.css';\nimport '../vite.config';\nimport './gone';\n",
    );
    let message = |specifier: &str| {
        format!(
            "imports `{specifier}`: the composition file imports an area as `./<area>`, and the types as `./contract` (ARCH-10)"
        )
    };
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src/main.ts:3: {}", message("./members/list")),
            &format!("src/main.ts:4: {}", message("./styles.css")),
            &format!("src/main.ts:5: {}", message("../vite.config")),
            &format!("src/main.ts:6: {}", message("./gone")),
        ],
    );
}

#[test]
fn arch_10_the_window_composition_file_imports_the_types_through_their_index_file() {
    let tree = laid_out();
    tree.write(
        "src/main.ts",
        "import type { A } from './contract';\nimport type { B } from './contract/index';\nimport type { C } from './contract/schemas';\nimport type { D } from './contracts';\n",
    );
    let message = |specifier: &str| {
        format!(
            "imports `{specifier}`: the composition file imports an area as `./<area>`, and the types as `./contract` (ARCH-10)"
        )
    };
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src/main.ts:3: {}", message("./contract/schemas")),
            &format!("src/main.ts:4: {}", message("./contracts")),
        ],
    );
}

#[test]
fn arch_10_a_public_module_of_a_shells_index_file_fails() {
    let tree = laid_out();
    tree.write(
        "src-tauri/src/members/mod.rs",
        "pub mod part;\npub(crate) mod other;\nmod private;\n// pub mod in_a_comment;\n",
    )
    .write("src-tauri/src/members/part.rs", "pub mod deeper;\n");
    let message = "a public module in an area's index file, which lets code outside the area reach past it (ARCH-10)";
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src-tauri/src/members/mod.rs:1: {message}"),
            &format!("src-tauri/src/members/mod.rs:2: {message}"),
        ],
    );
}

#[test]
fn arch_11_a_use_that_the_list_allows_passes() {
    let tree = laid_out();
    tree.write(
        "src/members/a.ts",
        "import { s } from '../shell';\nimport { w } from '../workspaces';\n",
    )
    .write(
        "src/members/a.test.ts",
        "import { w } from '../workspaces/index';\n",
    )
    .write(
        "src-tauri/src/members/a.rs",
        "use crate::shell::Thing;\nuse crate::workspaces::Thing as W;\nuse super::part;\n",
    )
    .write(
        "src-tauri/src/workspaces/a.rs",
        "fn f() { crate::shell::run(); }\n",
    );
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn arch_11_a_use_that_the_list_lacks_fails() {
    let tree = laid_out();
    tree.write("src/shell/a.ts", "import { w } from '../workspaces';\n")
        .write(
            "src/workspaces/a.test.ts",
            "import { m } from '../members/index';\n",
        )
        .write(
            "src-tauri/src/workspaces/a.rs",
            "use crate::members::Thing;\n",
        )
        .write(
            "src-tauri/src/shell/deep/b.rs",
            "use super::super::super::workspaces::Thing;\nuse super::super::part;\n",
        )
        .write(
            "src-tauri/src/shell/mod.rs",
            "mod part;\nfn f() { super::members::run(); }\n",
        )
        .write(
            "src-tauri/src/shell/c.rs",
            "fn f() { super::members::run(); }\n",
        )
        .write(
            "src-tauri/tests/shell/a.rs",
            "use crate::members::helper;\nuse crate::support::start;\n",
        )
        .write(
            "src-tauri/src/workspaces/b.rs",
            "fn f(a: crate::members::T) {}\nfn g(b: super::super::members::U) {}\n",
        );
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src/shell/a.ts:1: {}", uses("shell", "workspaces")),
            &format!(
                "src/workspaces/a.test.ts:1: {}",
                uses("workspaces", "members")
            ),
            &format!(
                "src-tauri/src/workspaces/a.rs:1: {}",
                uses("workspaces", "members")
            ),
            &format!(
                "src-tauri/src/shell/deep/b.rs:1: {}",
                uses("shell", "workspaces")
            ),
            &format!("src-tauri/src/shell/mod.rs:2: {}", uses("shell", "members")),
            &format!("src-tauri/tests/shell/a.rs:1: {}", uses("shell", "members")),
            &format!(
                "src-tauri/src/workspaces/b.rs:1: {}",
                uses("workspaces", "members")
            ),
            &format!(
                "src-tauri/src/workspaces/b.rs:2: {}",
                uses("workspaces", "members")
            ),
        ],
    );
}

#[test]
fn arch_11_super_climbs_from_a_module_that_a_file_writes_inline() {
    let tree = laid_out();
    tree.write(
        "src-tauri/src/shell/c.rs",
        "mod inner {\n    fn g() {}\n    use super::super::super::members::X;\n    use super::super::workspaces::Y;\n    pub(crate) mod deeper {\n        use super::super::super::super::workspaces::Z;\n    }\n}\nmod declared;\nfn f() { super::super::members::run(); }\n",
    )
    .write(
        "src-tauri/src/shell/mod.rs",
        "mod part;\n#[cfg(test)]\nmod tests {\n    use super::*;\n}\nfn f() { super::members::run(); }\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src-tauri/src/shell/c.rs:3: {}", uses("shell", "members")),
            &format!(
                "src-tauri/src/shell/c.rs:6: {}",
                uses("shell", "workspaces")
            ),
            &format!("src-tauri/src/shell/c.rs:10: {}", uses("shell", "members")),
            &format!("src-tauri/src/shell/mod.rs:6: {}", uses("shell", "members")),
        ],
    );
}

#[test]
fn arch_11_a_use_in_a_comment_a_string_or_outside_the_areas_is_not_read() {
    let tree = laid_out();
    tree.write(
        "src-tauri/src/shell/a.rs",
        "// crate::members\nconst A: &str = \"crate::members\";\n",
    )
    .write(
        "src/shell/a.ts",
        "// import '../members';\nconst a = '../members';\n",
    )
    .write(
        "tests/window/a.ts",
        "import { m } from '../../src/members/list';\n",
    )
    .write(
        "src-tauri/tests/support/a.rs",
        "use crate::members::helper;\n",
    );
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn arch_11_a_path_that_the_check_cannot_read_fails() {
    let tree = laid_out();
    tree.write(
        "src-tauri/src/shell/a.rs",
        "use crate::{members, workspaces};\nuse crate::*;\n",
    )
    .write(
        "src-tauri/src/shell/mod.rs",
        "use super::*;\nuse super::{a, b};\nmod part;\n",
    )
    .write("src-tauri/tests/shell/a.rs", "use crate::{support};\n")
    .write(
        "src/shell/a.ts",
        "const m = await import(name);\nconst n = await import(`./${name}`);\n",
    );
    let path = "a path from the crate's root to `{` or `*`, which the check can't read: name each area as `crate::<area>`";
    let import = "an `import(` whose first argument is no string, which the check can't read";
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src-tauri/src/shell/a.rs:1: {path}"),
            &format!("src-tauri/src/shell/a.rs:2: {path}"),
            &format!("src-tauri/src/shell/mod.rs:1: {path}"),
            &format!("src-tauri/src/shell/mod.rs:2: {path}"),
            &format!("src-tauri/tests/shell/a.rs:1: {path}"),
            &format!("src/shell/a.ts:1: {import}"),
            &format!("src/shell/a.ts:2: {import}"),
        ],
    );
}

#[test]
fn arch_11_a_path_to_a_brace_or_a_star_outside_the_areas_directories_is_not_read() {
    let tree = laid_out();
    tree.write(
        "src-tauri/src/lib.rs",
        "mod members;\nmod shell;\nmod workspaces;\nuse crate::{members, shell};\npub use crate::*;\n",
    )
    .write("src-tauri/tests/main.rs", "mod members;\nmod support;\nuse crate::{support};\n")
    .write("src-tauri/tests/support/mod.rs", "use crate::*;\n");
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn arch_09_the_directories_of_the_types_of_the_contract_pass() {
    let tree = laid_out();
    tree.write("src-tauri/src/contract/mod.rs", "pub mod schemas;\n")
        .write("src-tauri/src/contract/schemas.rs", "pub struct Member;\n")
        .write(
            "src/contract/index.ts",
            "export type * from './schemas.ts';\n",
        )
        .write("src/contract/schemas.ts", "export type Member = string;\n");
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn arch_10_an_area_imports_the_types_of_the_contract_through_their_index_file() {
    let tree = laid_out();
    tree.write("src/contract/index.ts", "export type * from './schemas.ts';\n")
        .write("src/contract/schemas.ts", "export type Member = string;\n")
        .write(
            "src/members/a.ts",
            "import type { Member } from '../contract/index';\nimport type { Role } from '../contract';\nimport type { User } from '../contract/schemas';\n",
        )
        .write(
            "src-tauri/src/members/part.rs",
            "pub struct Thing(crate::contract::schemas::Member);\n",
        );
    assert_failures(
        &check(tree.root()),
        &[
            "src/members/a.ts:3: imports `../contract/schemas`, which reaches src/contract/schemas past the area's index file (ARCH-10)",
        ],
    );
}

#[test]
fn arch_11_an_import_into_a_directory_named_for_no_area_fails() {
    let tree = laid_out();
    tree.write(
        "src/members/a.ts",
        "import { x } from '../lib/index';\nimport { y } from '../shell';\n",
    );
    assert_failures(
        &check(tree.root()),
        &["src/members/a.ts:1: uses `lib`, which is no area of the plan (ARCH-11)"],
    );
}

#[test]
fn arch_11_a_list_of_uses_that_the_check_cannot_read_fails() {
    for (table, failure) in [
        (
            "| `shell` | None |\n| `shell` | `members` |\n| Each other area | `shell` |",
            "docs/architecture.md:8: a second row of `shell`",
        ),
        (
            "| `shell` | `navigation` |\n| Each other area | `shell` |",
            "docs/architecture.md:7: `navigation` is no area of the plan",
        ),
        (
            "| `shell` | shell |\n| Each other area | `shell` |",
            "docs/architecture.md:7: `shell` is no area in code font",
        ),
        (
            "| `shell` | |\n| Each other area | `shell` |",
            "docs/architecture.md:7: an empty cell, where `None` says none",
        ),
        (
            "| `shell` | None |",
            "docs/architecture.md:5: the table gives `members` no row",
        ),
    ] {
        let tree = laid_out();
        tree.write(
            "docs/architecture.md",
            &format!(
                "# Architecture\n\n## The code, by area\n\n| Area | May use |\n|---|---|\n{table}\n"
            ),
        );
        let failures = check(tree.root());
        assert!(
            failures.iter().any(|found| found.to_string() == failure),
            "{failure}: {failures:?}"
        );
    }
    let tree = laid_out();
    tree.write("docs/architecture.md", "# Architecture\n");
    assert_failures(
        &check(tree.root()),
        &["docs/architecture.md: holds no one table of the columns [\"Area\", \"May use\"]"],
    );
}

#[test]
fn arch_01_a_package_of_tauri_is_imported_by_the_bridge_alone() {
    let tree = laid_out();
    tree.write("src/shell/bridge.ts", "import { invoke } from '@tauri-apps/api/core';\n")
        .write("src/shell/a.ts", "import type { Event } from '@tauri-apps/api/event';\nconst m = await import('@tauri-apps/plugin-x');\n")
        .write("src/shell/a.test.ts", "import { mockIPC } from '@tauri-apps/api/mocks';\n")
        .write("src/main.ts", "import './members';\nexport * from '@tauri-apps/api';\n")
        .write("tests/window/shell.ts", "import { mockIPC } from '@tauri-apps/api/mocks';\n")
        .write("src/shell/b.ts", "// import '@tauri-apps/api';\nconst name = '@tauri-apps/api';\n")
        .write("src/members/c.tsx", "const c = <p>it's</p>;\nimport { x } from '@tauri-apps/api';\n");
    let message = |specifier: &str| {
        format!(
            "imports `{specifier}`: the window reaches the shell through src/shell/bridge.ts alone (ARCH-01)"
        )
    };
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src/shell/a.ts:1: {}", message("@tauri-apps/api/event")),
            &format!("src/shell/a.ts:2: {}", message("@tauri-apps/plugin-x")),
            &format!(
                "src/shell/a.test.ts:1: {}",
                message("@tauri-apps/api/mocks")
            ),
            &format!("src/main.ts:2: {}", message("@tauri-apps/api")),
            &format!("src/members/c.tsx:2: {}", message("@tauri-apps/api")),
        ],
    );
}

#[test]
fn arch_11_a_use_in_a_tsx_file_is_read_past_the_text_of_its_elements() {
    let tree = laid_out();
    tree.write(
        "src/shell/view.tsx",
        "const a = <p>it's // here</p>;\nimport { w } from '../workspaces';\n",
    )
    .write(
        "src/shell/view.test.tsx",
        "const b = <p>don't</p>;\nimport { m } from '../members/index';\n",
    );
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src/shell/view.tsx:2: {}", uses("shell", "workspaces")),
            &format!("src/shell/view.test.tsx:2: {}", uses("shell", "members")),
        ],
    );
}

#[test]
fn arch_11_files_whose_lines_end_with_a_carriage_return_are_read_alike() {
    let tree = laid_out();
    tree.windows_line_ends()
        .write("src/shell/a.ts", "import { w } from '../workspaces';\r\n")
        .write(
            "src-tauri/src/workspaces/a.rs",
            "// a comment\r\nuse crate::members::Thing;\r\n",
        );
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src/shell/a.ts:1: {}", uses("shell", "workspaces")),
            &format!(
                "src-tauri/src/workspaces/a.rs:2: {}",
                uses("workspaces", "members")
            ),
        ],
    );
}

#[test]
fn arch_11_no_use_is_judged_while_the_list_cannot_be_read() {
    let tree = laid_out();
    tree.replace(
        "docs/architecture.md",
        "| `shell` | None |",
        "| `shell` | none |",
    );
    tree.write("src/shell/a.ts", "import { w } from '../workspaces';\n");
    assert_failures(
        &check(tree.root()),
        &["docs/architecture.md:7: `none` is no area in code font"],
    );
}
