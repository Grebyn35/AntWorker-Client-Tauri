import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { undraw } from '../../tests/window/draw';
import { expectAccessible, toastOf } from '../../tests/window/page';
import { type Reply, removeStandInShell, type SessionReply } from '../../tests/window/shell';
import {
  copyAndCut,
  copyAndCutAsDrawn,
  rangeOf,
  SAVE,
  SCAN_LINE,
  START_SETUP,
  setupShown,
  setupStarted,
  TURN_ON,
} from '../../tests/window/sign_in';
import { aSession, OWES_THE_SECOND_FACTOR, owingTheSetup, signedIn } from '../../tests/window/start';

afterEach(() => {
  undraw();
  removeStandInShell();
});

/** The ten recovery codes of the board, which the confirmation answers. */
const CODES = [
  '7K2M-9QXD-4T8R-HV3N-6WPC-1ZBY',
  'Q4NH-2VXT-8M6K-PD7R-3WZC-9YB5',
  'M8RT-5KXQ-1N4H-ZC6V-7PWD-2YB3',
  'X3VH-6NQK-9T2M-4RDP-8WZC-5YB7',
  'T9KQ-4MXH-7N2V-RD5P-1WZC-6YB8',
  'H5NV-8TQK-2M9X-PD3R-4WZC-7YB1',
  'K6XM-1HQT-5N8V-RD9P-2WZC-3YB4',
  'V2TH-7KQN-3M6X-PD8R-5WZC-9YB6',
  'N4QK-9XHT-6M1V-RD2P-7WZC-8YB5',
  'R8HX-3TQM-4N7K-PD6V-9WZC-1YB2',
];

const copyAllButton = () => screen.getByRole('button', { name: 'Copy all codes' });
const savedButton = () => screen.getByRole('button', { name: 'I have saved them' });

/** The answer of 200 to `Turn on`, which gives {@link CODES}. */
const turnedOn: Extract<Reply, { kind: 'success' }> = {
  kind: 'success',
  status: 200,
  body: { recovery_codes: CODES },
};

/**
 * Shows Set up authenticator, on a stand-in whose asks for the session answer `sessions`, and whose
 * `Turn on` answers `turnOn`, and turns the app on with a code.
 */
async function turnOnSent(turnOn: Reply, sessions: SessionReply[] = [owingTheSetup, signedIn]) {
  const drawn = await setupShown([setupStarted], sessions);
  drawn.shell.replies(TURN_ON, turnOn);
  await screen.findByText(SCAN_LINE);
  await userEvent.type(screen.getByRole('textbox', { name: 'Code from the app' }), '421337{Enter}');
  return drawn;
}

/**
 * Shows Set up authenticator, on a stand-in whose asks for the session answer `sessions`, turns
 * the app on with a code, and waits until the recovery codes show.
 */
async function codesShown(sessions?: SessionReply[]) {
  const drawn = await turnOnSent(turnedOn, sessions);
  await screen.findByRole('heading', { name: SAVE });
  return drawn;
}

test('sign_in_037_the_codes_show_in_the_answer_s_order_with_copy_all_codes_which_takes_focus_and_no_sign_out', async () => {
  const { root } = await codesShown();

  expect(
    screen.getByText(
      'Each code signs you in once if you lose your app. They are shown only now, so keep them somewhere safe.',
    ),
  ).toBeDefined();
  const list = screen.getByRole('list');
  expect(
    within(list)
      .getAllByRole('listitem')
      .map((code) => code.textContent),
  ).toEqual(CODES);
  await waitFor(() => expect(document.activeElement).toBe(copyAllButton()));
  expect(savedButton()).toBeDefined();
  expect(screen.queryByRole('link', { name: 'Sign out' })).toBeNull();
  expect(screen.queryByText(SCAN_LINE)).toBeNull();
  await expectAccessible(root);
});

test('sign_in_037_the_codes_stay_while_the_window_comes_to_hold_a_session_that_owes_the_setup_no_more', async () => {
  const { shell } = await codesShown();
  expect(screen.getByText(OWES_THE_SECOND_FACTOR)).toBeDefined();

  await act(async () => shell.send('step_owed', null));

  await waitFor(() => expect(screen.queryByText(OWES_THE_SECOND_FACTOR)).toBeNull());
  expect(screen.getByRole('heading', { name: SAVE })).toBeDefined();
  expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(CODES.length);
});

test('sign_in_037_the_codes_go_where_the_session_ends_while_they_show_and_sign_in_shows', async () => {
  const { shell } = await codesShown();

  await act(async () => shell.send('session_ended', null));

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(screen.queryByRole('heading', { name: SAVE })).toBeNull();
});

