import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, expectRightUnder, moveClock, tabTo, tooltip } from '../../tests/window/page';
import { REFUSED } from '../../tests/window/shell';
import { changeSystemTheme, giveSystemTheme } from '../../tests/window/system';
import {
  startWindowFrameTest,
  THE_PAGES,
  windowFrameOf,
  windowFrameShell,
} from '../../tests/window/window_frame';
import type { SendFailure } from '../shell';
import { showChosen } from './chosen';

beforeEach(startWindowFrameTest);
afterEach(undrawAndRemoveStandInShell);

/** The account's control. */
function accountControl(): HTMLElement {
  return screen.getByRole('button', { name: 'Olivia Owner, account menu' });
}

/**
 * Waits until focus is back on the account's control after the menu closed: React Aria's
 * `FocusScope` gives it back in the next animation frame after the popover leaves the page, while the page's
 * body holds focus until then.
 */
async function focusComesBack(): Promise<void> {
  await waitFor(() => expect(document.activeElement).toBe(accountControl()));
}

/** Opens the account menu with a press of the account's control, and gives it. */
async function openMenu(): Promise<HTMLElement> {
  await userEvent.click(accountControl());
  return screen.findByRole('dialog', { name: 'Olivia Owner, account menu' });
}

/**
 * Fails unless `button` shows the spinner and takes no press, where `working`, and shows none and
 * takes a press otherwise.
 */
function expectWorking(button: HTMLElement, working: boolean): void {
  expect(within(button).queryByRole('status', { hidden: true }) !== null).toBe(working);
  expect(button.getAttribute('aria-disabled')).toBe(working ? 'true' : null);
}

/** The theme that the page shows. */
function shown(): string | undefined {
  return document.documentElement.dataset.theme;
}

test('navigation_006_the_account_menu_shows_the_name_the_address_account_the_theme_sign_out_and_the_version', async () => {
  const shell = windowFrameShell();
  const { root } = draw(windowFrameOf());
  await shell.sentTimes('version', 1);
  const control = accountControl();
  expect(control.getAttribute('aria-haspopup')).toBe('dialog');
  expect(control.getAttribute('aria-expanded')).toBe('false');

  const menu = await openMenu();
  expect(control.getAttribute('aria-expanded')).toBe('true');

  const name = within(menu).getByText('Olivia Owner');
  const email = within(menu).getByText('owner@example.com');
  const account = within(menu).getByRole('button', { name: 'Account' });
  const theme = within(menu).getByRole('group', { name: 'Theme' });
  const signOut = within(menu).getByRole('button', { name: 'Sign out' });
  const version = within(menu).getByText('Version 1.4.2');
  expect(
    within(theme)
      .getAllByRole('tab')
      .map((tab) => tab.textContent),
  ).toEqual(['System', 'Light', 'Dark']);
  expect(version.closest('button')).toBeNull();
  const order = [name, email, account, theme, signOut, version];
  for (const [index, element] of order.slice(1).entries()) {
    const before = order[index] as HTMLElement;
    expect(before.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  await waitFor(() => expect(document.activeElement).toBe(account));
  await expectAccessible(root.ownerDocument.body);

  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await focusComesBack();
  expect(accountControl().getAttribute('aria-expanded')).toBe('false');
  expect(shell.inputsOf('version')).toHaveLength(1);
});

test('navigation_006_without_an_account_page_the_menu_offers_no_account_and_focus_starts_on_the_theme', async () => {
  windowFrameShell();
  showChosen(window, { theme: 'dark', sidebar_folded: false });
  const { root } = draw(windowFrameOf({ pages: { ...THE_PAGES, account: [] } }));

  const menu = await openMenu();

  expect(within(menu).queryByRole('button', { name: 'Account' })).toBeNull();
  const dark = within(within(menu).getByRole('group', { name: 'Theme' })).getByRole('tab', {
    name: 'Dark',
  });
  await waitFor(() => expect(document.activeElement).toBe(dark));
  expect(within(menu).getByRole('button', { name: 'Sign out' })).toBeDefined();
  await expectAccessible(root.ownerDocument.body);
});

test('navigation_006_the_menu_of_a_person_in_no_workspace_offers_account_where_the_frame_is_given_an_account_page', async () => {
  windowFrameShell();
  draw(windowFrameOf({ workspaceName: null }));

  const menu = await openMenu();

  const account = within(menu).getByRole('button', { name: 'Account' });
  await waitFor(() => expect(document.activeElement).toBe(account));
});

test('navigation_006_where_the_shell_doesn_t_answer_the_version_the_menu_shows_none_and_the_log_says_so', async () => {
  const shell = windowFrameShell();
  shell.refuse('plugin:shell|version');
  draw(windowFrameOf());

  const menu = await openMenu();

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'version.unanswered', values: {} },
    }),
  );
  expect(within(menu).getByRole('button', { name: 'Sign out' })).toBeTruthy();
  expect(within(menu).queryByText(/^Version/)).toBeNull();
});

