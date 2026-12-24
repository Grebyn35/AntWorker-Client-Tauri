import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { SIGN_OUT } from '../../tests/window/answers';
import { expectInOrder, expectNoPressTaken, expectWaiting } from '../../tests/window/page';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import {
  challenged,
  codesShownInTheWindow,
  READ_TERMS,
  SAVE,
  START_SETUP,
  signInAs,
  signOutAnswered,
} from '../../tests/window/sign_in';
import {
  owingTheProof,
  owingTheSetup,
  owingTheTerms,
  panelShown,
  read,
  signedIn,
  tryAgainOnThePanel,
  withTerms,
} from '../../tests/window/start';
import { expectLineUnder, holdingRestarts, restartLink } from '../../tests/window/update';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { menuSignOut } from '../../tests/window/window_frame';
import { accountRead } from '../../tests/window/window_frame_reads';

afterEach(removeStandInShell);

/** Has `shell` answer that the update 1.5.0 is ready, and hold each restart under way (`holdingRestarts`). */
function updateReady(shell: StandInShell): StandInShell {
  return holdingRestarts(shell, { version: '1.5.0' });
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

/**
 * The status that a screen reader hears of the update under the start-up screen's spinner,
 * `spinner`: the one other status of the spinner's column, after the spinner.
 */
function heardUnderTheSpinner(spinner: HTMLElement): HTMLElement {
  const [heard, ...more] = screen
    .getAllByRole('status')
    .filter((status) => status !== spinner && status.parentElement?.contains(spinner));
  if (heard === undefined || more.length > 0) {
    throw new Error("the spinner's column holds no one status of the update");
  }
  expectInOrder(spinner, heard);
  return heard;
}

test(
  'shell_015_a_screen_reader_hears_the_version_as_a_status_under_the_start_up_screen_s_spinner_from_its_drawing_on',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow({ kind: 'waits' });
    await startTheWindow();
    const spinner = await screen.findByRole('status', { name: 'Starting' });
    await shell.sentTimes('update_status', 1);
    const status = heardUnderTheSpinner(spinner);
    expect(status.textContent).toBe('');

    await act(() => shell.send('update_ready', { version: '1.5.0' }));
    const link = await restartLink();

    expect(heardUnderTheSpinner(spinner)).toBe(status);
    expect(status.textContent).toBe('Version 1.5.0 is ready');
    expect(screen.getByText('A new version is ready.').getAttribute('aria-hidden')).toBe('true');
    expect(status.contains(link)).toBe(false);
  },
);

test('shell_015_the_line_shows_under_can_t_reach_the_server_at_the_start', IMPORT_BOUND, async () => {
  updateReady(shellOfTheWindow({ kind: 'no_answer' }));

  await startTheWindow();

  await expectLineUnder(await panelShown());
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

  await codesShownInTheWindow(shell);

  await expectLineUnder(screen.getByRole('heading', { name: SAVE }));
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

    await expectLineUnder(await panelShown());
  },
);

/**
 * Starts the window with an update ready ({@link updateReady}), on a stand-in for the shell that takes
 * the sign-out, and waits until the window's frame shows. Gives the stand-in, and the sidebar.
 */
async function windowFrameWithAnUpdate(): Promise<{
  readonly shell: StandInShell;
  readonly sidebar: HTMLElement;
}> {
  const shell = updateReady(shellOfTheWindow(read(), signedIn, { kind: 'none' }));
  shell.replies(SIGN_OUT, signOutAnswered);
  await startTheWindow();
  return { shell, sidebar: await screen.findByRole('complementary') };
}

test(
  'shell_015_the_window_s_frame_shows_no_line_before_the_app_and_sign_in_after_its_sign_out_does',
  IMPORT_BOUND,
  async () => {
    const { sidebar } = await windowFrameWithAnUpdate();

    expect(await within(sidebar).findByText('Update ready')).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Restart to update' })).toBeNull();
    expect(screen.queryByText('A new version is ready.')).toBeNull();

    await userEvent.click(await menuSignOut());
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
    await panelShown();
    await userEvent.click(await restartLink());

    await tryAgainOnThePanel();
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
    const { shell, sidebar } = await windowFrameWithAnUpdate();
    await userEvent.click(await within(sidebar).findByRole('button', { name: 'Restart' }));

    await userEvent.click(await menuSignOut());
    await screen.findByRole('heading', { name: 'Sign in' });

    const link = await restartLink();
    expectWaiting(link, true);
    await expectNoPressTaken(userEvent.setup(), link, () => shell.inputsOf('restart_to_update').length, 1);
  },
);
