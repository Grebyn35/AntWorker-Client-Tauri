import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  closedFading,
  expectNoPressTaken,
  expectWaiting,
  expectWorking,
  focusByKeyboard,
  focusComesBackTo,
  tabTo,
} from '../../tests/window/controls';
import { draw, settled } from '../../tests/window/draw';
import {
  deferred,
  expectAccessible,
  expectInOrder,
  expectRightUnder,
  shownTheme,
  toastOf,
  tooltip,
} from '../../tests/window/page';
import { REFUSED } from '../../tests/window/shell';
import { expectFolded } from '../../tests/window/sidebar';
import { changeSystemTheme, giveSystemTheme } from '../../tests/window/system';
import {
  accountControl,
  accountSidebarDrawn,
  chosenIn,
  menuSignOut,
  menuTheme,
  openAccountMenu,
  openTitle,
  PROFILE,
  pagesWith,
  SECURITY,
  startWindowFrameTest,
  themeIn,
  toAccount,
  windowFrameOf,
  windowFrameShell,
} from '../../tests/window/window_frame';
import { type SendFailure, Toasts } from '../shell';
import { showChosen } from './chosen';

beforeEach(startWindowFrameTest);

/**
 * A sign-out each of whose calls gives a promise of its own ({@link deferred}), with what settles
 * the latest call's: `end`, with what the sign-out ended with, and `fail`, with a failure.
 */
function heldSignOut() {
  let latest = deferred<SendFailure | null>();
  const signOut = vi.fn(() => {
    latest = deferred<SendFailure | null>();
    return latest.promise;
  });
  return {
    signOut,
    end: (ended: SendFailure | null) => latest.resolve(ended),
    fail: (why: unknown) => latest.reject(why),
  };
}

/**
 * Fails unless the account menu, once `Escape` closed it and the window's frame is drawn again,
 * shows `theme` chosen in its group `Theme`.
 */
async function expectChosenOnceDrawnAgain(theme: string): Promise<void> {
  await userEvent.keyboard('{Escape}');
  draw(windowFrameOf());
  expect(chosenIn(await menuTheme())).toBe(theme);
}

test('navigation_006_the_account_menu_shows_the_name_the_address_account_the_theme_sign_out_and_the_version', async () => {
  const shell = windowFrameShell();
  const { root } = draw(windowFrameOf());
  await shell.sentTimes('version', 1);
  const control = accountControl();
  expect(control.getAttribute('aria-haspopup')).toBe('dialog');
  expect(control.getAttribute('aria-expanded')).toBe('false');

  const menu = await openAccountMenu();
  expect(control.getAttribute('aria-expanded')).toBe('true');

  const name = within(menu).getByText('Olivia Owner');
  const email = within(menu).getByText('owner@example.com');
  const account = within(menu).getByRole('button', { name: 'Account' });
  const theme = themeIn(menu);
  const label = within(theme).getByText('Theme');
  const themes = within(theme).getAllByRole('tab');
  const signOut = within(menu).getByRole('button', { name: 'Sign out' });
  const version = within(menu).getByText('Version 1.4.2');
  expect(themes.map((tab) => tab.textContent)).toEqual(['System', 'Light', 'Dark']);
  expect(version.closest('button')).toBeNull();
  expectInOrder(name, email, account, label, ...themes, signOut, version);
  await waitFor(() => expect(document.activeElement).toBe(account));
  await expectAccessible(root.ownerDocument.body);

  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await focusComesBackTo(accountControl);
  expect(accountControl().getAttribute('aria-expanded')).toBe('false');
  expect(shell.inputsOf('version')).toHaveLength(1);
});

test('navigation_006_the_menu_is_drawn_anew_where_it_opens_again_while_it_fades_out', async () => {
  windowFrameShell();
  draw(windowFrameOf());
  const account = () => screen.getByRole('button', { name: 'Account' });
  await openAccountMenu();
  await waitFor(() => expect(document.activeElement).toBe(account()));
  const faded = await closedFading(() => userEvent.keyboard('{Escape}'));

  await openAccountMenu();

  await waitFor(() => expect(document.activeElement).toBe(account()));
  await faded();
});

test('navigation_006_a_screen_reader_hears_the_group_s_name_and_not_the_label_theme', async () => {
  windowFrameShell();
  draw(windowFrameOf());

  const theme = await menuTheme();

  expect(within(theme).getByText('Theme').closest('[aria-hidden="true"]')).not.toBeNull();
});

