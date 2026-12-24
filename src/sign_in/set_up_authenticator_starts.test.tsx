import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  aFrameDrawn,
  expectAccessible,
  expectDisabled,
  expectNoBars,
  expectNoPressTaken,
  expectRightUnder,
  expectStillBars,
  expectToastToGoOnceClosed,
  expectWaiting,
  expectWorking,
  focusComesBackTo,
  moveClock,
  personWithClock,
  personWithTimers,
  pressByKey,
  toastOf,
} from '../../tests/window/page';
import { cancelButton, closedFading, dialogShown, PROOF, PROVE, proveWith } from '../../tests/window/proof';
import type { Reply, StandInShell } from '../../tests/window/shell';
import {
  expectBarsInPlace,
  expectNoteInPlace,
  expectStartAgainInPlace,
  NOTHING_CHANGED,
  RAN_OUT,
  REFERENCE,
  ranOutShown,
  SCAN_LINE,
  SIGN_OUT,
  START_SETUP,
  scanShown,
  setupCodeBoxes,
  setupOf,
  setupShown,
  setupStarted,
  signOutLink,
  startAgainButton,
  TURN_ON,
  turnOnButton,
  UNAVAILABLE,
} from '../../tests/window/sign_in';
import { expectSignOutFails, expectSignOutShowsSignInWithNoLine } from '../../tests/window/sign_out';
import { owingTheSetup } from '../../tests/window/start';

afterEach(undrawAndRemoveStandInShell);

/** The line of a start that was given up in Confirm it's you. */
const GAVE_UP = "Confirm it's you to get a code to scan.";

/** The title of the note, and of the toast, of a start that failed. */
const COULDNT_START = "Couldn't start the setup";

/** A second setup, whose key differs from the first's. */
const anotherSetup = setupOf('KRSXG5CTMVRXEZLU');

test('sign_in_042_start_again_sends_the_start_works_meanwhile_and_shows_the_setup_that_it_answered', async () => {
  const { shell, root } = await ranOutShown();
  shell.replies(START_SETUP, { kind: 'waits' });

  await userEvent.click(startAgainButton());
  await userEvent.click(signOutLink());

  expectWorking(startAgainButton(), true);
  await expectNoPressTaken(
    userEvent.setup(),
    startAgainButton(),
    () => shell.requestsOf(START_SETUP).length,
    2,
  );
  expectDisabled(signOutLink(), true);
  expect(shell.requestsOf(SIGN_OUT)).toEqual([]);
  await expectAccessible(root);
  await act(async () => shell.answerWaiting(START_SETUP, anotherSetup));

  expect(await screen.findByText('KRSX G5CT MVRX EZLU')).toBeDefined();
  expect(screen.getByText(SCAN_LINE)).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(setupCodeBoxes()));
});

test('sign_in_042_too_many_starts_say_when_under_start_again_which_waits_until_then', async () => {
  const person = personWithClock();
  const { shell, root } = await ranOutShown(person);
  shell.replies(START_SETUP, { kind: 'waits' });

  await person.click(startAgainButton());
  await act(async () => shell.answerWaiting(START_SETUP, TOO_MANY));

  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 12 minutes.');
  expectRightUnder(screen.getByRole('status'), startAgainButton());
  expectWaiting(startAgainButton(), true);
  await expectAccessible(root);
  expect(document.activeElement).toBe(startAgainButton());
  await person.keyboard('{Enter}');
  expect(shell.requestsOf(START_SETUP)).toHaveLength(2);
  const starts = () => shell.requestsOf(START_SETUP).length;
  await expectNoPressTaken(person, startAgainButton(), starts, 2);
  moveClock(719_999);
  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 1 minute.');
  expectWaiting(startAgainButton(), true);
  await expectNoPressTaken(person, startAgainButton(), starts, 2);
  moveClock(1);
  expect(screen.queryByRole('status')).toBeNull();
  vi.useRealTimers();
  await userEvent.click(startAgainButton());
  expect(shell.requestsOf(START_SETUP)).toHaveLength(3);

  await act(async () => shell.answerWaiting(START_SETUP, UNAVAILABLE));
  expect(within(root).queryByRole('status')).toBeNull();
  expectWaiting(startAgainButton(), false);
});

test('sign_in_042_another_failure_of_start_again_shows_the_toast_that_names_it_and_an_answered_one_says_nothing', async () => {
  const person = personWithTimers();
  const { shell } = await ranOutShown(person);
  shell.replies(START_SETUP, INTERNAL_ERROR, {
    kind: 'answered',
    code: 'request.reauthentication_required',
  });

  await person.click(startAgainButton());
  const shown = await waitFor(() => toastOf(COULDNT_START));
  expect(within(shown).getByText(NOTHING_CHANGED)).toBeDefined();
  await expectToastToGoOnceClosed(person, COULDNT_START);
  await waitFor(() => expectWorking(startAgainButton(), false));

  await person.click(startAgainButton());
  await waitFor(() => expect(shell.requestsOf(START_SETUP)).toHaveLength(3));
  await waitFor(() => expectWorking(startAgainButton(), false));
  expect(screen.getByText(RAN_OUT)).toBeDefined();
  expect(screen.queryByText(COULDNT_START)).toBeNull();
});

