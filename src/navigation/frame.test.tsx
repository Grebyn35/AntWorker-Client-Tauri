import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { giveSystemTheme } from '../../tests/window/system';
import { type IconName, Icons, Sidebar } from '../components';
import { showChosen } from './chosen';
import { Frame, type Page, type Pages } from './frame';

beforeEach(() => {
  giveSystemTheme(window, false);
  showChosen(window, null);
});
afterEach(undrawAndRemoveStandInShell);

/** A page whose entry shows `icon` and `words`, and which draws its title, `words`. */
function page(key: string, icon: IconName, words: string): Page {
  return { key, icon, words, page: <h1>{words}</h1> };
}

const PROJECTS = page('projects', 'KanbanBoard', 'Projects');
const REPORTS = page('reports', 'Reports', 'Reports');
const MEMBERS = page('members', 'Group', 'Members');
const FILES = page('files', 'Folder', 'Files');
const AUDIT_LOG = page('audit', 'ClipboardCheck', 'Audit log');
const SETTINGS = page('settings', 'Settings', 'Settings');
const ALL_WORKSPACES = page('all', 'Building', 'All workspaces');
const PROFILE = page('profile', 'User', 'Profile');
const SECURITY = page('security', 'Lock', 'Security');

/** The pages of a workspace of the boards, with the account's two, and those of `pages`. */
function pagesWith(pages: Partial<Pages> = {}): Pages {
  return { own: [], workspace: [MEMBERS, FILES], everyWorkspace: [], account: [PROFILE, SECURITY], ...pages };
}

/** The frame of the workspace Acme and the account of Olivia Owner, with `pages`, and `action` where it is given. */
function frame(pages: Pages = pagesWith(), action?: ReactNode) {
  return (
    <Frame
      pages={pages}
      workspace={<Sidebar.Workspace name="Acme" aria-label="Acme, switch workspace" />}
      workspaceName="Acme"
      account={{ name: 'Olivia Owner', email: 'owner@example.com' }}
      signOut={() => Promise.resolve()}
      {...(action === undefined ? {} : { action })}
    />
  );
}

/**
 * A stand-in for the shell that keeps each choice, answers that no update is ready and that the
 * stream doesn't reconnect, and answers no ask for the version, which the account menu's tests read.
 */
function shellOfTheFrame(): StandInShell {
  const shell = shellTakingLines();
  shell.answer('update_status', () => null);
  shell.answer('reconnecting', () => false);
  shell.answer('version', () => new Promise(() => undefined));
  shell.answer('choose', () => null);
  return shell;
}

/** The words of the entries of the section that `name` names, in their order. */
function entriesOf(name: string): string[] {
  return within(screen.getByRole('navigation', { name }))
    .getAllByRole('button')
    .map((entry) => entry.textContent ?? '');
}

/** The title of the page that the column shows. */
function openTitle(): string {
  return within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent ?? '';
}

/** The entry of the sidebar whose words are `words`. */
function entry(words: string): HTMLElement {
  return within(screen.getByRole('complementary')).getByRole('button', { name: words });
}