test('navigation_006_without_an_account_page_the_menu_offers_no_account_and_focus_starts_on_the_theme', async () => {
  windowFrameShell();
  showChosen(window, { theme: 'light', sidebar_folded: false });
  draw(windowFrameOf({ pages: pagesWith({ account: [] }) }));

  const menu = await openAccountMenu();

  expect(within(menu).queryByRole('button', { name: 'Account' })).toBeNull();
  const light = within(themeIn(menu)).getByRole('tab', { name: 'Light' });
  await waitFor(() => expect(document.activeElement).toBe(light));
  expect(within(menu).getByRole('button', { name: 'Sign out' })).toBeDefined();
});

test('navigation_006_the_menu_of_a_person_in_no_workspace_offers_account_where_the_window_s_frame_is_given_an_account_page', async () => {
  windowFrameShell();
  draw(windowFrameOf({ workspaceName: null }));

  const menu = await openAccountMenu();

  const account = within(menu).getByRole('button', { name: 'Account' });
  await waitFor(() => expect(document.activeElement).toBe(account));
});

test('navigation_006_where_the_shell_doesn_t_answer_the_version_the_menu_shows_none_and_the_log_says_so', async () => {
  const shell = windowFrameShell();
  shell.refuse('plugin:shell|version');
  draw(windowFrameOf());

  const menu = await openAccountMenu();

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

  await focusByKeyboard(accountControl());

  await waitFor(() => expect(tooltip()).toBe('Olivia Owner'));
});

test('navigation_006_off_the_rail_the_account_s_control_shows_no_tooltip', async () => {
  windowFrameShell();
  draw(windowFrameOf());

  await tabTo(accountControl());

  expect(tooltip()).toBeNull();
});

/** Opens the Account sidebar from the menu of a window's frame whose sidebar the person folded. */
async function toAccountFromTheRail(): Promise<void> {
  windowFrameShell();
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(windowFrameOf());
  await toAccount();
}

test('navigation_006_in_the_account_sidebar_the_account_s_control_shows_no_tooltip_where_the_person_folded_the_sidebar', async () => {
  await toAccountFromTheRail();
  await focusComesBackTo(accountControl);

  await focusByKeyboard(accountControl());
  await settled();

  expect(tooltip()).toBeNull();
});

test('navigation_007_a_theme_chosen_in_the_menu_shows_at_once_and_is_kept_on_the_device', async () => {
  const shell = windowFrameShell();
  // The shell's answer of a choice never comes, so each theme that the test reads shows before it.
  shell.answer('choose', () => deferred<null>().promise);
  giveSystemTheme(window, true);
  showChosen(window, null);
  draw(windowFrameOf());
  expect(shownTheme()).toBe('dark');
  const theme = await menuTheme();

  await userEvent.click(within(theme).getByRole('tab', { name: 'Light' }));
  expect(shownTheme()).toBe('light');
  act(() => changeSystemTheme(false));
  act(() => changeSystemTheme(true));
  expect(shownTheme()).toBe('light');

  await userEvent.keyboard('{ArrowRight}');
  expect(shownTheme()).toBe('dark');
  expect(chosenIn(theme)).toBe('Dark');
  await userEvent.keyboard('{ArrowLeft}');
  expect(shownTheme()).toBe('light');
  await userEvent.keyboard('{ArrowRight}');
  expect(shownTheme()).toBe('dark');

  await userEvent.click(within(theme).getByRole('tab', { name: 'System' }));
  expect(shownTheme()).toBe('dark');
  act(() => changeSystemTheme(false));
  expect(shownTheme()).toBe('light');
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

  const theme = await menuTheme();
  expect(chosenIn(theme)).toBe('Dark');
  await userEvent.click(within(theme).getByRole('tab', { name: 'Light' }));

  await expectChosenOnceDrawnAgain('Light');
});

test('navigation_007_where_the_device_can_t_be_asked_to_keep_a_theme_the_window_shows_and_holds_it_and_the_log_says_so', async () => {
  const shell = windowFrameShell();
  shell.refuse('plugin:shell|choose');
  draw(windowFrameOf());

  await userEvent.click(within(await menuTheme()).getByRole('tab', { name: 'Dark' }));

  expect(shownTheme()).toBe('dark');
  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'choose.unanswered', values: {} },
    }),
  );
  await expectChosenOnceDrawnAgain('Dark');
});