test('sign_in_042_no_answer_of_start_again_shows_the_toast_of_no_connection_and_the_button_takes_a_press_again', async () => {
  const { shell } = await ranOutShown();
  shell.replies(START_SETUP, { kind: 'no_answer' });

  await userEvent.click(startAgainButton());

  expect(await within(screen.getByRole('region')).findByText('No connection')).toBeDefined();
  expect(within(screen.getByRole('region')).queryByText(COULDNT_START)).toBeNull();
  await waitFor(() => expectWorking(startAgainButton(), false));
  expect(screen.getByText(RAN_OUT)).toBeDefined();
});

/**
 * Shows Set up authenticator, whose starts of a setup answer `starts`, as {@link setupShown} does, on
 * a stand-in for the shell that takes the proof of Confirm it's you, with a session whose account
 * owes the setup still: gives the stand-in.
 */
async function setupShownTakingTheProof(starts: Reply[]): Promise<StandInShell> {
  const { shell } = await setupShown(starts);
  shell.replies(PROVE, { kind: 'success', status: 200, body: owingTheSetup.session });
  return shell;
}

/**
 * Shows the note of a start that failed, presses its `Try again`, whose start asks for a proof, and
 * waits until Confirm it's you shows, on a stand-in for the shell that takes the proof and then fails
 * the start: gives the stand-in.
 */
async function proofAskedByTryAgain(): Promise<StandInShell> {
  const shell = await setupShownTakingTheProof([INTERNAL_ERROR, PROOF, INTERNAL_ERROR]);
  await pressByKey(await screen.findByRole('button', { name: 'Try again' }));
  await dialogShown();
  return shell;
}

/** Waits until focus is on the note's `Try again`, and fails unless no dialog shows then, as {@link focusComesBackTo} does. */
function focusOnTryAgain(): Promise<void> {
  return focusComesBackTo(() => screen.getByRole('button', { name: 'Try again' }));
}

test('sign_in_043_where_the_start_that_try_again_sent_asked_for_a_proof_and_then_fails_the_note_s_try_again_takes_focus', async () => {
  const shell = await proofAskedByTryAgain();

  await proveWith();

  await waitFor(() => expect(shell.requestsOf(START_SETUP)).toHaveLength(3));
  await focusOnTryAgain();
});

test('sign_in_043_where_the_start_fails_while_the_dialog_of_the_proof_still_fades_out_the_note_s_try_again_takes_focus_once_it_has_gone', async () => {
  await proofAskedByTryAgain();
  const endTheFade = await closedFading(async () => {
    await proveWith();
    await screen.findByText(COULDNT_START);
  });
  expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);

  await endTheFade();

  expect(screen.queryByRole('dialog')).toBeNull();
  await focusOnTryAgain();
});

test('sign_in_043_a_start_that_fails_shows_the_note_of_the_failure_in_the_place_of_the_bars_beside_sign_out_and_try_again_sends_it_again_with_its_bars', async () => {
  const { shell, root } = await setupShown([INTERNAL_ERROR, { kind: 'waits' }]);

  const note = await screen.findByRole('alert');
  expect(note.textContent).toBe(
    `${COULDNT_START}Try again. If it keeps failing, quote reference ${REFERENCE}.`,
  );
  expectNoteInPlace('Set up two-step verification');
  expectNoBars(root);
  expect(screen.getByRole('button', { name: 'Copy reference' })).toBeDefined();
  expectWaiting(signOutLink(), false);
  await expectAccessible(root);
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(shell.requestsOf(START_SETUP)).toHaveLength(2);
  expectStillBars(root);
  expectBarsInPlace('Set up two-step verification');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  expectDisabled(signOutLink(), true);
  await act(async () => shell.answerWaiting(START_SETUP, setupStarted));
  expect(await screen.findByText(SCAN_LINE)).toBeDefined();
});

test('sign_in_043_no_answer_and_an_answered_failure_of_the_start_show_the_note_with_their_lines', async () => {
  for (const [failure, line] of [
    [{ kind: 'no_answer' as const }, 'Check your connection, then try again.'],
    [{ kind: 'answered' as const, code: 'request.email_unverified' }, 'Try again.'],
  ] as const) {
    await setupShown([failure]);

    expect((await screen.findByRole('alert')).textContent).toBe(`${COULDNT_START}${line}`);
    expect(screen.queryByRole('button', { name: 'Copy reference' })).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_043_where_the_start_that_try_again_sent_fails_too_the_note_s_try_again_takes_focus', async () => {
  await setupShown([INTERNAL_ERROR, INTERNAL_ERROR]);
  const first = await screen.findByRole('button', { name: 'Try again' });

  await pressByKey(first);

  await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).not.toBe(first));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' }));
});

