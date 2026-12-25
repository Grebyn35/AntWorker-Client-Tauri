//! The text of each file that `new-area` writes, with the places that
//! [`filled`](super::NewArea::filled) and [`files`](super::NewArea::files) fill, between braces.

/// The area's index file.
pub const INDEX: &str = "// The `{area}` area's part of the window: the page {title}, {a page},
// which the window's composition file gives the window's frame.
//
// This is the area's index file (ARCH-10).

export { use{Area}Page } from './page';
";

/// The area's words.
pub const WORDS: &str = "// The `{area}` area's words (UI-03).

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    title: '{title}',
  },
});
";

/// The area's page.
pub const PAGE: &str = "// The page {title}, {a page} ({AREA}-001).

import type { Page } from '../navigation';
import { say } from './words';

/** The page {title}: its title. */
function {Area}Page() {
  return (
    <header className=\"flex min-h-9 items-center\">
      <h1 className=\"type-title m-0\">{say.title}</h1>
    </header>
  );
}

/** The page {title}, with its entry, for the window's frame's place `{place}` ({AREA}-001). */
export function use{Area}Page(): Page {
  return { key: '{area}', icon: 'AppWindow', words: say.title, page: <{Area}Page /> };
}
";

/// What the test of a page of the account has beside [`TEST`]: what it imports, and how it opens the
/// Account sidebar.
pub const ACCOUNT_OPENS: (&str, &str) = (
    "import { toAccount } from '../../tests/window/window_frame';\n",
    "  await toAccount();\n",
);

/// The area's first test, of the window as its composition file starts it, which has what
/// [`ACCOUNT_OPENS`] holds, for a page of the account, in the place of `{imported}` and `{opened}`.
pub const TEST: &str = "import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { read, signedIn } from '../../tests/window/start';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
{imported}
test('{area}_001_the_entry_of_{of the test}_opens_the_page_which_shows_its_title', async () => {
  shellOfTheWindow(read(), signedIn);
  await startTheWindow();
{opened}
  await userEvent.click(
    within(await screen.findByRole('navigation', { name: \"{navigation}\" })).getByRole('button', { name: '{title}' }),
  );

  expect(screen.getByRole('heading', { level: 1, name: '{title}' })).toBeDefined();
});
";

/// The area's spec.
pub const SPEC: &str = "# {title}

## Purpose

{title}: {a page}. This spec covers what is built of the area, its entry and its title.

{contract}## Boards

None.

## Behaviors

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| {AREA}-001 | {entry} the entry `{title}`, whose press opens the page, which shows its title, `{title}` | UI-02, UI-03, ARCH-12 | `{area}_001_` |

## Design

None.

## Open design questions

None.
";