test('navigation_006_on_the_rail_the_account_s_control_shows_the_name_in_a_tooltip', async () => {
  windowFrameShell();
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(windowFrameOf());

  accountControl().focus();
  await userEvent.tab();
  await userEvent.tab({ shift: true });

  expect(document.activeElement).toBe(accountControl());
  await waitFor(() => expect(tooltip()).toBe('Olivia Owner'));
});

test('navigation_006_off_the_rail_the_account_s_control_shows_no_tooltip', async () => {
  windowFrameShell();
  draw(windowFrameOf());

  await tabTo(accountControl());

  expect(tooltip()).toBeNull();
});

test('navigation_007_a_theme_chosen_in_the_menu_shows_at_once_and_is_kept_on_the_device', async () => {
  const shell = windowFrameShell();
  giveSystemTheme(window, true);
  showChosen(window, null);
  draw(windowFrameOf());
  expect(shown()).toBe('dark');
  const theme = within(await openMenu()).getByRole('group', { name: 'Theme' });

  await userEvent.click(within(theme).getByRole('tab', { name: 'Light' }));
  expect(shown()).toBe('light');
  act(() => changeSystemTheme(false));
  act(() => changeSystemTheme(true));
  expect(shown()).toBe('light');

  await userEvent.keyboard('{ArrowRight}');
  expect(shown()).toBe('dark');
  expect(within(theme).getByRole('tab', { selected: true }).textContent).toBe('Dark');
  await userEvent.keyboard('{ArrowLeft}');
  expect(shown()).toBe('light');
  await userEvent.keyboard('{ArrowRight}');
  expect(shown()).toBe('dark');

  await userEvent.click(within(theme).getByRole('tab', { name: 'System' }));
  expect(shown()).toBe('dark');
  act(() => changeSystemTheme(false));
  expect(shown()).toBe('light');
  expect(shell.inputsOf('choose')).toEqual([
    { choice: { theme: 'light' } },
    { choice: { theme: 'dark' } },
    { choice: { theme: 'light' } },
    { choice: { theme: 'dark' } },
    { choice: { theme: 'system' } },
  ]);
});

test('navigation_007_the_menu_shows_the_theme_that_the_window_holds', async () => {
  windowFrameShell();
  showChosen(window, { theme: 'dark', sidebar_folded: false });
  draw(windowFrameOf());

  const theme = within(await openMenu()).getByRole('group', { name: 'Theme' });
  expect(within(theme).getByRole('tab', { selected: true }).textContent).toBe('Dark');
  await userEvent.click(within(theme).getByRole('tab', { name: 'Light' }));
  await userEvent.keyboard('{Escape}');

  draw(windowFrameOf());
  const drawnAgain = within(await openMenu()).getByRole('group', { name: 'Theme' });
  expect(within(drawnAgain).getByRole('tab', { selected: true }).textContent).toBe('Light');
});

test('navigation_007_where_the_device_can_t_be_asked_to_keep_a_theme_the_window_shows_and_holds_it_and_the_log_says_so', async () => {
  const shell = windowFrameShell();
  shell.refuse('plugin:shell|choose');
  draw(windowFrameOf());

  const theme = within(await openMenu()).getByRole('group', { name: 'Theme' });
  await userEvent.click(within(theme).getByRole('tab', { name: 'Dark' }));

  expect(shown()).toBe('dark');
  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'choose.unanswered', values: {} },
    }),
  );
  await userEvent.keyboard('{Escape}');
  draw(windowFrameOf());
  const drawnAgain = within(await openMenu()).getByRole('group', { name: 'Theme' });
  expect(within(drawnAgain).getByRole('tab', { selected: true }).textContent).toBe('Dark');
});

test('navigation_008_sign_out_asks_for_the_sign_out_and_works_until_it_has_ended', async () => {
  windowFrameShell();
  let ended: () => void = () => undefined;
  const signOut = vi.fn(
    () =>
      new Promise<SendFailure | null>((settled) => {
        ended = () => settled(null);
      }),
  );
  draw(windowFrameOf({ signOut }));
  const menu = await openMenu();
  const button = within(menu).getByRole('button', { name: 'Sign out' });

  await userEvent.click(button);
  await userEvent.click(button);

  expect(signOut).toHaveBeenCalledTimes(1);
  expectWorking(button, true);
  await act(async () => ended());
  expectWorking(button, false);
  await userEvent.click(button);
  expect(signOut).toHaveBeenCalledTimes(2);
});

