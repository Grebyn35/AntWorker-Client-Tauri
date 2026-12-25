import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { pressByKey } from '../../tests/window/controls';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, expectInOrder, expectRightBeside } from '../../tests/window/page';
import { expectFolded, expectIcon } from '../../tests/window/sidebar';
import {
  ALL_WORKSPACES,
  accountControl,
  accountMenuOf,
  accountSidebarDrawn,
  FILES,
  MEMBERS,
  openTitle,
  PROFILE,
  page,
  pagesWith,
  startWindowFrameTest,
  toAccount,
  windowFrameOf,
  windowFrameShell,
} from '../../tests/window/window_frame';
import { Sidebar } from '../components';
import { showChosen } from './chosen';
import type { Pages } from './window_frame';

beforeEach(startWindowFrameTest);

const PROJECTS = page('projects', 'KanbanBoard', 'Projects');
const REPORTS = page('reports', 'Reports', 'Reports');
const AUDIT_LOG = page('audit', 'ClipboardCheck', 'Audit log');
const SETTINGS = page('settings', 'Settings', 'Settings');

/** The window's frame of the workspace Acme and the account of Olivia Owner, with `pages`, and `action` where it is given. */
function windowFrame(pages: Pages = pagesWith(), action?: ReactNode) {
  return windowFrameOf({ pages, action });
}

/** The words of the entries of the section that `name` names, in their order. */
function entriesOf(name: string): string[] {
  return within(screen.getByRole('navigation', { name }))
    .getAllByRole('button')
    .map((entry) => entry.textContent ?? '');
}

/** The entry of the sidebar whose words are `words`. */
function entry(words: string): HTMLElement {
  return within(screen.getByRole('complementary')).getByRole('button', { name: words });
}

test('navigation_003_the_sidebar_holds_the_workspace_s_control_each_section_of_the_pages_given_and_the_account', async () => {
  windowFrameShell();
  draw(
    windowFrame(
      pagesWith({
        own: [PROJECTS, REPORTS],
        workspace: [MEMBERS, FILES, AUDIT_LOG, SETTINGS],
        everyWorkspace: [ALL_WORKSPACES],
      }),
    ),
  );

  const sidebar = screen.getByRole('complementary', { name: 'Sidebar' });
  const own = within(sidebar).getByRole('navigation', { name: "The fork's own pages" });
  const workspace = within(sidebar).getByRole('navigation', { name: 'This workspace' });
  const every = within(sidebar).getByRole('navigation', { name: 'Every workspace' });
  expect(entriesOf("The fork's own pages")).toEqual(['Projects', 'Reports']);
  expect(entriesOf('This workspace')).toEqual(['Members', 'Files', 'Audit log', 'Settings']);
  expect(entriesOf('Every workspace')).toEqual(['All workspaces']);
  expect(workspace.textContent?.startsWith('Workspace')).toBe(true);
  expect(every.textContent?.startsWith('Superadmin')).toBe(true);
  expect(own.textContent?.startsWith('Projects')).toBe(true);
  expectInOrder(
    within(sidebar).getByRole('button', { name: 'Acme, switch workspace' }),
    within(sidebar).getByRole('button', { name: 'Collapse sidebar' }),
    own,
    workspace,
    every,
    within(sidebar).getByRole('button', { name: accountMenuOf() }),
  );
  for (const page of [PROJECTS, MEMBERS, AUDIT_LOG, ALL_WORKSPACES]) {
    expectIcon(entry(page.words), page.icon);
  }
  expectInOrder(sidebar, screen.getByRole('main'));
});

test('navigation_003_a_place_that_is_given_no_page_shows_no_section', async () => {
  windowFrameShell();
  const { root } = draw(windowFrame());

  expect(entriesOf('This workspace')).toEqual(['Members', 'Files']);
  expect(screen.queryByRole('navigation', { name: "The fork's own pages" })).toBeNull();
  expect(screen.queryByRole('navigation', { name: 'Every workspace' })).toBeNull();
  await expectAccessible(root);

  draw(windowFrame(pagesWith({ workspace: [], everyWorkspace: [ALL_WORKSPACES] })));

  expect(screen.queryByRole('navigation', { name: 'This workspace' })).toBeNull();
  expect(entriesOf('Every workspace')).toEqual(['All workspaces']);
});

