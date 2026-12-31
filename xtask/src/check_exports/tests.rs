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
fn code_13_each_name_of_a_file_that_another_takes_whole_passes() {
    for taken in [
        "import * as a from './a';\n",
        "import type * as a from './a';\n",
        "test('a', async () => {\n  const a = await import('./a');\n});\n",
        "test('a', async () => {\n  const { one, Two: other } = await import('./a');\n});\n",
        "test('a', async () => {\n  const { one = {}, Two: { three } } = await import('./a');\n});\n",
        "test('a', async () => {\n  const { one, ...others } = await import('./a');\n});\n",
        "test('a', async () => {\n  const { sum } = await import('./a').then((a) => ({ sum: a.one }));\n});\n",
    ] {
        let tree = Tree::empty();
        tree.write(
            "src/members/a.ts",
            "export const one = 1;\nexport type Two = 2;\n",
        )
        .write("src/members/a.test.ts", taken);
        assert_failures(&check(tree.root()), &[]);
    }
}

#[test]
fn code_13_a_name_that_a_later_import_leaves_out_fails() {
    let tree = Tree::empty();
    tree.write(
        "src/members/a.ts",
        "export const one = 1;\nexport const two = 2;\n",
    )
    .write(
        "src/members/a.test.ts",
        "test('a', async () => {\n  const { one: first } = await import('./a');\n});\n",
    )
    .write(
        "src/members/b.test.ts",
        "test('b', async () => {\n  const { one: { two } } = await import('./a');\n});\n",
    );
    assert_failures(
        &check(tree.root()),
        &["src/members/a.ts:2: exports `two`, which no other file takes (CODE-13)"],
    );
}

#[test]
fn code_13_a_member_named_export_or_import_is_no_export() {
    let tree = Tree::empty();
    tree.write(
        "src/members/a.ts",
        "const words = { export: 'Export', import: 'Import' };\ninterface A {\n  export?: boolean;\n}\ninterface B {\n  export(): void;\n}\nclass C {\n  export() {}\n}\nconst later = import('./b');\n",
    );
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
fn code_13_an_export_that_declares_again_after_a_comma_fails() {
    let failure = "src/members/a.ts:1: an `export` that declares again after a comma, which the check doesn't read: each has a declaration of its own (CODE-13)";
    for (text, fails) in [
        ("export const one = 1,\n  two = 2;", true),
        ("export const one = [1],\n  two: number = 2;", true),
        ("export const one = (a) => a,\n  two = 2;", true),
        ("export const one = {\n    a: 1,\n  },\n  two = 2;", true),
        ("export const { one } = f(),\n  two = 2;", true),
        ("export let one, two;", true),
        ("export let one: string, two: string;", true),
        ("export let one, two, three;", true),
        ("export const one = [\n  1,\n  two = 2,\n];", false),
        ("export const one = f(\n  1,\n  (two = 2),\n);", false),
        ("export const one = {\n  a,\n  two: 2,\n};", false),
        ("export const one: Map<string, number> = f();", false),
        ("export const one = <A, B = string>(a: A) => a;", false),
        (
            "export const one = (a: string) => <A, B = string>(b: A) => a;",
            false,
        ),
        (
            "export const one = function <A, B = string>(a: A) {};",
            false,
        ),
        (
            "export const one = <\n  A extends string,\n  B = string,\n>(\n  a: A,\n) => a;",
            false,
        ),
        ("export const one = 1;\nf(\n  1,\n  2,\n);", false),
    ] {
        let tree = Tree::empty();
        tree.write("src/members/a.ts", &format!("{text}\n"))
            .write("src/members/b.ts", "import { one } from './a';\n");
        let expected: &[&str] = if fails { &[failure] } else { &[] };
        assert_failures(&check(tree.root()), expected);
    }
}

#[test]
fn code_13_a_name_that_no_other_file_takes_fails_of_each_kind() {
    for declaration in [
        "abstract class Alone {}",
        "class Alone {}",
        "const Alone = 1;",
        "const enum Alone {}",
        "declare const Alone: number;",
        "enum Alone {}",
        "let Alone = 1;",
        "type Alone = 1;",
    ] {
        let tree = Tree::empty();
        tree.write("src/members/a.ts", &format!("export {declaration}\n"));
        assert_failures(
            &check(tree.root()),
            &["src/members/a.ts:1: exports `Alone`, which no other file takes (CODE-13)"],
        );
    }
}

#[test]
fn code_13_the_icons_that_take_the_place_of_heroui_s_may_be_what_no_file_takes() {
    let tree = Tree::empty();
    tree.write(
        "src/components/heroui-icons.tsx",
        "export function CloseIcon() {}\n",
    );
    assert_failures(&check(tree.root()), &[]);
}

#[test]
fn code_13_a_name_that_a_file_of_the_window_tests_support_exports_for_none_fails() {
    let tree = Tree::empty();
    tree.write("tests/window/a.ts", "export const alone = 1;\n");
    assert_failures(
        &check(tree.root()),
        &["tests/window/a.ts:1: exports `alone`, which no other file takes (CODE-13)"],
    );
}

#[test]
fn code_13_a_file_of_the_window_that_is_no_text_fails() {
    let tree = Tree::empty();
    tree.write_bytes("src/members/a.ts", &[0xff, 0xfe]);
    assert_eq!(check(tree.root()).len(), 1);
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