test('sign_in_038_copy_all_codes_copies_the_codes_one_to_a_line_in_the_answer_s_order', async () => {
  const { shell } = await codesShown();
  shell.answer('copy_secret', () => null);

  await userEvent.click(copyAllButton());

  expect(shell.inputsOf('copy_secret')).toEqual([{ text: CODES.join('\n') }]);
  expect(screen.getByRole('button', { name: 'Copied' })).toBeDefined();
});

test('sign_in_038_a_copy_of_the_codes_that_fails_shows_the_toast_that_names_it', async () => {
  const { shell } = await codesShown();
  shell.refuse('plugin:shell|copy_secret');

  await userEvent.click(copyAllButton());

  const failed = await waitFor(() => toastOf("Couldn't copy the codes"));
  expect(within(failed).getByText('Nothing was changed. Try again.')).toBeDefined();
});

test('sign_in_039_i_have_saved_them_reads_the_session_again_works_meanwhile_and_moves_on_once_the_read_ends', async () => {
  const { shell } = await codesShown([owingTheSetup, { kind: 'waits' }]);

  await userEvent.click(savedButton());
  await userEvent.click(savedButton());

  await shell.sentTimes('session', 2);
  expect(savedButton().getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByRole('heading', { name: SAVE })).toBeDefined();
  await act(async () => shell.answerSessionWaiting(signedIn));

  await waitFor(() => expect(screen.queryByRole('heading', { name: SAVE })).toBeNull());
  expect(screen.getByText(`Signed in as ${aSession.user_id}`)).toBeDefined();
  expect(screen.queryByRole('heading', { name: 'Set up two-step verification' })).toBeNull();
  expect(shell.inputsOf('session')).toHaveLength(2);
  expect(shell.requestsOf(START_SETUP)).toHaveLength(1);
});

test('sign_in_039_a_read_that_fails_keeps_the_codes_says_the_server_can_t_be_reached_and_the_button_takes_a_press', async () => {
  const { shell } = await codesShown([owingTheSetup, { kind: 'unread' }, signedIn]);

  await userEvent.click(savedButton());

  const failed = await waitFor(() => toastOf("Can't reach the server"));
  expect(within(failed).getByText('Check your connection, then try again.')).toBeDefined();
  expect(screen.getByRole('heading', { name: SAVE })).toBeDefined();
  await waitFor(() => expect(savedButton().getAttribute('aria-disabled')).not.toBe('true'));
  await userEvent.click(savedButton());
  await waitFor(() => expect(screen.queryByRole('heading', { name: SAVE })).toBeNull());
  expect(shell.inputsOf('session')).toHaveLength(3);
});

test('sign_in_039_where_the_session_read_still_owes_the_setup_the_codes_go_and_a_setup_starts_again', async () => {
  const { shell } = await codesShown([owingTheSetup, owingTheSetup]);

  await userEvent.click(savedButton());

  expect(await screen.findByText(SCAN_LINE)).toBeDefined();
  expect(screen.queryByRole('heading', { name: SAVE })).toBeNull();
  expect(shell.requestsOf(START_SETUP)).toHaveLength(2);
});

/** The line of the recovery codes. */
const ONCE =
  'Each code signs you in once if you lose your app. They are shown only now, so keep them somewhere safe.';

test('sign_in_046_a_selection_that_holds_a_part_of_the_list_of_the_codes_gives_no_copy_and_no_cut', async () => {
  await codesShown();
  const across = document.createRange();
  across.setStart(screen.getByRole('heading', { name: SAVE }), 0);
  const first = screen.getByText(CODES[0] ?? '');
  across.setEnd(first.firstChild ?? first, 4);

  for (const [what, selected] of [
    ['from the heading into the first code', across],
    ['the last code', rangeOf(screen.getByText(CODES[9] ?? ''))],
    ['the list', rangeOf(screen.getByRole('list'), 'whole')],
  ] as const) {
    expect(copyAndCut(selected), what).toEqual({ copy: true, cut: true });
  }
});

test('sign_in_046_a_selection_of_the_list_of_the_codes_gives_no_copy_and_no_cut_from_the_drawing_that_shows_it', async () => {
  const { shell } = await turnOnSent({ kind: 'waits' });

  const canceled = await copyAndCutAsDrawn(
    () => screen.queryByRole('list'),
    () => shell.answerWaiting(TURN_ON, turnedOn),
  );

  expect(canceled).toEqual({ copy: true, cut: true });
});

test('sign_in_046_a_selection_of_the_heading_alone_or_of_the_line_alone_is_not_canceled', async () => {
  await codesShown();

  for (const [what, selected] of [
    ['the heading', rangeOf(screen.getByRole('heading', { name: SAVE }))],
    ['the line', rangeOf(screen.getByText(ONCE))],
  ] as const) {
    expect(copyAndCut(selected), what).toEqual({ copy: false, cut: false });
  }
});
