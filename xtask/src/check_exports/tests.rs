//! The tests of `check-exports`.

use super::check;
use crate::fixture::{Tree, assert_failures};

#[test]
fn code_13_a_name_that_no_other_file_takes_fails_whatever_it_declares() {
    let tree = Tree::empty();
    tree.write(
        "src/members/a.ts",
        "export function taken() {}\nexport const alone = 1;\nexport interface Alone {}\nexport async function waits() {}\nconst listed = alone;\nexport { listed };\n",
    )
    .write("src/members/b.tsx", "import { taken } from './a';\ntaken();\n");
    assert_failures(
        &check(tree.root()),
        &[
            "src/members/a.ts:2: exports `alone`, which no other file takes (CODE-13)",
            "src/members/a.ts:3: exports `Alone`, which no other file takes (CODE-13)",
            "src/members/a.ts:4: exports `waits`, which no other file takes (CODE-13)",
            "src/members/a.ts:6: exports `listed`, which no other file takes (CODE-13)",
        ],
    );
}

#[test]
fn code_13_a_name_that_is_taken_by_another_name_as_a_type_or_by_a_test_passes() {
    let tree = Tree::empty();
    tree.write(
        "src/members/a.ts",
        "export const one = 1;\nexport type Two = 2;\nexport const three = 3;\nexport const four = 4;\n",
    )
    .write("src/members/a.test.ts", "import { one as first, type Two } from './a.ts';\n")
    .write("tests/window/a.ts", "import type { three } from '../../src/members/a';\n")
    .write("tests/window/b.ts", "import other, { four } from '../../src/members/a';\n");
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn code_13_a_name_of_an_index_file_that_only_its_own_area_takes_fails() {
    let tree = Tree::empty();
    tree.write(
        "src/members/page.ts",
        "export const page = 1;\nexport const own = 2;\n",
    )
    .write(
        "src/members/index.ts",
        "export { page as members, own } from './page';\n",
    )
    .write("src/members/a.test.ts", "import { own } from './index';\n")
    .write("src/main.ts", "import { members } from './members';\n");
    assert_failures(
        &check(tree.root()),
        &[
            "src/members/index.ts:1: offers `own`, which no file outside src/members/ takes (CODE-13)",
        ],
    );
}

#[test]
fn code_13_the_index_file_of_components_may_offer_what_no_file_takes() {
    let tree = Tree::empty();
    tree.write(
        "src/components/index.ts",
        "export { Tabs } from './tabs';\n",
    )
    .write(
        "src/components/tabs.tsx",
        "export function Tabs() {}\nexport const more = 1;\n",
    );
    assert_failures(
        &check(tree.root()),
        &["src/components/tabs.tsx:2: exports `more`, which no other file takes (CODE-13)"],
    );
}

#[test]
fn code_13_an_export_of_a_form_that_the_check_doesnt_read_fails() {
    let tree = Tree::empty();
    tree.write(
        "src/members/a.ts",
        "export * from './b';\nexport default 1;\n",
    )
    .write("src/members/b.ts", "const b = import('./a');\n")
    .write("src/contract/index.ts", "export * from './types';\n");
    let unread = "an `export` that the check doesn't read: it reads a declaration, and a list of names between braces (CODE-13)";
    assert_failures(
        &check(tree.root()),
        &[
            &format!("src/members/a.ts:1: {unread}"),
            &format!("src/members/a.ts:2: {unread}"),
        ],
    );
}