test('navigation_003_an_action_that_is_given_stands_beside_the_account_s_control_which_then_shows_no_three_dots', async () => {
  windowFrameShell();
  for (const given of [true, false]) {
    const { root } = draw(
      windowFrame(pagesWith(), given ? <Sidebar.Action icon="Bell" aria-label="Notifications" /> : undefined),
    );

    const account = accountControl();
    const bell = screen.queryByRole('button', { name: 'Notifications' });
    expect(bell !== null).toBe(given);
    if (bell !== null) {
      expectInOrder(account, bell);
      expectRightBeside(account, bell);
      expect(account.parentElement).toBe(bell.parentElement);
    }
    expect(account.querySelector('.sidebar__chevron') !== null).toBe(!given);
    await expectAccessible(root);
  }
});

test('navigation_004_a_page_opens_at_its_top_where_the_one_before_was_scrolled_down', async () => {
  windowFrameShell();
  draw(windowFrame());
  screen.getByRole('main').scrollTop = 300;

  await userEvent.click(entry('Files'));

  expect(openTitle()).toBe('Files');
  expect(screen.getByRole('main').scrollTop).toBe(0);
});

test('navigation_009_a_page_of_the_account_sidebar_opens_at_its_top_where_the_one_before_was_scrolled_down', async () => {
  await accountSidebarDrawn();
  screen.getByRole('main').scrollTop = 300;

  await userEvent.click(screen.getByRole('button', { name: 'Security' }));

  expect(openTitle()).toBe('Security');
  expect(screen.getByRole('main').scrollTop).toBe(0);
});

test('navigation_004_the_window_s_frame_opens_on_the_first_page_of_the_sidebar', () => {
  windowFrameShell();
  for (const [pages, first] of [
    [pagesWith({ own: [PROJECTS, REPORTS], everyWorkspace: [ALL_WORKSPACES] }), 'Projects'],
    [pagesWith({ everyWorkspace: [ALL_WORKSPACES] }), 'Members'],
    [pagesWith({ workspace: [], everyWorkspace: [ALL_WORKSPACES] }), 'All workspaces'],
  ] as const) {
    draw(windowFrame(pages));

    expect(openTitle()).toBe(first);
    expect(entry(first).getAttribute('aria-current')).toBe('page');
    expect(
      within(screen.getByRole('complementary')).getAllByRole('button', { current: 'page' }),
    ).toHaveLength(1);
  }
});

test('navigation_004_a_press_of_an_entry_opens_its_page_and_focus_stays_on_the_entry', async () => {
  windowFrameShell();
  draw(windowFrame(pagesWith({ everyWorkspace: [ALL_WORKSPACES] })));

  await userEvent.click(entry('Files'));

  expect(openTitle()).toBe('Files');
  expect(entry('Files').getAttribute('aria-current')).toBe('page');
  expect(entry('Members').getAttribute('aria-current')).toBeNull();
  expect(document.activeElement).toBe(entry('Files'));

  await pressByKey(entry('All workspaces'));
  expect(openTitle()).toBe('All workspaces');
  expect(document.activeElement).toBe(entry('All workspaces'));
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  await userEvent.keyboard(' ');
  expect(openTitle()).toBe('Files');
  expect(document.activeElement).toBe(entry('Files'));
});

test('navigation_004_where_the_open_page_is_given_no_more_the_first_page_opens', async () => {
  windowFrameShell();
  const { redraw } = draw(windowFrame(pagesWith({ workspace: [MEMBERS, FILES, AUDIT_LOG] })));
  await userEvent.click(entry('Audit log'));
  expect(openTitle()).toBe('Audit log');

  redraw(windowFrame(pagesWith({ workspace: [MEMBERS, FILES] })));
  expect(openTitle()).toBe('Members');
  expect(entry('Members').getAttribute('aria-current')).toBe('page');

  redraw(windowFrame(pagesWith({ workspace: [MEMBERS, FILES, AUDIT_LOG] })));
  expect(openTitle()).toBe('Members');
});

