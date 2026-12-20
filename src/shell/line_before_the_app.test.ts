import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { accountRead } from '../../tests/window/frame_reads';
import type { StandInShell } from '../../tests/window/shell';
import { removeStandInShell } from '../../tests/window/shell';
import {
  CODE,
  challenged,
  READ_TERMS,
  SAVE,
  SIGN_OUT,
  START_SETUP,
  setupCodeBoxes,
  setupStarted,
  signInAs,
  signOutAnswered,
  TURN_ON,
  turnedOn,
} from '../../tests/window/sign_in';
import {
  owingTheProof,
  owingTheSetup,
  owingTheTerms,
  read,
  signedIn,
  withTerms,
} from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';

afterEach(removeStandInShell);

/** Has `shell` answer that the update 1.5.0 is ready, and hold each restart under way. */
function updateReady(shell: StandInShell): StandInShell {
  shell.answer('update_status', () => ({ version: '1.5.0' }));
  shell.answer('restart_to_update', () => new Promise(() => undefined));
  return shell;
}

/** The link `Restart to update`, once it shows. */
const restartLink = () => screen.findByRole('link', { name: 'Restart to update' });

/**
 * Fails unless the line that says an update is ready shows under the panel, or the spinner, that
 * holds `shown`: the last of the column whose first holds `shown`.
 */
async function expectLineUnder(shown: HTMLElement): Promise<void> {
  const line = (await restartLink()).closest('p');
  const column = line?.parentElement;
  expect(column?.lastElementChild).toBe(line);
  expect(column?.firstElementChild?.contains(shown)).toBe(true);
}

test(
  'shell_015_the_line_shows_under_the_start_up_screen_s_spinner_while_the_start_reads_the_capabilities',
  IMPORT_BOUND,
  async () => {
    updateReady(shellOfTheWindow({ kind: 'waits' }));

    await startTheWindow();

    await expectLineUnder(await screen.findByRole('status', { name: 'Starting' }));
  },
);

test('shell_015_the_line_shows_under_can_t_reach_the_server_at_the_start', IMPORT_BOUND, async () => {
  updateReady(shellOfTheWindow({ kind: 'no_answer' }));

  await startTheWindow();

  await expectLineUnder(await screen.findByRole('heading', { name: "Can't reach the server" }));
});

test('shell_015_the_line_shows_under_sign_in', IMPORT_BOUND, async () => {
  updateReady(shellOfTheWindow(read()));

  await startTheWindow();

  await expectLineUnder(await screen.findByRole('heading', { name: 'Sign in' }));
});

test('shell_015_the_line_shows_under_the_two_step_code', IMPORT_BOUND, async () => {
  const shell = updateReady(shellOfTheWindow(read()));
  shell.replies('POST /v1/sessions', challenged);
  await startTheWindow();
  await screen.findByRole('heading', { name: 'Sign in' });

  await signInAs(userEvent);

  await expectLineUnder(await screen.findByRole('heading', { name: 'Two-step verification' }));
});

test('shell_015_the_line_shows_under_verify_your_email', IMPORT_BOUND, async () => {
  updateReady(shellOfTheWindow(read(), owingTheProof));

  await startTheWindow();

  await expectLineUnder(await screen.findByRole('heading', { name: 'Verify your email' }));
});

test('shell_015_the_line_shows_under_set_up_authenticator', IMPORT_BOUND, async () => {
  const shell = updateReady(shellOfTheWindow(read(), owingTheSetup));
  shell.replies(START_SETUP, { kind: 'waits' });

  await startTheWindow();

  await expectLineUnder(await screen.findByRole('heading', { name: 'Set up two-step verification' }));
});

test('shell_015_the_line_shows_under_the_recovery_codes', IMPORT_BOUND, async () => {
  const shell = updateReady(shellOfTheWindow(read(), owingTheSetup));
  shell.replies(START_SETUP, setupStarted);
  shell.replies(TURN_ON, turnedOn);
  await startTheWindow();

  await userEvent.type(await waitFor(setupCodeBoxes), `${CODE}{Enter}`);

  await expectLineUnder(await screen.findByRole('heading', { name: SAVE }));
});