test('navigation_003_the_sidebar_holds_the_workspace_s_control_each_section_of_the_pages_given_and_the_account', async () => {
  shellOfTheFrame();
  const { root } = draw(
    frame(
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
  const order = [
    within(sidebar).getByRole('button', { name: 'Acme, switch workspace' }),
    within(sidebar).getByRole('button', { name: 'Collapse sidebar' }),
    own,
    workspace,
    every,
    within(sidebar).getByRole('button', { name: 'Olivia Owner, account menu' }),
  ];
  for (const [index, element] of order.slice(1).entries()) {
    const before = order[index] as HTMLElement;
    expect(before.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  for (const page of [PROJECTS, MEMBERS, AUDIT_LOG, ALL_WORKSPACES]) {
    const Icon = Icons[page.icon];
    const drawn = Array.from(entry(page.words).querySelectorAll('svg path'), (path) =>
      path.getAttribute('d'),
    );
    expect(drawn.length).toBeGreaterThan(0);
    for (const line of drawn) {
      expect(renderToStaticMarkup(<Icon />)).toContain(`d="${line}"`);
    }
  }
  const main = screen.getByRole('main');
  expect(sidebar.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await expectAccessible(root);
});

test('navigation_003_a_place_that_is_given_no_page_shows_no_section', () => {
  shellOfTheFrame();
  draw(frame());

  expect(entriesOf('This workspace')).toEqual(['Members', 'Files']);
  expect(screen.queryByRole('navigation', { name: "The fork's own pages" })).toBeNull();
  expect(screen.queryByRole('navigation', { name: 'Every workspace' })).toBeNull();

  draw(frame(pagesWith({ workspace: [], everyWorkspace: [ALL_WORKSPACES] })));

  expect(screen.queryByRole('navigation', { name: 'This workspace' })).toBeNull();
  expect(entriesOf('Every workspace')).toEqual(['All workspaces']);
});

test('navigation_003_an_action_that_is_given_stands_beside_the_account_s_control_which_then_shows_no_three_dots', () => {
  shellOfTheFrame();
  for (const given of [true, false]) {
    draw(frame(pagesWith(), given ? <Sidebar.Action icon="Bell" aria-label="Notifications" /> : undefined));

    const account = screen.getByRole('button', { name: 'Olivia Owner, account menu' });
    const bell = screen.queryByRole('button', { name: 'Notifications' });
    expect(bell !== null).toBe(given);
    if (bell !== null) {
      expect(account.compareDocumentPosition(bell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(account.parentElement).toBe(bell.parentElement);
    }
    expect(account.querySelector('.sidebar__chevron') !== null).toBe(!given);
  }
});

test('navigation_004_the_frame_opens_on_the_first_page_of_the_sidebar', () => {
  shellOfTheFrame();
  for (const [pages, first] of [
    [pagesWith({ own: [PROJECTS, REPORTS] }), 'Projects'],
    [pagesWith(), 'Members'],
    [pagesWith({ workspace: [], everyWorkspace: [ALL_WORKSPACES] }), 'All workspaces'],
  ] as const) {
    draw(frame(pages));

    expect(openTitle()).toBe(first);
    expect(entry(first).getAttribute('aria-current')).toBe('page');
    expect(
      within(screen.getByRole('complementary')).getAllByRole('button', { current: 'page' }),
    ).toHaveLength(1);
  }
});

test('navigation_004_a_press_of_an_entry_opens_its_page_and_focus_stays_on_the_entry', async () => {
  shellOfTheFrame();
  draw(frame(pagesWith({ everyWorkspace: [ALL_WORKSPACES] })));

  await userEvent.click(entry('Files'));

  expect(openTitle()).toBe('Files');
  expect(entry('Files').getAttribute('aria-current')).toBe('page');
  expect(entry('Members').getAttribute('aria-current')).toBeNull();
  expect(document.activeElement).toBe(entry('Files'));

  entry('Files').focus();
  await userEvent.tab();
  expect(document.activeElement).toBe(entry('All workspaces'));
  await userEvent.keyboard('{Enter}');
  expect(openTitle()).toBe('All workspaces');
  expect(document.activeElement).toBe(entry('All workspaces'));
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  await userEvent.keyboard(' ');
  expect(openTitle()).toBe('Files');
  expect(document.activeElement).toBe(entry('Files'));
});

test('navigation_004_where_the_open_page_is_given_no_more_the_first_page_opens', async () => {
  shellOfTheFrame();
  const { redraw } = draw(frame(pagesWith({ workspace: [MEMBERS, FILES, AUDIT_LOG] })));
  await userEvent.click(entry('Audit log'));
  expect(openTitle()).toBe('Audit log');

  redraw(frame(pagesWith({ workspace: [MEMBERS, FILES] })));
  expect(openTitle()).toBe('Members');
  expect(entry('Members').getAttribute('aria-current')).toBe('page');

  redraw(frame(pagesWith({ workspace: [MEMBERS, FILES, AUDIT_LOG] })));
  expect(openTitle()).toBe('Members');
});

/** Fails unless the collapse button says that the sidebar is folded, where `folded`, or unfolded. */
function expectFolded(folded: boolean): void {
  const button = screen.getByRole('button', { name: folded ? 'Expand sidebar' : 'Collapse sidebar' });
  expect(button.getAttribute('aria-expanded')).toBe(folded ? 'false' : 'true');
}

test('navigation_005_the_sidebar_starts_folded_where_the_device_keeps_it_folded', () => {
  shellOfTheFrame();
  for (const folded of [true, false]) {
    showChosen(window, { theme: 'system', sidebar_folded: folded });

    draw(frame());

    expectFolded(folded);
  }
});

test('navigation_005_each_fold_and_unfold_is_kept_on_the_device_and_the_next_frame_starts_so', async () => {
  const shell = shellOfTheFrame();
  showChosen(window, { theme: 'dark', sidebar_folded: false });
  draw(frame());

  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expectFolded(true);
  expect(shell.inputsOf('choose')).toEqual([{ choice: { sidebar_folded: true } }]);
  draw(frame());
  expectFolded(true);

  await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
  expectFolded(false);
  expect(shell.inputsOf('choose')).toEqual([
    { choice: { sidebar_folded: true } },
    { choice: { sidebar_folded: false } },
  ]);
  draw(frame());
  expectFolded(false);
  expect(document.documentElement.dataset.theme).toBe('dark');
});

test('navigation_005_where_the_device_can_t_be_asked_to_keep_a_fold_the_sidebar_folds_and_the_log_says_so', async () => {
  const shell = shellOfTheFrame();
  shell.refuse('plugin:shell|choose');
  showChosen(window, null);
  draw(frame());

  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));

  expectFolded(true);
  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'choose.unanswered', values: {} },
    }),
  );
  draw(frame());
  expectFolded(true);
});
