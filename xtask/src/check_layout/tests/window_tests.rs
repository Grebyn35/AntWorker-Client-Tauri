//! What the check reads of the files that the window tests share.

use super::laid_out;
use crate::check_layout::check;
use crate::fixture::assert_failures;

#[test]
fn arch_10_an_import_of_the_window_tests_past_an_areas_index_file_fails() {
    let tree = laid_out();
    tree.write(
        "tests/window/members.tsx",
        "import type { A } from '../../src/shell/bridge';\nimport { a } from '../../src/shell';\nimport { b } from '../../src/shell/index';\nimport css from '../../src/components/css/table.css?raw';\nimport { c } from './page';\nexport { d } from '../../src/members/parts/index';\n",
    )
    .write("tests/window/deep/a.ts", "const a = await import('../../../src/shell/bridge');\nconst b = await import(name);\n");
    assert_failures(
        &check(tree.root()),
        &[
            "tests/window/members.tsx:1: imports `../../src/shell/bridge`, which reaches src/shell/bridge past the area's index file (ARCH-10)",
            "tests/window/members.tsx:6: imports `../../src/members/parts/index`, which reaches src/members/parts/index past the area's index file (ARCH-10)",
            "tests/window/deep/a.ts:1: imports `../../../src/shell/bridge`, which reaches src/shell/bridge past the area's index file (ARCH-10)",
            "tests/window/deep/a.ts:2: an `import(` whose first argument is no string, which the check can't read",
        ],
    );
}