test('navigation_008_sign_out_asks_for_the_sign_out_and_works_until_it_has_ended', async () => {
  windowFrameShell();
  const { signOut, end } = heldSignOut();
  const { root } = draw(windowFrameOf({ signOut }));
  const button = await menuSignOut();

  await userEvent.click(button);

  expectWorking(button, true);
  await expectNoPressTaken(userEvent.setup(), button, () => signOut.mock.calls.length, 1);
  await expectAccessible(root.ownerDocument.body);
  await act(async () => end(null));
  expectWorking(button, false);
  await userEvent.click(button);
  expect(signOut).toHaveBeenCalledTimes(2);
});

test('navigation_008_a_sign_out_that_fails_ends_the_work_of_its_button', async () => {
  windowFrameShell();
  const { signOut, fail } = heldSignOut();
  draw(windowFrameOf({ signOut }));
  const button = await menuSignOut();

  await userEvent.click(button);
  expectWorking(button, true);
  await act(async () => fail(new Error('not signed out')));

  expectWorking(button, false);
});

test('navigation_008_after_a_sign_out_that_asks_to_wait_sign_out_waits_until_then_with_its_line_under_it', async () => {
  windowFrameShell();
  const rateLimited: SendFailure = { ...REFUSED, ...TOO_MANY };
  const { signOut, end } = heldSignOut();
  const { root } = draw(
    <>
      {windowFrameOf({ signOut })}
      <Toasts />
    </>,
  );
  const button = await menuSignOut();
  // The test moves the clock from here on: the focus of the menu, which has opened, waited for a
  // frame of animation, which that clock holds too.
  const person = personWithClock();

  await person.click(button);
  await act(async () => end(rateLimited));

  const line = screen.getByText('Too many tries. You can try again in 12 minutes.');
  expectRightUnder(line, button);
  expectWaiting(button, true);
  // The line says it, so no toast does.
  expect(screen.queryByRole('alertdialog', { name: "Couldn't sign out" })).toBeNull();
  await expectAccessible(root.ownerDocument.body);
  const calls = () => signOut.mock.calls.length;
  await expectNoPressTaken(person, button, calls, 1);
  moveClock(719_999);
  expectRightUnder(screen.getByText('Too many tries. You can try again in 1 minute.'), button);
  expectWaiting(button, true);
  await expectNoPressTaken(person, button, calls, 1);

  moveClock(1);
  expect(screen.queryByText(/Too many tries/)).toBeNull();
  expectWaiting(button, false);
  // The menu closes on the real clock, so that React Aria gives focus back before the next test.
  vi.useRealTimers();
  await userEvent.click(button);
  expect(signOut).toHaveBeenCalledTimes(2);
  await act(async () => end(null));
  await userEvent.keyboard('{Escape}');
  await focusComesBackTo(accountControl);
});

test('navigation_008_where_the_menu_closed_meanwhile_a_toast_says_too_that_the_sign_out_waits', async () => {
  windowFrameShell();
  const { signOut, end } = heldSignOut();
  draw(
    <>
      {windowFrameOf({ signOut })}
      <Toasts />
    </>,
  );
  await userEvent.click(await menuSignOut());
  await userEvent.keyboard('{Escape}');
  await focusComesBackTo(accountControl);

  await act(async () => end({ ...REFUSED, ...TOO_MANY }));

  const toast = within(toastOf("Couldn't sign out"));
  expect(toast.getByText('Too many tries. You can try again in 12 minutes.')).toBeDefined();
  const button = await menuSignOut();
  expectWaiting(button, true);
  await userEvent.keyboard('{Escape}');
  await focusComesBackTo(accountControl);
});

test('navigation_008_a_sign_out_that_ends_with_null_leaves_sign_out_waiting_for_nothing', async () => {
  windowFrameShell();
  const signOut = vi.fn(() => Promise.resolve<SendFailure | null>(null));
  draw(windowFrameOf({ signOut }));
  const button = await menuSignOut();

  await userEvent.click(button);
  await waitFor(() => expectWorking(button, false));

  expect(screen.queryByText(/Too many tries/)).toBeNull();
  await userEvent.click(button);
  expect(signOut).toHaveBeenCalledTimes(2);
});

