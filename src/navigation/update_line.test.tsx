import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { draw, undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, tabTo, toastOf, tooltip } from '../../tests/window/page';
import { type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { giveSystemTheme } from '../../tests/window/system';
import { type IconName, Sidebar } from '../components';
import { Toasts } from '../shell';
import { showChosen } from './chosen';
import { Frame, type Page } from './frame';

beforeEach(() => {
  giveSystemTheme(window, false);
  showChosen(window, null);
});
afterEach(undrawAndRemoveStandInShell);

/** A page whose entry shows `icon` and `words`, and which draws its title, `words`. */
function page(key: string, icon: IconName, words: string): Page {
  return { key, icon, words, page: <h1>{words}</h1> };
}

/** The frame of the workspace Acme and the account of Olivia Owner, with the region of the toasts. */
function frame() {
  return (
    <>
      <Frame
        pages={{
          own: [],
          workspace: [page('members', 'Group', 'Members'), page('files', 'Folder', 'Files')],
          everyWorkspace: [page('all', 'Building', 'All workspaces')],
          account: [page('profile', 'User', 'Profile')],
        }}
        workspace={<Sidebar.Workspace name="Acme" aria-label="Acme, switch workspace" />}
        workspaceName="Acme"
        account={{ name: 'Olivia Owner', email: 'owner@example.com' }}
        signOut={() => Promise.resolve()}
      />
      <Toasts />
    </>
  );
}

/**
 * A stand-in for the shell whose answer to the frame's ask for the ready update is `ready`, which
 * answers that the stream doesn't reconnect and the version, `1.4.2`, keeps each choice, and holds
 * each restart under way.
 */
function shellOfTheFrame(ready: { version: string } | null): StandInShell {
  const shell = shellTakingLines();
  shell.answer('update_status', () => ready);
  shell.answer('reconnecting', () => false);
  shell.answer('version', () => '1.4.2');
  shell.answer('choose', () => null);
  shell.answer('restart_to_update', () => new Promise(() => undefined));
  return shell;
}

/** The status that a screen reader hears of the update, the sidebar's last, under that of `Reconnecting`. */
function heard(): HTMLElement {
  const statuses = within(screen.getByRole('complementary')).getAllByRole('status');
  expect(statuses).toHaveLength(2);
  return statuses[1] as HTMLElement;
}

/** The button `Restart`, once it shows. */
function restartButton(): Promise<HTMLElement> {
  return screen.findByRole('button', { name: 'Restart' });
}

/** Makes the shell's restart fail once the function that it gives is called. */
function restartThatFails(shell: StandInShell): () => void {
  let fail = (): void => undefined;
  shell.answer(
    'restart_to_update',
    () =>
      new Promise((_done, failed) => {
        fail = () => failed(new Error('install_failed'));
      }),
  );
  return () => act(() => fail());
}

test('navigation_010_while_no_update_is_ready_the_sidebar_shows_no_line', async () => {
  const shell = shellOfTheFrame(null);
  const { root } = draw(frame());

  await shell.sentTimes('update_status', 1);

  expect(screen.queryByText('Update ready')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Restart' })).toBeNull();
  expect(heard().textContent).toBe('');
  await expectAccessible(root);
});

test('navigation_010_an_update_ready_as_the_frame_asks_shows_the_line_under_the_sections_above_the_account', async () => {
  shellOfTheFrame({ version: '1.5.0' });
  const { root } = draw(frame());

  const restart = await restartButton();

  const line = screen.getByText('Update ready');
  const sidebar = screen.getByRole('complementary', { name: 'Sidebar' });
  const order = [
    within(sidebar).getByRole('navigation', { name: 'Every workspace' }),
    line,
    restart,
    within(sidebar).getByRole('button', { name: 'Olivia Owner, account menu' }),
  ];
  for (const [index, element] of order.slice(1).entries()) {
    const before = order[index] as HTMLElement;
    expect(before.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  expect(line.closest('.sidebar__line')?.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
  expect(line.closest('.motion-fade-in')).not.toBeNull();
  await expectAccessible(root);
});

test('navigation_010_an_update_that_the_shell_says_is_ready_later_shows_the_line', async () => {
  const shell = shellOfTheFrame(null);
  draw(frame());
  await shell.sentTimes('update_status', 1);

  await shell.send('update_ready', { version: '2.3.4' });

  expect(await restartButton()).toBeDefined();
  expect(screen.getByText('Update ready')).toBeDefined();
  expect(heard().textContent).toBe('Version 2.3.4 is ready');
});

test('navigation_010_the_frame_asks_once_it_listens_for_the_message', async () => {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  shell.holdListens();
  draw(frame());
  await act(() => new Promise((done) => setTimeout(done, 50)));

  expect(shell.inputsOf('update_status')).toHaveLength(0);
  shell.releaseListens();

  await shell.sentTimes('update_status', 1);
  expect(await restartButton()).toBeDefined();
});

test('navigation_010_a_version_that_the_shell_says_while_the_ask_is_under_way_stays_whatever_the_ask_answers', async () => {
  const shell = shellOfTheFrame(null);
  let answer = (_ready: { version: string } | null): void => undefined;
  shell.answer('update_status', () => new Promise((given) => (answer = given)));
  draw(frame());
  await shell.sentTimes('update_status', 1);

  await shell.send('update_ready', { version: '2.0.0' });
  await restartButton();
  act(() => answer({ version: '1.9.0' }));
  await act(() => new Promise((done) => setTimeout(done, 50)));

  expect(heard().textContent).toBe('Version 2.0.0 is ready');
});

test('navigation_010_the_account_sidebar_shows_the_line_above_the_account', async () => {
  shellOfTheFrame({ version: '1.5.0' });
  draw(frame());
  await restartButton();

  await userEvent.click(screen.getByRole('button', { name: 'Olivia Owner, account menu' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Account' }));

  const sidebar = await screen.findByRole('complementary', { name: 'Account sidebar' });
  const restart = within(sidebar).getByRole('button', { name: 'Restart' });
  const account = within(sidebar).getByRole('navigation', { name: 'Account' });
  const control = within(sidebar).getByRole('button', { name: 'Olivia Owner, account menu' });
  expect(account.compareDocumentPosition(restart) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(restart.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(sidebar).getByText('Update ready')).toBeDefined();
});

test('navigation_010_the_line_fades_in_once_and_not_again_as_the_sidebar_folds_or_shows_account', async () => {
  shellOfTheFrame({ version: '1.5.0' });
  draw(frame());
  const fading = (await restartButton()).closest('.motion-fade-in');
  expect(fading).not.toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' });
  expect(document.querySelector('.motion-fade-in')).toBe(fading);
  await userEvent.click(screen.getByRole('button', { name: 'Olivia Owner, account menu' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Account' }));
  await screen.findByRole('complementary', { name: 'Account sidebar' });

  expect((await restartButton()).closest('.motion-fade-in')).toBe(fading);
});

test('navigation_011_a_screen_reader_hears_the_version_as_a_status_and_not_the_line_s_words', async () => {
  shellOfTheFrame({ version: '1.5.0' });
  draw(frame());

  await restartButton();

  expect(heard().textContent).toBe('Version 1.5.0 is ready');
  expect(screen.getByText('Update ready').closest('[aria-hidden="true"]')).not.toBeNull();
});

test('navigation_011_the_status_is_in_the_frame_before_it_says_anything', async () => {
  const shell = shellOfTheFrame(null);
  draw(frame());
  await shell.sentTimes('update_status', 1);
  const status = heard();

  await shell.send('update_ready', { version: '1.5.0' });
  await restartButton();

  expect(heard()).toBe(status);
  expect(status.textContent).toBe('Version 1.5.0 is ready');
});

test('navigation_011_on_the_rail_the_line_is_its_icon_as_a_button_with_the_tooltip_restart_to_update', async () => {
  shellOfTheFrame({ version: '1.5.0' });
  showChosen(window, { theme: 'system', sidebar_folded: true });
  const { root } = draw(frame());

  const button = await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' });

  expect(screen.queryByText('Update ready')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Restart' })).toBeNull();
  expect(button.querySelector('svg')).not.toBeNull();
  expect(heard().textContent).toBe('Version 1.5.0 is ready');
  await tabTo(button);
  expect(tooltip()).toBe('Restart to update');
  await expectAccessible(root);
});

test('navigation_012_a_press_of_restart_asks_for_the_restart_and_the_line_says_it_is_restarting', async () => {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  const { root } = draw(frame());

  await userEvent.click(await restartButton());

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  const restarting = await screen.findByText('Restarting to update', { selector: '[aria-hidden="true"]' });
  const line = restarting.closest('.sidebar__line') as HTMLElement;
  expect(within(line).getByRole('status', { hidden: true })).toBeDefined();
  expect(within(line).queryByRole('button')).toBeNull();
  expect(screen.queryByText('Update ready')).toBeNull();
  expect(heard().textContent).toBe('Restarting to update');
  await expectAccessible(root);
});

test('navigation_012_enter_on_restart_asks_for_the_restart', async () => {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  draw(frame());
  await tabTo(await restartButton());

  await userEvent.keyboard('{Enter}');

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  expect(heard().textContent).toBe('Restarting to update');
});

test('navigation_012_space_on_restart_asks_for_the_restart', async () => {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  draw(frame());
  await tabTo(await restartButton());

  await userEvent.keyboard(' ');

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  expect(heard().textContent).toBe('Restarting to update');
});

test('navigation_012_on_the_rail_a_press_asks_for_the_restart_and_the_rail_shows_the_spinner_alone', async () => {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(frame());

  await userEvent.click(await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' }));

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  await waitFor(() => expect(heard().textContent).toBe('Restarting to update'));
  const line = document.querySelector('.sidebar__line') as HTMLElement;
  expect(line.children).toHaveLength(1);
  expect(within(line).getByRole('status', { hidden: true })).toBeDefined();
  expect(line.textContent).toBe('');
  expect(screen.queryByRole('button', { name: /Restart/ })).toBeNull();
});

/** Presses `key` on the rail's button of an update that is ready, from the keyboard, and gives the stand-in. */
async function railKey(key: string): Promise<StandInShell> {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(frame());
  await tabTo(await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' }));
  await userEvent.keyboard(key);
  return shell;
}

test('navigation_012_enter_on_the_rail_s_button_asks_for_the_restart', async () => {
  const shell = await railKey('{Enter}');

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  expect(heard().textContent).toBe('Restarting to update');
});

test('navigation_012_space_on_the_rail_s_button_asks_for_the_restart', async () => {
  const shell = await railKey(' ');

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  expect(heard().textContent).toBe('Restarting to update');
});

test('navigation_013_a_restart_that_failed_shows_the_toast_and_the_line_again_whose_button_takes_a_press', async () => {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  const { root } = draw(frame());
  await userEvent.click(await restartButton());
  await screen.findByText('Restarting to update', { selector: '[aria-hidden="true"]' });

  fail();

  const failed = await waitFor(() => toastOf("Couldn't install the update"));
  expect(
    within(failed).getByText('The app is still on version 1.4.2. Press Restart to try again.'),
  ).toBeDefined();
  await userEvent.click(await restartButton());
  expect(screen.getByText('Restarting to update', { selector: '[aria-hidden="true"]' })).toBeDefined();
  expect(shell.inputsOf('restart_to_update')).toHaveLength(2);
  await expectAccessible(root);
});

test('navigation_013_once_a_restart_pressed_by_the_keyboard_failed_focus_goes_to_restart', async () => {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  draw(frame());
  await tabTo(await restartButton());
  await userEvent.keyboard('{Enter}');
  await screen.findByText('Restarting to update', { selector: '[aria-hidden="true"]' });
  expect(document.activeElement).toBe(document.body);

  fail();

  const restart = await restartButton();
  await waitFor(() => expect(document.activeElement).toBe(restart));
});

test('navigation_013_once_a_restart_pressed_by_the_keyboard_on_the_rail_failed_focus_goes_to_its_button', async () => {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(frame());
  await tabTo(await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' }));
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(heard().textContent).toBe('Restarting to update'));
  expect(document.activeElement).toBe(document.body);

  fail();

  const button = await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' });
  await waitFor(() => expect(document.activeElement).toBe(button));
});

test('navigation_013_once_a_restart_failed_focus_that_is_on_another_control_stays_there', async () => {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  draw(frame());
  await userEvent.click(await restartButton());
  const collapse = screen.getByRole('button', { name: 'Collapse sidebar' });
  await tabTo(collapse);

  fail();

  await screen.findByRole('button', { name: 'Restart' });
  await act(() => new Promise((done) => setTimeout(done, 50)));
  expect(document.activeElement).toBe(collapse);
});

test('navigation_014_where_the_frame_can_t_listen_for_the_message_the_log_says_so_and_it_asks_all_the_same', async () => {
  const shell = shellOfTheFrame({ version: '1.5.0' });
  shell.refuse('plugin:event|listen');
  draw(frame());

  expect(await restartButton()).toBeDefined();
  expect(shell.inputsOf('log')).toContainEqual({
    line: { level: 'error', event: 'message.unheard', values: { message: 'update_ready' } },
  });
});

test('navigation_014_where_the_ask_fails_the_log_says_so', async () => {
  const shell = shellOfTheFrame(null);
  shell.refuse('plugin:shell|update_status');
  draw(frame());

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'update_status.unanswered', values: {} },
    }),
  );
  expect(screen.queryByRole('button', { name: 'Restart' })).toBeNull();
});

test('navigation_014_once_the_frame_is_undrawn_it_stops_listening_for_the_message', async () => {
  const shell = shellOfTheFrame(null);
  draw(frame());
  await shell.sentTimes('update_status', 1);

  undraw();

  await waitFor(() => expect([...shell.stopped].sort()).toEqual(['reconnecting', 'update_ready']));
  expect(shell.inputsOf('log')).toEqual([]);
});

test('navigation_014_a_frame_undrawn_before_it_listens_stops_listening_once_it_does', async () => {
  const shell = shellOfTheFrame(null);
  shell.holdListens();
  draw(frame());
  undraw();

  shell.releaseListens();

  await waitFor(() => expect([...shell.stopped].sort()).toEqual(['reconnecting', 'update_ready']));
  expect(shell.inputsOf('log')).toEqual([]);
});

test('navigation_014_where_the_stop_fails_the_log_says_so', async () => {
  const shell = shellOfTheFrame(null);
  draw(frame());
  await shell.sentTimes('update_status', 1);
  shell.refuse('plugin:event|unlisten');

  undraw();

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'message.unstopped', values: { message: 'update_ready' } },
    }),
  );
});