test('sign_in_043_a_start_refused_for_a_fresh_proof_again_once_the_proof_passed_shows_the_note', async () => {
  // The start that Confirm it's you's proof sent again is refused as the first was (SHELL-067).
  const shell = await setupShownTakingTheProof([PROOF, PROOF]);
  await dialogShown();

  await proveWith();

  expect((await screen.findByRole('alert')).textContent).toBe(
    `${COULDNT_START}Try again. If it keeps failing, quote reference ${REFERENCE}.`,
  );
  expect(screen.queryByText(GAVE_UP)).toBeNull();
  expect(shell.requestsOf(START_SETUP)).toHaveLength(2);
});

/**
 * Gives up, by `Cancel` of Confirm it's you, the start that asks for a proof, and fails unless
 * the line of a start that was given up shows, with `Start again`, which has focus while the dialog
 * still fades out, and still once the dialog has gone and the page has drawn the frame after it.
 */
async function expectStartAgainToHoldFocusAsTheDialogFades(): Promise<void> {
  await dialogShown();
  const endTheFade = await closedFading(async () => {
    await userEvent.click(cancelButton());
    await screen.findByText(GAVE_UP);
  });
  const startAgain = startAgainButton();
  expect(screen.getByRole('dialog')).toBeDefined();
  expect(document.activeElement).toBe(startAgain);

  await endTheFade();
  await aFrameDrawn();

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(startAgainButton()).toBe(startAgain);
  expect(document.activeElement).toBe(startAgain);
}

test('sign_in_044_start_again_takes_focus_while_the_dialog_still_fades_out_and_keeps_it_once_it_has_gone', async () => {
  await setupShown([PROOF]);

  await expectStartAgainToHoldFocusAsTheDialogFades();
});

/**
 * Shows Set up authenticator, whose start asks for a proof, gives the start up by `Cancel` of Confirm
 * it's you, and waits until {@link GAVE_UP} shows. Gives what {@link setupShown} gives, and the line.
 */
async function startGivenUp() {
  const drawn = await setupShown([PROOF]);
  await dialogShown();
  await userEvent.click(cancelButton());
  return { ...drawn, line: await screen.findByText(GAVE_UP) };
}

test('sign_in_044_a_start_given_up_in_confirm_it_s_you_shows_the_line_and_start_again_which_takes_focus', async () => {
  const { root, line } = await startGivenUp();

  await waitFor(() => expect(document.activeElement).toBe(startAgainButton()));
  expectStartAgainInPlace(line);
  expect(screen.queryByRole('alert')).toBeNull();
  await expectAccessible(root);
});

test('sign_in_042_start_again_after_a_start_given_up_in_confirm_it_s_you_sends_the_start_and_shows_the_setup', async () => {
  const { shell } = await startGivenUp();
  shell.replies(START_SETUP, setupStarted);

  await userEvent.click(startAgainButton());

  expect(await screen.findByText(SCAN_LINE)).toBeDefined();
  expect(shell.requestsOf(START_SETUP)).toHaveLength(2);
});

test('sign_in_044_a_start_of_the_note_s_try_again_given_up_shows_the_line_and_start_again_which_takes_focus_and_keeps_it', async () => {
  await setupShown([INTERNAL_ERROR, PROOF]);
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

  await expectStartAgainToHoldFocusAsTheDialogFades();
});

test('sign_in_022_sign_out_of_set_up_authenticator_ends_the_session_and_sign_in_shows_with_no_line', async () => {
  await expectSignOutShowsSignInWithNoLine(() => scanShown());
});

test('sign_in_022_while_sign_out_of_set_up_authenticator_is_under_way_it_takes_no_press_the_boxes_wait_and_turn_on_start_again_and_try_again_are_disabled', async () => {
  const { shell, root } = await scanShown();
  shell.replies(SIGN_OUT, { kind: 'waits' });
  shell.replies(TURN_ON, { kind: 'waits' });

  await userEvent.click(signOutLink());
  await userEvent.click(turnOnButton());

  expectWaiting(signOutLink(), true);
  await expectNoPressTaken(userEvent.setup(), signOutLink(), () => shell.requestsOf(SIGN_OUT).length, 1);
  expectDisabled(turnOnButton(), true);
  expectWaiting(setupCodeBoxes(), true);
  expect(shell.requestsOf(TURN_ON)).toEqual([]);
  await expectAccessible(root);

  for (const shown of [ranOutShown, () => setupShown([INTERNAL_ERROR])]) {
    undrawAndRemoveStandInShell();
    const next = await shown();
    next.shell.replies(SIGN_OUT, { kind: 'waits' });
    await screen.findByRole('link', { name: 'Sign out' });
    await waitFor(() => expectWaiting(signOutLink(), false));
    await userEvent.click(signOutLink());
    const again = screen.getByRole('button', { name: /^(Start again|Try again)$/u });
    await userEvent.click(again);

    expectDisabled(again, true);
    expect(next.shell.requestsOf(START_SETUP)).toHaveLength(1);
  }
});

test('sign_in_022_a_sign_out_of_set_up_authenticator_that_fails_shows_the_toast_that_names_it_and_takes_a_press_again', async () => {
  const { shell } = await scanShown();

  await expectSignOutFails(shell, 'Set up two-step verification');
});
