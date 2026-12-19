import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw, settled, undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, toastOf } from '../../tests/window/page';
import { type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { heardUnder, restartThatFails, screenBeforeTheApp, updateShell } from '../../tests/window/update';
import { HeldUpdate, installUpdate, Toasts, useUpdate } from './index';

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
  let ended = false;

  const end = (): void => {
    ended = true;
  };
  act(() => {
    installUpdate().then(end, end);
  });
  await shell.sentTimes('restart_to_update', 1);
  await settled();

  expect(ended).toBe(false);
  expect(screen.queryByText(FAILED)).toBeNull();
  expect(shell.inputsOf('version')).toHaveLength(0);
});

/** The link `Restart to update` under the screen before the app, once it shows. */
const restartLink = () => screen.findByRole('link', { name: 'Restart to update' });

test('shell_080_the_window_asks_which_update_is_ready_once_it_listens_for_the_message', async () => {
  const shell = updateShell({ version: '1.5.0' });
  shell.holdListens();
  draw(screenBeforeTheApp());
  await settled();

  expect(shell.inputsOf('update_status')).toHaveLength(0);
  shell.releaseListens();

  await shell.sentTimes('update_status', 1);
  expect(await restartLink()).toBeDefined();
});

test('shell_080_a_version_that_the_shell_says_while_the_ask_is_under_way_stays_whatever_the_ask_answers', async () => {
  for (const answered of [{ version: '1.9.0' }, null]) {
    const shell = updateShell(null);
    let answer = (_ready: { version: string } | null): void => undefined;
    shell.answer('update_status', () => new Promise((given) => (answer = given)));
    draw(screenBeforeTheApp());
    await shell.sentTimes('update_status', 1);

    await shell.send('update_ready', { version: '2.0.0' });
    await restartLink();
    act(() => answer(answered));
    await settled();

    expect(heardUnder().textContent).toBe('Version 2.0.0 is ready');
    undrawAndRemoveStandInShell();
  }
});

test('shell_080_the_window_asks_once_whatever_screens_it_draws_in_the_update_that_it_holds', async () => {
  const shell = updateShell({ version: '1.5.0' });
  const { redraw } = draw(screenBeforeTheApp('Sign in'));
  await restartLink();

  redraw(screenBeforeTheApp('Verify your email'));

  expect(await restartLink()).toBeDefined();
  expect(heardUnder('Verify your email').textContent).toBe('Version 1.5.0 is ready');
  expect(shell.inputsOf('update_status')).toHaveLength(1);
  expect(shell.stopped).toEqual([]);
});

test('shell_080_where_the_window_can_t_listen_for_the_message_the_log_says_so_and_it_asks_all_the_same', async () => {
  const shell = updateShell({ version: '1.5.0' });
  shell.refuse('plugin:event|listen');
  draw(screenBeforeTheApp());

  expect(await restartLink()).toBeDefined();
  expect(shell.inputsOf('log')).toContainEqual({
    line: { level: 'error', event: 'message.unheard', values: { message: 'update_ready' } },
  });
});

test('shell_080_where_the_ask_fails_the_log_says_so', async () => {
  const shell = updateShell(null);
  shell.refuse('plugin:shell|update_status');
  draw(screenBeforeTheApp());

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'update_status.unanswered', values: {} },
    }),
  );
  expect(screen.queryByRole('link')).toBeNull();
});

test('shell_080_once_undrawn_it_stops_listening_for_the_message', async () => {
  const shell = updateShell(null);
  draw(screenBeforeTheApp());
  await shell.sentTimes('update_status', 1);

  undraw();

  await waitFor(() => expect(shell.stopped).toContain('update_ready'));
  expect(shell.inputsOf('log').filter((input) => JSON.stringify(input).includes('update_ready'))).toEqual([]);
});

test('shell_080_undrawn_before_it_listens_it_stops_listening_once_it_does', async () => {
  const shell = updateShell(null);
  shell.holdListens();
  draw(screenBeforeTheApp());
  undraw();

  shell.releaseListens();

  await waitFor(() => expect(shell.stopped).toContain('update_ready'));
  expect(shell.inputsOf('log').filter((input) => JSON.stringify(input).includes('update_ready'))).toEqual([]);
});

test('shell_080_where_the_stop_fails_the_log_says_so', async () => {
  const shell = updateShell(null);
  draw(screenBeforeTheApp());
  await shell.sentTimes('update_status', 1);
  shell.refuse('plugin:event|unlisten');

  undraw();

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'message.unstopped', values: { message: 'update_ready' } },
    }),
  );
});

test('shell_081_a_restart_under_way_takes_no_other_ask_where_the_screen_that_asked_for_it_gave_way_to_another', async () => {
  const shell = updateShell({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  const { redraw } = draw(screenBeforeTheApp('Sign in'));
  await userEvent.click(await restartLink());

  redraw(screenBeforeTheApp('Verify your email'));
  const link = await restartLink();
  expect(link.getAttribute('aria-disabled')).toBe('true');
  await userEvent.click(link);
  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);

  fail();

  await waitFor(() => expect(link.getAttribute('aria-disabled')).toBeNull());
  await userEvent.click(link);
  expect(shell.inputsOf('restart_to_update')).toHaveLength(2);
});

/** A button that asks the update that the window holds for its restart twice at one press. */
function RestartTwice() {
  const update = useUpdate();
  return (
    <button
      type="button"
      onClick={() => {
        update?.restart();
        update?.restart();
      }}
    >
      Restart twice
    </button>
  );
}

test('shell_081_two_asks_for_the_restart_in_one_turn_ask_the_shell_once', async () => {
  const shell = updateShell({ version: '1.5.0' });
  draw(
    <HeldUpdate>
      <RestartTwice />
    </HeldUpdate>,
  );
  await shell.sentTimes('update_status', 1);

  await userEvent.click(screen.getByRole('button', { name: 'Restart twice' }));

  await shell.sentTimes('restart_to_update', 1);
  await settled();
  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
});
