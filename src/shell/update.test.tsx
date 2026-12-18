import { screen, within } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, toastOf } from '../../tests/window/page';
import { type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { installUpdate, Toasts } from './index';

afterEach(undrawAndRemoveStandInShell);

const FAILED = "Couldn't install the update";

/** The region of the toasts, on a stand-in for the shell whose restart fails. */
function failingRestart(): StandInShell {
  const shell = shellTakingLines();
  shell.answer('restart_to_update', () => Promise.reject(new Error('install_failed')));
  draw(<Toasts />);
  return shell;
}

test('shell_076_a_restart_that_failed_shows_a_toast_of_the_version_that_runs_once_it_is_asked_for', async () => {
  const shell = failingRestart();
  shell.answer('version', () => '1.4.2');

  await act(() => installUpdate());

  const failed = toastOf(FAILED);
  expect(
    within(failed).getByText('The app is still on version 1.4.2. Press Restart to try again.'),
  ).toBeDefined();
  expect(within(failed).getByRole('button', { name: 'Close' })).toBeDefined();
  expect(shell.sent.map((sent) => sent.command)).toEqual(['restart_to_update', 'version']);
  await expectAccessible(screen.getByRole('region'));
});

test('shell_076_where_the_version_that_runs_can_t_be_asked_for_the_toast_says_to_try_again_and_the_log_says_so', async () => {
  const shell = failingRestart();
  shell.refuse('plugin:shell|version');

  await act(() => installUpdate());

  expect(within(toastOf(FAILED)).getByText('Nothing was changed. Try again.')).toBeDefined();
  expect(shell.inputsOf('log')).toContainEqual({
    line: { level: 'error', event: 'version.unanswered', values: {} },
  });
});

test('shell_076_while_the_restart_is_under_way_no_toast_shows_and_the_ask_hasn_t_settled', async () => {
  const shell = shellTakingLines();
  shell.answer('restart_to_update', () => new Promise(() => undefined));
  shell.answer('version', () => '1.4.2');
  draw(<Toasts />);
  let settled = false;

  const ended = (): void => {
    settled = true;
  };
  act(() => {
    installUpdate().then(ended, ended);
  });
  await shell.sentTimes('restart_to_update', 1);
  await act(() => new Promise((done) => setTimeout(done, 50)));

  expect(settled).toBe(false);
  expect(screen.queryByText(FAILED)).toBeNull();
  expect(shell.inputsOf('version')).toHaveLength(0);
});