test('navigation_004_a_first_page_that_is_given_no_more_doesn_t_open_again_where_it_is_given_again_first', () => {
  windowFrameShell();
  const { redraw } = draw(windowFrame());
  expect(openTitle()).toBe('Members');

  redraw(windowFrame(pagesWith({ workspace: [FILES] })));
  expect(openTitle()).toBe('Files');
  redraw(windowFrame());

  expect(openTitle()).toBe('Files');
  expect(entry('Files').getAttribute('aria-current')).toBe('page');
});

test('navigation_004_a_first_page_that_is_given_no_more_opens_again_where_it_is_given_again_as_the_open_page_is_given_no_more', () => {
  windowFrameShell();
  const { redraw } = draw(windowFrame());
  redraw(windowFrame(pagesWith({ workspace: [FILES] })));
  expect(openTitle()).toBe('Files');

  redraw(windowFrame(pagesWith({ workspace: [MEMBERS] })));

  expect(openTitle()).toBe('Members');
  expect(entry('Members').getAttribute('aria-current')).toBe('page');
});

test('navigation_004_where_the_sidebar_is_given_no_page_the_first_page_that_it_is_given_after_opens', () => {
  windowFrameShell();
  const { redraw } = draw(windowFrame());
  redraw(windowFrame(pagesWith({ workspace: [] })));

  redraw(windowFrame(pagesWith({ workspace: [FILES, MEMBERS] })));

  expect(openTitle()).toBe('Files');
  expect(entry('Files').getAttribute('aria-current')).toBe('page');
});

test('navigation_004_while_the_sidebar_holds_no_page_the_column_shows_the_page_given_in_its_place', () => {
  windowFrameShell();
  const noPage = <h1>No workspace</h1>;
  const { redraw } = draw(windowFrameOf({ pages: pagesWith({ workspace: [] }), noPage }));

  expect(openTitle()).toBe('No workspace');

  redraw(windowFrameOf({ pages: pagesWith(), noPage }));
  expect(openTitle()).toBe('Members');
});

test('navigation_004_where_the_sidebar_holds_no_page_and_is_given_none_in_its_place_the_column_is_empty', async () => {
  windowFrameShell();
  draw(windowFrameOf({ pages: pagesWith({ workspace: [] }) }));

  expect(screen.getByRole('main').textContent).toBe('');
});

test('navigation_009_back_shows_the_page_that_was_open_before_account_where_it_is_given_then', async () => {
  for (const pressed of [null, 'Files']) {
    windowFrameShell();
    const { redraw } = draw(windowFrame());
    if (pressed !== null) {
      await userEvent.click(entry(pressed));
    }
    const before = openTitle();
    await toAccount();
    redraw(windowFrame(pagesWith({ workspace: [before === 'Files' ? MEMBERS : FILES] })));
    redraw(windowFrame());

    await userEvent.click(screen.getByRole('button', { name: 'Back to Acme' }));

    expect(openTitle()).toBe(before);
    expect(entry(before).getAttribute('aria-current')).toBe('page');
    undrawAndRemoveStandInShell();
  }
});

test('navigation_009_back_shows_the_first_page_where_the_page_that_was_open_before_account_is_given_no_more', async () => {
  const redraw = await accountSidebarDrawn();
  redraw({ pages: { workspace: [FILES] } });

  await userEvent.click(screen.getByRole('button', { name: 'Back to Acme' }));

  expect(openTitle()).toBe('Files');
});

test('navigation_005_the_sidebar_starts_folded_where_the_window_holds_it_folded', () => {
  windowFrameShell();
  for (const folded of [true, false]) {
    showChosen(window, { theme: 'system', sidebar_folded: folded });

    draw(windowFrame());

    expectFolded(folded);
  }
});

test('navigation_005_each_fold_and_unfold_is_kept_on_the_device_and_the_next_window_s_frame_starts_so', async () => {
  const shell = windowFrameShell();
  showChosen(window, { theme: 'dark', sidebar_folded: false });
  draw(windowFrame());

  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expectFolded(true);
  expect(shell.inputsOf('choose')).toEqual([{ choice: { sidebar_folded: true } }]);
  draw(windowFrame());
  expectFolded(true);

  await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
  expectFolded(false);
  expect(shell.inputsOf('choose')).toEqual([
    { choice: { sidebar_folded: true } },
    { choice: { sidebar_folded: false } },
  ]);
  draw(windowFrame());
  expectFolded(false);
});