test('shell_015_the_line_shows_under_accept_terms', IMPORT_BOUND, async () => {
  const shell = updateReady(shellOfTheWindow(read(withTerms), owingTheTerms));
  shell.replies(READ_TERMS, { kind: 'waits' });

  await startTheWindow();

  await expectLineUnder(await screen.findByRole('heading', { name: 'Updated terms' }));
});

test(
  'shell_015_the_line_shows_under_the_start_up_screen_s_spinner_while_the_reads_of_the_window_s_frame_are_under_way',
  IMPORT_BOUND,
  async () => {
    const shell = updateReady(shellOfTheWindow(read(), signedIn));
    shell.replies('GET /v1/users/me', { kind: 'waits' });

    await startTheWindow();
    await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1));

    await expectLineUnder(screen.getByRole('status', { name: 'Starting' }));
  },
);

test(
  'shell_015_the_line_shows_under_can_t_reach_the_server_where_a_read_of_the_window_s_frame_failed',
  IMPORT_BOUND,
  async () => {
    const shell = updateReady(shellOfTheWindow(read(), signedIn));
    shell.replies('GET /v1/users/me', { kind: 'no_answer' });

    await startTheWindow();

    await expectLineUnder(await screen.findByRole('heading', { name: "Can't reach the server" }));
  },
);

test(
  'shell_015_the_window_s_frame_shows_no_line_before_the_app_and_sign_in_after_its_sign_out_does',
  IMPORT_BOUND,
  async () => {
    const shell = updateReady(shellOfTheWindow(read(), signedIn, { kind: 'none' }));
    shell.replies(SIGN_OUT, signOutAnswered);

    await startTheWindow();
    const sidebar = await screen.findByRole('complementary');

    expect(await within(sidebar).findByText('Update ready')).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Restart to update' })).toBeNull();
    expect(screen.queryByText('A new version is ready.')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Olivia Owner, account menu' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Sign out' }),
    );
    await expectLineUnder(await screen.findByRole('heading', { name: 'Sign in' }));
  },
);

test(
  'shell_080_the_window_s_composition_file_draws_each_screen_inside_the_one_update_that_the_window_holds',
  IMPORT_BOUND,
  async () => {
    const shell = updateReady(shellOfTheWindow({ kind: 'waits' }));
    await startTheWindow();
    await expectLineUnder(await screen.findByRole('status', { name: 'Starting' }));

    await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));

    await expectLineUnder(await screen.findByRole('heading', { name: 'Sign in' }));
    expect(shell.inputsOf('update_status')).toHaveLength(1);
  },
);

test(
  'shell_081_a_restart_asked_for_under_can_t_reach_the_server_leaves_the_window_s_frame_no_press_while_it_is_under_way',
  IMPORT_BOUND,
  async () => {
    const shell = updateReady(shellOfTheWindow(read(), signedIn));
    shell.replies('GET /v1/users/me', { kind: 'no_answer' }, { kind: 'waits' });
    await startTheWindow();
    await screen.findByRole('heading', { name: "Can't reach the server" });
    await userEvent.click(await restartLink());

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await act(async () => shell.answerWaiting('GET /v1/users/me', accountRead));

    const sidebar = await screen.findByRole('complementary');
    expect(
      await within(sidebar).findByText('Restarting to update', { selector: '[aria-hidden="true"]' }),
    ).toBeDefined();
    expect(within(sidebar).queryByRole('button', { name: 'Restart' })).toBeNull();
    expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  },
);

test(
  'shell_081_a_restart_asked_for_in_the_window_s_frame_leaves_the_link_under_sign_in_no_press_after_a_sign_out',
  IMPORT_BOUND,
  async () => {
    const shell = updateReady(shellOfTheWindow(read(), signedIn, { kind: 'none' }));
    shell.replies(SIGN_OUT, signOutAnswered);
    await startTheWindow();
    const sidebar = await screen.findByRole('complementary');
    await userEvent.click(await within(sidebar).findByRole('button', { name: 'Restart' }));

    await userEvent.click(screen.getByRole('button', { name: 'Olivia Owner, account menu' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Sign out' }),
    );
    await screen.findByRole('heading', { name: 'Sign in' });

    const link = await restartLink();
    expect(link.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(link);
    expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  },
);
