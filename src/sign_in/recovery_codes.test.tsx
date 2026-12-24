import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { copyAndCut, copyAndCutAsDrawn, rangeOf } from '../../tests/window/copy';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  expectAccessible,
  expectNoPressTaken,
  expectWorking,
  personWithClock,
  toastOf,
} from '../../tests/window/page';
import { type CopyingButton, expectFailedCopy, expectPressToCopy } from '../../tests/window/reference';
import type { SessionReply } from '../../tests/window/shell';
import {
  CODES,
  SAVE,
  SCAN_LINE,
  START_SETUP,
  savedButton,
  TURN_ON,
  turnedOn,
  turnOnSent,
} from '../../tests/window/sign_in';
import { aSession, OWES_THE_SECOND_FACTOR, owingTheSetup, signedIn } from '../../tests/window/start';

afterEach(undrawAndRemoveStandInShell);

const copyAllButton = () => screen.getByRole('button', { name: 'Copy all codes' });

/** The sessions that the asks for the session answer by default: {@link owingTheSetup}, then {@link signedIn}. */
const OWING_THEN_SIGNED_IN: SessionReply[] = [owingTheSetup, signedIn];

/**
 * Shows Set up authenticator, on a stand-in whose asks for the session answer `sessions`, turns
 * the app on with a code as `person`, and waits until the recovery codes show.
 */
async function codesShown(sessions: SessionReply[] = OWING_THEN_SIGNED_IN, person?: CopyingButton['person']) {
  const drawn = await turnOnSent(turnedOn, sessions, person);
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

test('sign_in_037_esc_does_nothing_to_the_codes', async () => {
  const { shell } = await codesShown();
  await waitFor(() => expect(document.activeElement).toBe(copyAllButton()));

  await userEvent.keyboard('{Escape}');
  await settled();

  expect(screen.getByRole('heading', { name: SAVE })).toBeDefined();
  expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(CODES.length);
  expect(shell.inputsOf('session')).toHaveLength(1);
});

test('sign_in_037_the_codes_go_where_the_session_ends_while_they_show_and_sign_in_shows', async () => {
  const { shell } = await codesShown();

  await act(async () => shell.send('session_ended', null));

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(screen.queryByRole('heading', { name: SAVE })).toBeNull();
});

/** Shows the recovery codes, to a person whose clock the test moves, and gives their button `Copy all codes`, which copies a secret. */
async function copyAllShown(): Promise<CopyingButton> {
  const person = personWithClock();
  const { shell, root } = await codesShown(undefined, person);
  return { shell, person, holder: () => root, words: 'Copy all codes', command: 'copy_secret' };
}

test('sign_in_038_copy_all_codes_copies_the_codes_one_to_a_line_in_the_answer_s_order', async () => {
  await expectPressToCopy(await copyAllShown(), CODES.join('\n'));
});

test('sign_in_038_a_copy_of_the_codes_that_fails_shows_the_toast_that_names_it', async () => {
  await expectFailedCopy(await copyAllShown(), "Couldn't copy the codes");
});

test('sign_in_039_i_have_saved_them_reads_the_session_again_works_meanwhile_and_moves_on_once_the_read_ends', async () => {
  const { shell, root } = await codesShown([owingTheSetup, { kind: 'waits' }]);

  await userEvent.click(savedButton());

  await shell.sentTimes('session', 2);
  expectWorking(savedButton(), true);
  await expectNoPressTaken(userEvent.setup(), savedButton(), () => shell.inputsOf('session').length, 2);
  expect(screen.getByRole('heading', { name: SAVE })).toBeDefined();
  await expectAccessible(root);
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
  await waitFor(() => expectWorking(savedButton(), false));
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

test('sign_in_046_a_copy_and_a_cut_of_the_list_of_the_codes_that_an_element_stops_on_their_way_are_canceled', async () => {
  await codesShown();

  expect(copyAndCut(rangeOf(screen.getByRole('list'), 'whole'), true)).toEqual({ copy: true, cut: true });
});

test('sign_in_046_a_selection_of_the_list_of_the_codes_gives_no_copy_and_no_cut_from_the_drawing_that_shows_it', async () => {
  const { shell } = await turnOnSent({ kind: 'waits' }, OWING_THEN_SIGNED_IN);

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