test('navigation_005_where_the_device_can_t_be_asked_to_keep_a_fold_the_sidebar_folds_and_the_log_says_so', async () => {
  const shell = windowFrameShell();
  shell.refuse('plugin:shell|choose');
  showChosen(window, null);
  draw(windowFrame());

  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));

  expectFolded(true);
  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'choose.unanswered', values: {} },
    }),
  );
  draw(windowFrame());
  expectFolded(true);
});

/** The window's frame of the pages of {@link pagesWith}, and of the open workspace whose key is `workspaceKey` and whose name is `workspaceName`. */
function windowFrameOfWorkspace(workspaceKey: string, workspaceName: string) {
  return windowFrameOf({ pages: pagesWith(), workspaceKey, workspaceName });
}

test('navigation_018_where_the_window_s_frame_is_given_another_workspace_s_key_the_sidebar_opens_its_first_page', async () => {
  windowFrameShell();
  const { redraw } = draw(windowFrameOfWorkspace('acme', 'Acme'));
  await userEvent.click(entry('Files'));
  expect(openTitle()).toBe('Files');

  redraw(windowFrameOfWorkspace('side', 'Side Project'));

  expect(openTitle()).toBe('Members');
  expect(entry('Members').getAttribute('aria-current')).toBe('page');
  expect(entry('Files').getAttribute('aria-current')).toBeNull();
});

test('navigation_018_the_first_page_of_another_workspace_opens_at_its_top_where_that_of_the_one_before_was_scrolled_down', () => {
  windowFrameShell();
  const { redraw } = draw(windowFrameOfWorkspace('acme', 'Acme'));
  screen.getByRole('main').scrollTop = 300;

  redraw(windowFrameOfWorkspace('side', 'Side Project'));

  expect(openTitle()).toBe('Members');
  expect(screen.getByRole('main').scrollTop).toBe(0);
});

test('navigation_018_where_the_window_s_frame_is_given_the_same_key_with_another_name_the_open_page_stays', async () => {
  windowFrameShell();
  const { redraw } = draw(windowFrameOfWorkspace('acme', 'Acme'));
  await userEvent.click(entry('Files'));

  redraw(windowFrameOfWorkspace('acme', 'Acme Holdings'));
  redraw(windowFrameOfWorkspace('acme', 'Acme Holdings'));

  expect(openTitle()).toBe('Files');
  expect(entry('Files').getAttribute('aria-current')).toBe('page');
});

test('navigation_018_where_the_key_changes_while_the_account_sidebar_shows_its_way_back_shows_the_first_page', async () => {
  windowFrameShell();
  const { redraw } = draw(windowFrameOfWorkspace('acme', 'Acme'));
  await userEvent.click(entry('Files'));
  await toAccount();

  redraw(windowFrameOfWorkspace('side', 'Side Project'));
  await userEvent.click(screen.getByRole('button', { name: 'Back to Side Project' }));

  expect(openTitle()).toBe('Members');
  expect(entry('Members').getAttribute('aria-current')).toBe('page');
});

test('navigation_018_where_the_key_changes_while_the_account_sidebar_shows_its_open_page_stays_with_what_was_typed', async () => {
  const redraw = await accountSidebarDrawn();
  const profile = { ...PROFILE, page: <input aria-label="Name" /> };
  redraw({ pages: { account: [profile] } });
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Olivia');

  redraw({ workspaceKey: 'side', workspaceName: 'Side Project', pages: { account: [profile] } });

  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('Olivia');
});

test('navigation_018_where_the_key_changes_while_the_account_sidebar_shows_its_way_back_shows_the_first_page_given_then', async () => {
  const redraw = await accountSidebarDrawn();
  const side = { workspaceKey: 'side', workspaceName: 'Side Project' };
  redraw(side);

  redraw({ ...side, pages: { workspace: [FILES, MEMBERS] } });
  await userEvent.click(screen.getByRole('button', { name: 'Back to Side Project' }));

  expect(openTitle()).toBe('Files');
  expect(entry('Files').getAttribute('aria-current')).toBe('page');
});

