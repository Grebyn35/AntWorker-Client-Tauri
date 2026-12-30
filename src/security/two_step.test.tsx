import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { failuresOfEachKind, INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import {
  expectDisabled,
  expectNoPressTaken,
  expectWaiting,
  expectWorking,
  focusComesBackTo,
} from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, expectInOrder, toastOf } from '../../tests/window/page';
import { expectToastOf } from '../../tests/window/profile';
import { PROOF, PROVE, PROVED } from '../../tests/window/proof';
import {
  BY_PASSWORD,
  button,
  CODES,
  CODES_READ,
  dialog,
  dialogs,
  expectSaidIn,
  FACTORS,
  factorsFrame,
  factorsRead,
  givesTheProofUp,
  hasButton,
  isGone,
  leaves,
  NEW_CODES,
  NO_APP,
  NOTHING,
  presses,
  REMOVE_APP,
  REQUIRED,
  requestsSent,
  rowsOf,
  SETUP_READ,
  START_SETUP,
  savesTheCodes,
  section,
  securityShown,
  WAYS,
  WITH_APP,
  waysRead,
} from '../../tests/window/security';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { refusal } from '../../tests/window/sign_in';

/** The section. */
const twoStep = () => section('Two-step verification');

const OF_CODES = 'Get new recovery codes?';
const OF_APP = 'Remove your authenticator app?';
const SAVE = 'Save your recovery codes';

/** Shows the page of an account with an app, whose second factors are read once, on a stand-in that answers `operation` with `replies`. */
async function withApp(
  operation: Parameters<StandInShell['replies']>[0],
  ...replies: Reply[]
): Promise<StandInShell> {
  const shell = await securityShown({ factors: [factorsRead(WITH_APP), { kind: 'waits' }] });
  shell.replies(operation, ...replies);
  return shell;
}

test('security_025_the_section_of_an_account_with_no_app_offers_to_set_one_up', async () => {
  await securityShown();

  const line = within(twoStep()).getByText('Add an authenticator app as a second step when you sign in.');
  expectInOrder(line, button('Set up'));
  expect(within(twoStep()).queryByRole('list')).toBeNull();
  await expectAccessible(twoStep());
});

test('security_025_the_section_of_an_account_with_an_app_shows_it_and_how_many_codes_are_left', async () => {
  for (const [lastUsedAt, left, used] of [
    ['2026-12-03T10:00:00Z', 8, 'last used on Dec 3, 2026'],
    // The day before, less than a day ago.
    ['2026-12-10T23:00:00Z', 8, 'last used on Dec 10, 2026'],
    ['2026-12-11T00:30:00Z', 1, 'last used today'],
  ] as const) {
    vi.setSystemTime(new Date('2026-12-11T10:00:00Z'));
    await securityShown({
      factors: [
        factorsRead({
          totp: { created_at: '2026-03-12T10:00:00Z', last_used_at: lastUsedAt },
          recovery_codes_left: left,
        }),
      ],
    });

    const line = 'An authenticator app is asked for a code after your password or provider.';
    expectInOrder(within(twoStep()).getByText(line), within(twoStep()).getByRole('list'));
    expect(rowsOf('Two-step verification')).toEqual([
      ['Authenticator app', `Added on Mar 12, 2026 · ${used}`, 'Replace', 'Remove'],
      ['Recovery codes', `${left} of 10 left`, 'New recovery codes'],
    ]);
    expect(hasButton('Set up')).toBe(false);
    expect(within(twoStep()).queryByRole('alert')).toBeNull();
    await expectAccessible(twoStep());
    undrawAndRemoveStandInShell();
  }
});