test('navigation_008_a_sign_out_that_fails_ends_the_wait_of_its_button', async () => {
  windowFrameShell();
  let failed: (why: unknown) => void = () => undefined;
  const signOut = vi.fn(() => new Promise<SendFailure | null>((_, rejected) => (failed = rejected)));
  draw(windowFrameOf({ signOut }));
  const button = within(await openMenu()).getByRole('button', { name: 'Sign out' });

  await userEvent.click(button);
  expectWorking(button, true);
  await act(async () => failed(new Error('not signed out')));

  expectWorking(button, false);
});

test('navigation_008_after_a_sign_out_that_asks_to_wait_sign_out_waits_until_then_with_its_line_under_it', async () => {
  windowFrameShell();
  const rateLimited: SendFailure = {
    ...REFUSED,
    status: 429,
    code: 'request.rate_limited',
    retry_after: 720,
  };
  let settle: (failure: SendFailure | null) => void = () => undefined;
  const signOut = vi.fn(
    () =>
      new Promise<SendFailure | null>((settled) => {
        settle = settled;
      }),
  );
  const { root } = draw(windowFrameOf({ signOut }));
  const button = within(await openMenu()).getByRole('button', { name: 'Sign out' });
  // The clock of the wait, and not the frames of animation, which React Aria's focus waits for.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  const person = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  await person.click(button);
  await act(async () => settle(rateLimited));

  const line = screen.getByText('Too many tries. You can try again in 12 minutes.');
  expectRightUnder(line, button);
  expect(button.hasAttribute('disabled')).toBe(true);
  await expectAccessible(root.ownerDocument.body);
  moveClock(719_999);
  await person.keyboard('{Enter}');
  expect(signOut).toHaveBeenCalledTimes(1);

  moveClock(1);
  expect(screen.queryByText(/Too many tries/)).toBeNull();
  await person.click(button);
  expect(signOut).toHaveBeenCalledTimes(2);
  // The menu closes on the real clock, so that React Aria gives focus back before the next test.
  vi.useRealTimers();
  await act(async () => settle(null));
  await userEvent.keyboard('{Escape}');
  await focusComesBack();
});

test('navigation_008_a_sign_out_that_ends_with_null_leaves_sign_out_waiting_for_nothing', async () => {
  windowFrameShell();
  const signOut = vi.fn(() => Promise.resolve<SendFailure | null>(null));
  draw(windowFrameOf({ signOut }));
  const button = within(await openMenu()).getByRole('button', { name: 'Sign out' });

  await userEvent.click(button);
  await waitFor(() => expectWorking(button, false));

  expect(screen.queryByText(/Too many tries/)).toBeNull();
  await userEvent.click(button);
  expect(signOut).toHaveBeenCalledTimes(2);
});