test('navigation_005_a_press_of_account_or_of_back_asks_the_shell_to_keep_no_fold', async () => {
  const shell = windowFrameShell();
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(windowFrame());

  await toAccount();
  expect(shell.inputsOf('choose')).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'Back to Acme' }));

  expect(shell.inputsOf('choose')).toEqual([]);
});

test('navigation_017_the_sections_fade_in_as_the_sidebar_changes_to_account_and_back_and_not_where_the_window_s_frame_shows_one_later', async () => {
  windowFrameShell();
  const { redraw } = draw(windowFrame(pagesWith({ own: [PROJECTS] })));
  const fades = (section: HTMLElement): boolean => section.classList.contains('motion-fade-in');
  const named = (name: string): HTMLElement => screen.getByRole('navigation', { name });
  expect([named("The fork's own pages"), named('This workspace')].map(fades)).toEqual([false, false]);

  await toAccount();
  const back = screen.getByRole('button', { name: 'Back to Acme' });
  expect(back.closest('.motion-fade-in')).not.toBeNull();
  expect(fades(named('Account'))).toBe(true);
  await userEvent.click(back);
  expect([named("The fork's own pages"), named('This workspace')].map(fades)).toEqual([true, true]);

  redraw(windowFrame(pagesWith({ own: [PROJECTS], everyWorkspace: [ALL_WORKSPACES] })));

  expect(fades(named('Every workspace'))).toBe(false);
});

test('navigation_009_where_the_window_s_frame_is_given_no_workspace_s_name_or_another_the_way_back_says_so_and_the_account_sidebar_stays', async () => {
  const redraw = await accountSidebarDrawn();
  const sidebar = await screen.findByRole('complementary', { name: 'Account sidebar' });

  redraw({ workspaceName: null });
  expect(screen.getByRole('complementary', { name: 'Account sidebar' })).toBe(sidebar);
  expect(within(sidebar).getByRole('button', { name: 'Back' })).toBeTruthy();
  expect(openTitle()).toBe('Profile');

  redraw({ workspaceName: 'Globex' });
  expect(screen.getByRole('complementary', { name: 'Account sidebar' })).toBe(sidebar);
  expect(within(sidebar).queryByRole('button', { name: 'Back' })).toBeNull();
  await userEvent.click(within(sidebar).getByRole('button', { name: 'Back to Globex' }));
  expect(openTitle()).toBe('Members');
});

test('navigation_009_while_the_account_sidebar_holds_no_page_the_column_is_empty', async () => {
  const redraw = await accountSidebarDrawn();

  redraw({ pages: { account: [] }, noPage: <h1>No workspace</h1> });

  expect(screen.getByRole('complementary', { name: 'Account sidebar' })).toBeDefined();
  expect(screen.getByRole('main').textContent).toBe('');
});

test('navigation_009_back_shows_the_first_page_with_focus_on_its_entry_or_where_the_sidebar_holds_none_the_page_in_its_place_with_focus_on_the_account_s_control', async () => {
  const noPage = <h1>No workspace</h1>;
  for (const everyWorkspace of [[ALL_WORKSPACES], []]) {
    windowFrameShell();
    const { root } = draw(
      windowFrameOf({ pages: pagesWith({ workspace: [], everyWorkspace }), workspaceName: null, noPage }),
    );
    // Each press moves focus, the second as the first.
    for (let pressed = 0; pressed < 2; pressed += 1) {
      await toAccount();

      await userEvent.click(screen.getByRole('button', { name: 'Back' }));

      expect(screen.queryByRole('complementary', { name: 'Account sidebar' })).toBeNull();
      if (everyWorkspace.length === 0) {
        expect(openTitle()).toBe('No workspace');
        expect(document.activeElement).toBe(accountControl());
      } else {
        expect(openTitle()).toBe('All workspaces');
        expect(document.activeElement).toBe(entry('All workspaces'));
      }
    }
    await expectAccessible(root);
    undrawAndRemoveStandInShell();
  }
});