test('security_026_set_up_and_replace_start_a_setup_and_work_until_the_dialog_opens_on_it', async () => {
  for (const [name, factors, title] of [
    ['Set up', NO_APP, 'Set up authenticator app'],
    ['Replace authenticator app', WITH_APP, 'Replace authenticator app'],
  ] as const) {
    const shell = await securityShown({ factors: [factorsRead(factors)] });
    shell.replies(START_SETUP, { kind: 'waits' });

    await presses(name);

    expect(shell.requestsOf(START_SETUP)).toEqual([{ operation: START_SETUP }]);
    expectWorking(button(name), true);
    if (factors === WITH_APP) {
      expectDisabled(button('Remove authenticator app'), true);
      expectDisabled(button('New recovery codes'), true);
    }
    await expectNoPressTaken(userEvent.setup(), button(name), () => shell.requestsOf(START_SETUP).length, 1);
    expect(screen.queryByRole('dialog')).toBeNull();
    await act(async () => shell.answerWaiting(START_SETUP, SETUP_READ));
    expect(dialog(title)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('security_026_the_setup_starts_once_the_person_proved_who_they_are_and_says_nothing_where_they_gave_it_up', async () => {
  const shell = await securityShown();
  shell.replies(START_SETUP, PROOF, SETUP_READ);
  shell.replies(PROVE, PROVED);
  shell.replies(WAYS, waysRead(BY_PASSWORD));
  const setUp = button('Set up');
  await userEvent.click(setUp);
  const proof = await screen.findByRole('dialog', { name: "Confirm it's you" });
  expectWorking(setUp, true);
  await userEvent.type(await within(proof).findByLabelText('Password'), 'a password{Enter}');
  await screen.findByRole('dialog', { name: 'Set up authenticator app' });
  await userEvent.click(dialogs('Set up authenticator app', 'Cancel'));
  await isGone('Set up authenticator app');
  shell.replies(START_SETUP, PROOF);

  await presses('Set up');
  await givesTheProofUp();

  await settled();
  expectWorking(button('Set up'), false);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await focusComesBackTo(() => button('Set up'));
});

test('security_045_a_button_that_goes_under_the_proof_gives_the_focus_to_the_first_of_the_section_as_the_dialog_ends', async () => {
  for (const [name, factors, next] of [
    ['Set up', [NO_APP, WITH_APP], 'Replace authenticator app'],
    ['Replace authenticator app', [WITH_APP, NO_APP], 'Set up'],
  ] as const) {
    const shell = await securityShown({ factors: factors.map(factorsRead) });
    shell.replies(START_SETUP, PROOF);
    shell.replies(WAYS, waysRead(BY_PASSWORD));
    await presses(name);
    await screen.findByRole('dialog', { name: "Confirm it's you" });
    await act(async () => shell.frame(factorsFrame('second_factor.enabled')));
    await waitFor(() => expect(hasButton(name)).toBe(false));

    await givesTheProofUp();

    await focusComesBackTo(() => button(next));
    undrawAndRemoveStandInShell();
  }
});

test('security_026_too_many_tries_have_the_button_wait_and_any_other_failure_is_a_toast', async () => {
  for (const failure of failuresOfEachKind('request.email_unverified')) {
    const shell = await securityShown();
    shell.replies(START_SETUP, failure);

    await presses('Set up');

    await expectToastOf(failure, "Couldn't start the setup");
    expectWorking(button('Set up'), false);
    undrawAndRemoveStandInShell();
  }
  const shell = await securityShown();
  shell.replies(START_SETUP, TOO_MANY);
  await presses('Set up');
  const line = await within(twoStep()).findByText('Too many tries. Try again in 12 minutes.');
  expect(line.getAttribute('role')).toBe('status');
  expectInOrder(button('Set up'), line);
  expectWaiting(button('Set up'), true);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

/** Presses `Set up`, and leaves the page before the API answers with `reply`. */
async function leftBefore(reply: Exclude<Reply, { kind: 'waits' }>): Promise<void> {
  const shell = await securityShown();
  shell.replies(START_SETUP, { kind: 'waits' });
  await presses('Set up');
  await leaves();
  await act(async () => shell.answerWaiting(START_SETUP, reply));
}

test('security_026_a_setup_that_starts_once_the_person_left_the_page_opens_nothing', async () => {
  await leftBefore(SETUP_READ);

  await settled();
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('security_026_a_failure_that_comes_once_the_person_left_the_page_is_a_toast_also_after_too_many_tries', async () => {
  await leftBefore(TOO_MANY);

  await waitFor(() => expect(toastOf("Couldn't start the setup")).toBeDefined());
  expect(screen.getByText('Too many tries. You can try again in 12 minutes.')).toBeDefined();
});

test('security_033_codes_that_come_once_the_person_left_the_page_are_said_and_show_nowhere', async () => {
  const shell = await withApp(NEW_CODES, { kind: 'waits' });
  await presses('New recovery codes');
  await userEvent.click(dialogs(OF_CODES, 'Get new codes'));
  await leaves();

  await act(async () => shell.answerWaiting(NEW_CODES, CODES_READ));

  await waitFor(() => expect(toastOf('Recovery codes replaced')).toBeDefined());
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('security_034_where_the_person_left_the_page_an_app_that_is_required_is_a_toast_too', async () => {
  const shell = await withApp(REMOVE_APP, { kind: 'waits' });
  await presses('Remove authenticator app');
  await userEvent.click(dialogs(OF_APP, 'Remove app'));
  await leaves();

  await act(async () => shell.answerWaiting(REMOVE_APP, REQUIRED));

  await waitFor(() => expect(toastOf("Couldn't remove the authenticator app")).toBeDefined());
});

test('security_033_new_recovery_codes_asks_first_and_then_shows_the_codes_until_they_are_saved', async () => {
  const shell = await withApp(NEW_CODES, CODES_READ);
  await presses('New recovery codes');
  expect(
    within(dialog(OF_CODES)).getByText('You get ten new codes. The ones you have now stop working.'),
  ).toBeDefined();
  expect(shell.requestsOf(NEW_CODES)).toEqual([]);

  await userEvent.click(dialogs(OF_CODES, 'Get new codes'));

  await isGone(OF_CODES);
  expect(shell.requestsOf(NEW_CODES)).toEqual([{ operation: NEW_CODES }]);
  expect(
    within(dialog(SAVE))
      .getAllByRole('listitem')
      .map(({ textContent }) => textContent),
  ).toEqual(CODES);
  await requestsSent(shell, FACTORS, 2);
  await savesTheCodes();
  expect(
    within(toastOf('Recovery codes replaced')).getByText('The ones you had before no longer work.'),
  ).toBeDefined();
  await focusComesBackTo(() => button('New recovery codes'));
});

test('security_033_where_the_app_was_removed_while_the_codes_show_the_focus_goes_to_set_up', async () => {
  const shell = await securityShown({ factors: [factorsRead(WITH_APP), factorsRead(NO_APP)] });
  shell.replies(NEW_CODES, CODES_READ);
  await presses('New recovery codes');
  await userEvent.click(dialogs(OF_CODES, 'Get new codes'));
  await requestsSent(shell, FACTORS, 2);

  await savesTheCodes();

  await focusComesBackTo(() => button('Set up'));
});

test('security_034_remove_asks_first_and_then_the_section_shows_no_app_with_focus_on_set_up', async () => {
  const shell = await withApp(REMOVE_APP, NOTHING);
  await presses('Remove authenticator app');
  expect(
    within(dialog(OF_APP)).getByText(
      'Sign-in will no longer ask for a code. Your recovery codes stop working.',
    ),
  ).toBeDefined();
  expect(shell.requestsOf(REMOVE_APP)).toEqual([]);

  await userEvent.click(dialogs(OF_APP, 'Remove app'));

  await isGone(OF_APP);
  expect(shell.requestsOf(REMOVE_APP)).toEqual([{ operation: REMOVE_APP }]);
  expect(within(twoStep()).queryByRole('list')).toBeNull();
  expect(toastOf('Two-step verification is off')).toBeDefined();
  await focusComesBackTo(() => button('Set up'));
});

test('security_034_where_the_deployment_requires_an_app_a_line_says_so_until_a_press_of_the_section', async () => {
  const required =
    "This deployment requires an authenticator app, so it can't be removed. To use a different app, replace it.";
  for (const next of ['Replace authenticator app', 'Remove authenticator app', 'New recovery codes']) {
    const shell = await withApp(REMOVE_APP, REQUIRED);
    shell.replies(START_SETUP, { kind: 'waits' });
    await presses('Remove authenticator app');

    await userEvent.click(dialogs(OF_APP, 'Remove app'));

    await isGone(OF_APP);
    const line = within(twoStep()).getByRole('alert');
    expect(line.textContent).toBe(required);
    expectInOrder(within(twoStep()).getByRole('list'), line);
    expect(rowsOf('Two-step verification')).toHaveLength(2);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    // Neither a read of the second factors again nor a button of the other section takes it.
    shell.replies(FACTORS, factorsRead(WITH_APP));
    await act(async () => shell.frame(factorsFrame('recovery_codes.issued')));
    await requestsSent(shell, FACTORS, 2);
    await presses('Change password');
    await userEvent.keyboard('{Escape}');
    await isGone('Change password');
    expect(screen.getByText(required)).toBeDefined();
    await presses(next);
    expect(screen.queryByText(required)).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_035_another_failure_of_either_is_said_in_its_confirmation', async () => {
  for (const [operation, name, title, act, said] of [
    [NEW_CODES, 'New recovery codes', OF_CODES, 'Get new codes', "Couldn't get new recovery codes."],
    [REMOVE_APP, 'Remove authenticator app', OF_APP, 'Remove app', "Couldn't remove the authenticator app."],
  ] as const) {
    const shell = await withApp(operation, INTERNAL_ERROR);
    await presses(name);

    await expectSaidIn(title, act, said);

    expect(shell.requestsOf(FACTORS)).toHaveLength(1);
    undrawAndRemoveStandInShell();
  }
});

test('security_035_where_the_app_was_removed_meanwhile_the_second_factors_are_read_again', async () => {
  const shell = await withApp(NEW_CODES, refusal(409, 'auth.no_second_factor'));
  await presses('New recovery codes');

  await expectSaidIn(OF_CODES, 'Get new codes', "Couldn't get new recovery codes.");

  await requestsSent(shell, FACTORS, 2);
});