test('navigation_009_account_shows_the_account_sidebar_on_its_first_page_unfolded_with_focus_back_on_the_control', async () => {
  windowFrameShell();
  showChosen(window, { theme: 'system', sidebar_folded: true });
  const { root } = draw(windowFrameOf());

  await userEvent.click(within(await openMenu()).getByRole('button', { name: 'Account' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const sidebar = screen.getByRole('complementary', { name: 'Account sidebar' });
  expect(within(sidebar).getByRole('button', { name: 'Back to Acme' })).toBeTruthy();
  const account = within(sidebar).getByRole('navigation', { name: 'Account' });
  expect(
    within(account)
      .getAllByRole('button')
      .map((entry) => entry.textContent),
  ).toEqual(['Profile', 'Security']);
  expect(within(account).getByRole('button', { name: 'Profile' }).getAttribute('aria-current')).toBe('page');
  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Profile');
  expect(within(sidebar).queryByRole('button', { name: /sidebar$/ })).toBeNull();
  expect(within(sidebar).queryByRole('button', { name: 'Acme, switch workspace' })).toBeNull();
  await focusComesBack();
  // Off the rail, an entry that keyboard focus reaches shows no tooltip (COMPONENTS-024).
  const profile = within(account).getByRole('button', { name: 'Profile' });
  profile.focus();
  await userEvent.tab();
  await userEvent.tab({ shift: true });
  expect(document.activeElement).toBe(profile);
  expect(tooltip()).toBeNull();
  await expectAccessible(root);
});

test('navigation_009_back_shows_the_sidebar_on_the_page_that_was_open_folded_as_kept_with_focus_on_its_entry', async () => {
  windowFrameShell();
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(windowFrameOf());
  await userEvent.click(screen.getByRole('button', { name: 'Files' }));
  await userEvent.click(within(await openMenu()).getByRole('button', { name: 'Account' }));
  const sidebar = screen.getByRole('complementary', { name: 'Account sidebar' });
  await userEvent.click(within(sidebar).getByRole('button', { name: 'Security' }));
  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Security');
  expect(document.activeElement).toBe(within(sidebar).getByRole('button', { name: 'Security' }));

  await userEvent.click(within(sidebar).getByRole('button', { name: 'Back to Acme' }));

  const workspace = screen.getByRole('complementary', { name: 'Sidebar' });
  const files = within(workspace).getByRole('button', { name: 'Files' });
  expect(files.getAttribute('aria-current')).toBe('page');
  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Files');
  expect(
    within(workspace).getByRole('button', { name: 'Expand sidebar' }).getAttribute('aria-expanded'),
  ).toBe('false');
  expect(document.activeElement).toBe(files);

  await userEvent.click(within(await openMenu()).getByRole('button', { name: 'Account' }));
  const again = screen.getByRole('navigation', { name: 'Account' });
  expect(within(again).getByRole('button', { name: 'Profile' }).getAttribute('aria-current')).toBe('page');
});

test('navigation_009_back_shows_the_sidebar_unfolded_where_the_window_holds_it_unfolded', async () => {
  windowFrameShell();
  draw(windowFrameOf());
  await userEvent.click(within(await openMenu()).getByRole('button', { name: 'Account' }));
  const sidebar = screen.getByRole('complementary', { name: 'Account sidebar' });

  await userEvent.click(within(sidebar).getByRole('button', { name: 'Back to Acme' }));

  const workspace = screen.getByRole('complementary', { name: 'Sidebar' });
  expect(
    within(workspace).getByRole('button', { name: 'Collapse sidebar' }).getAttribute('aria-expanded'),
  ).toBe('true');
});

test('navigation_009_where_the_open_page_of_the_account_sidebar_is_given_no_more_its_first_page_opens', async () => {
  windowFrameShell();
  const { redraw } = draw(windowFrameOf());
  await userEvent.click(within(await openMenu()).getByRole('button', { name: 'Account' }));
  const sidebar = screen.getByRole('complementary', { name: 'Account sidebar' });
  await userEvent.click(within(sidebar).getByRole('button', { name: 'Security' }));
  const [profile] = THE_PAGES.account;

  redraw(windowFrameOf({ pages: { ...THE_PAGES, account: profile === undefined ? [] : [profile] } }));
  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Profile');
  redraw(windowFrameOf());

  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Profile');
  expect(within(sidebar).getByRole('button', { name: 'Security' }).getAttribute('aria-current')).toBeNull();
});

test('navigation_009_a_first_page_of_the_account_sidebar_that_is_given_no_more_doesn_t_open_again_where_it_is_given_again_first', async () => {
  windowFrameShell();
  const { redraw } = draw(windowFrameOf());
  await userEvent.click(within(await openMenu()).getByRole('button', { name: 'Account' }));
  const [, security] = THE_PAGES.account;
  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Profile');

  redraw(windowFrameOf({ pages: { ...THE_PAGES, account: security === undefined ? [] : [security] } }));
  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Security');
  redraw(windowFrameOf());

  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Security');
});

test('navigation_009_a_first_page_of_the_account_sidebar_that_is_given_no_more_opens_again_where_it_is_given_again_as_the_open_page_is_given_no_more', async () => {
  windowFrameShell();
  const { redraw } = draw(windowFrameOf());
  await userEvent.click(within(await openMenu()).getByRole('button', { name: 'Account' }));
  const [profile, security] = THE_PAGES.account;
  redraw(windowFrameOf({ pages: { ...THE_PAGES, account: security === undefined ? [] : [security] } }));
  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Security');

  redraw(windowFrameOf({ pages: { ...THE_PAGES, account: profile === undefined ? [] : [profile] } }));

  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Profile');
});

test('navigation_009_where_the_account_sidebar_is_given_no_page_the_first_page_that_it_is_given_after_opens', async () => {
  windowFrameShell();
  const { redraw } = draw(windowFrameOf());
  await userEvent.click(within(await openMenu()).getByRole('button', { name: 'Account' }));
  const [profile, security] = THE_PAGES.account;
  redraw(windowFrameOf({ pages: { ...THE_PAGES, account: [] } }));

  redraw(
    windowFrameOf({
      pages: {
        ...THE_PAGES,
        account: profile === undefined || security === undefined ? [] : [security, profile],
      },
    }),
  );

  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Security');
});