test('navigation_009_account_shows_the_account_sidebar_on_its_first_page_unfolded_with_focus_back_on_the_control', async () => {
  await toAccountFromTheRail();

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
  expect(openTitle()).toBe('Profile');
  expect(within(sidebar).queryByRole('button', { name: /sidebar$/ })).toBeNull();
  expect(within(sidebar).queryByRole('button', { name: 'Acme, switch workspace' })).toBeNull();
  await focusComesBackTo(accountControl);
  // Off the rail, an entry that keyboard focus reaches shows no tooltip (COMPONENTS-024).
  await focusByKeyboard(within(account).getByRole('button', { name: 'Profile' }));
  expect(tooltip()).toBeNull();
});

test('navigation_009_back_shows_the_sidebar_on_the_page_that_was_open_folded_as_kept_with_focus_on_its_entry', async () => {
  windowFrameShell();
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(windowFrameOf());
  await userEvent.click(screen.getByRole('button', { name: 'Files' }));
  await toAccount();
  const sidebar = screen.getByRole('complementary', { name: 'Account sidebar' });
  await userEvent.click(within(sidebar).getByRole('button', { name: 'Security' }));
  expect(openTitle()).toBe('Security');
  expect(document.activeElement).toBe(within(sidebar).getByRole('button', { name: 'Security' }));

  await userEvent.click(within(sidebar).getByRole('button', { name: 'Back to Acme' }));

  const workspace = screen.getByRole('complementary', { name: 'Sidebar' });
  const files = within(workspace).getByRole('button', { name: 'Files' });
  expect(files.getAttribute('aria-current')).toBe('page');
  expect(openTitle()).toBe('Files');
  expectFolded(true, workspace);
  expect(document.activeElement).toBe(files);

  await toAccount();
  const again = screen.getByRole('navigation', { name: 'Account' });
  expect(within(again).getByRole('button', { name: 'Profile' }).getAttribute('aria-current')).toBe('page');
});

test('navigation_009_back_shows_the_sidebar_unfolded_where_the_window_holds_it_unfolded', async () => {
  await accountSidebarDrawn();
  const sidebar = screen.getByRole('complementary', { name: 'Account sidebar' });

  await userEvent.click(within(sidebar).getByRole('button', { name: 'Back to Acme' }));

  const workspace = screen.getByRole('complementary', { name: 'Sidebar' });
  expectFolded(false, workspace);
});

test('navigation_009_where_the_open_page_of_the_account_sidebar_is_given_no_more_its_first_page_opens', async () => {
  const redraw = await accountSidebarDrawn();
  const sidebar = screen.getByRole('complementary', { name: 'Account sidebar' });
  await userEvent.click(within(sidebar).getByRole('button', { name: 'Security' }));

  redraw({ pages: { account: [PROFILE] } });
  expect(openTitle()).toBe('Profile');
  redraw();

  expect(openTitle()).toBe('Profile');
  expect(within(sidebar).getByRole('button', { name: 'Security' }).getAttribute('aria-current')).toBeNull();
});

test('navigation_009_a_first_page_of_the_account_sidebar_that_is_given_no_more_doesn_t_open_again_where_it_is_given_again_first', async () => {
  const redraw = await accountSidebarDrawn();
  expect(openTitle()).toBe('Profile');

  redraw({ pages: { account: [SECURITY] } });
  expect(openTitle()).toBe('Security');
  redraw();

  expect(openTitle()).toBe('Security');
});

test('navigation_009_a_first_page_of_the_account_sidebar_that_is_given_no_more_opens_again_where_it_is_given_again_as_the_open_page_is_given_no_more', async () => {
  const redraw = await accountSidebarDrawn();
  redraw({ pages: { account: [SECURITY] } });
  expect(openTitle()).toBe('Security');

  redraw({ pages: { account: [PROFILE] } });

  expect(openTitle()).toBe('Profile');
});

test('navigation_009_where_the_account_sidebar_is_given_no_page_the_first_page_that_it_is_given_after_opens', async () => {
  const redraw = await accountSidebarDrawn();
  redraw({ pages: { account: [] } });

  redraw({ pages: { account: [SECURITY, PROFILE] } });

  expect(openTitle()).toBe('Security');
});
