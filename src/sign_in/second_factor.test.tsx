import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  expectDisabled,
  expectNoPressTaken,
  expectNoWaitLine,
  expectWaiting,
  expectWorking,
  waitLine,
} from '../../tests/window/controls';
import { expectNoCopyAndNoCut } from '../../tests/window/copy';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { codeBoxesNamed, expectAccessible, expectCodeKept, expectRightUnder } from '../../tests/window/page';
import { WRONG_CODE, WRONG_RECOVERY } from '../../tests/window/proof';
import type { Reply } from '../../tests/window/shell';
import {
  boxesOf,
  CHALLENGE,
  CODE,
  challenged,
  created,
  EMAIL,
  emailField,
  expectSixBoxes,
  expectWrongCode,
  fieldErrors,
  fieldErrorsOfAnotherCode,
  labeledInput,
  NOTHING_CHANGED,
  PASSWORD,
  passwordField,
  RECOVERY,
  refusal,
  twoStepShown,
  typeAndPress,
  UNAVAILABLE,
  verifyButton,
} from '../../tests/window/sign_in';
import { USER } from '../../tests/window/start';

/** The line of the code of the authenticator app, which names its boxes. */
const APP_LINE = 'Enter the 6-digit code from your authenticator app.';

/** The line of the field of a recovery code. */
const RECOVERY_LINE =
  'Enter one of the recovery codes you saved when you set up two-step verification. Each works once.';

/** The boxes of the code of the authenticator app, which {@link APP_LINE} names. */
const codeBoxes = () => codeBoxesNamed(APP_LINE);

/** The field of a recovery code. */
const recoveryField = () => labeledInput('Recovery code');

/**
 * Shows the two-step code, types {@link CODE} into its boxes, and presses Enter, which sends
 * `Verify`, whose requests answer `replies`, in turn.
 */
async function codeSent(...replies: Reply[]) {
  const drawn = await twoStepShown(userEvent);
  drawn.shell.replies('POST /v1/sessions/second-factor', ...replies);
  await userEvent.keyboard(`${CODE}{Enter}`);
  return drawn;
}

/** Shows the two-step code, and in it the field of a recovery code, by its link. */
async function recoveryShown() {
  const drawn = await twoStepShown(userEvent);
  await userEvent.click(screen.getByRole('link', { name: 'Use a recovery code' }));
  return drawn;
}

/**
 * Shows the field of a recovery code, as {@link recoveryShown} does, types `typed` into it, and
 * presses Enter, which sends `Verify`, whose request waits.
 */
async function recoverySent(typed = RECOVERY) {
  const drawn = await recoveryShown();
  drawn.shell.replies('POST /v1/sessions/second-factor', { kind: 'waits' });
  await userEvent.type(recoveryField(), `${typed}{Enter}`);
  return drawn;
}

test('sign_in_008_the_two_step_code_shows_its_boxes_its_button_and_its_links_and_focus_starts_on_the_boxes', async () => {
  await twoStepShown(userEvent);

  expect(screen.getByText(APP_LINE)).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  expect(verifyButton()).toBeDefined();
  expect(screen.getByRole('link', { name: 'Use a recovery code' })).toBeDefined();
  expect(screen.getByRole('link', { name: 'Back to sign in' })).toBeDefined();
});

test('sign_in_008_the_six_boxes_take_six_characters_and_no_seventh', async () => {
  await twoStepShown(userEvent);

  await expectSixBoxes(codeBoxes);
});

/**
 * Fails unless the line `line` stands right under the heading, `field` right under the line, and the
 * link `link` right under `Verify`, as `expectRightUnder` reads each: the places of the line, the
 * code boxes and the first link of the two-step code (SIGN_IN-008), which the field of a recovery
 * code and its line and link take (SIGN_IN-009).
 */
function expectCodeInPlace(line: string, field: Element, link: string): void {
  const above = screen.getByText(line);
  expectRightUnder(above, screen.getByRole('heading', { name: 'Two-step verification' }));
  expectRightUnder(field, above);
  expectRightUnder(screen.getByRole('link', { name: link }), verifyButton());
}

test('sign_in_009_use_a_recovery_code_shows_its_field_and_the_link_back_to_the_app_s_code_and_focus_follows', async () => {
  const { root } = await twoStepShown(userEvent);
  expectCodeInPlace(APP_LINE, boxesOf(codeBoxes()), 'Use a recovery code');

  await userEvent.click(screen.getByRole('link', { name: 'Use a recovery code' }));
  expectCodeInPlace(RECOVERY_LINE, screen.getByText('Recovery code'), 'Use the authenticator app');
  expect(recoveryField().getAttribute('placeholder')).toBe('XXXX-XXXX-XXXX-XXXX-XXXX-XXXX');
  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  expect(screen.queryByText(APP_LINE)).toBeNull();
  expect(screen.getAllByRole('textbox')).toEqual([recoveryField()]);
  expect(screen.queryByRole('link', { name: 'Use a recovery code' })).toBeNull();
  await expectAccessible(root);

  await userEvent.click(screen.getByRole('link', { name: 'Use the authenticator app' }));
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  expect(screen.getAllByRole('textbox')).toEqual([codeBoxes()]);
  expect(screen.queryByRole('link', { name: 'Use the authenticator app' })).toBeNull();
  expectCodeInPlace(APP_LINE, boxesOf(codeBoxes()), 'Use a recovery code');
  expect(screen.queryByText(RECOVERY_LINE)).toBeNull();
});

test('sign_in_009_the_field_of_a_recovery_code_gives_no_copy_and_no_cut_of_what_it_holds', async () => {
  await recoveryShown();
  await userEvent.type(recoveryField(), RECOVERY);

  expectNoCopyAndNoCut(recoveryField());
  expect(recoveryField().value).toBe(RECOVERY);
});

test('sign_in_010_verify_and_enter_send_the_challenge_with_the_app_s_code_or_a_recovery_code_that_was_typed', async () => {
  const { shell } = await twoStepShown(userEvent);
  shell.replies('POST /v1/sessions/second-factor', { kind: 'waits' });

  await userEvent.keyboard(CODE);
  await userEvent.click(verifyButton());
  expect(shell.requestsOf('POST /v1/sessions/second-factor')).toEqual([
    { operation: 'POST /v1/sessions/second-factor', body: { challenge: CHALLENGE, code: CODE } },
  ]);

  const second = await twoStepShown(userEvent);
  second.shell.replies('POST /v1/sessions/second-factor', { kind: 'waits' });
  await userEvent.keyboard('42{Enter}');
  expect(second.shell.requestsOf('POST /v1/sessions/second-factor')).toEqual([
    { operation: 'POST /v1/sessions/second-factor', body: { challenge: CHALLENGE, code: '42' } },
  ]);

  for (const typed of [RECOVERY, ' k7qm 3xdt']) {
    const sent = await recoverySent(typed);
    expect(sent.shell.requestsOf('POST /v1/sessions/second-factor')).toEqual([
      {
        operation: 'POST /v1/sessions/second-factor',
        body: { challenge: CHALLENGE, recovery_code: typed },
      },
    ]);
  }
});

test('sign_in_010_while_verify_is_under_way_it_works_the_boxes_wait_and_nothing_more_is_sent', async () => {
  const { shell } = await codeSent({ kind: 'waits' });

  const verify = verifyButton();
  await expectNoPressTaken(
    userEvent.setup(),
    verify,
    () => shell.requestsOf('POST /v1/sessions/second-factor').length,
    1,
  );

  expectWorking(verify, true);
  expectWaiting(codeBoxes(), true);
  expect(shell.requestsOf('POST /v1/sessions/second-factor')).toHaveLength(1);
});

test('sign_in_010_while_verify_is_under_way_the_field_of_a_recovery_code_waits_and_nothing_more_is_sent', async () => {
  const { shell } = await recoverySent();

  await expectNoPressTaken(
    userEvent.setup(),
    verifyButton(),
    () => shell.requestsOf('POST /v1/sessions/second-factor').length,
    1,
  );

  expectWorking(verifyButton(), true);
  expectWaiting(recoveryField(), true);
  expect(shell.requestsOf('POST /v1/sessions/second-factor')).toHaveLength(1);
});

test('sign_in_010_while_verify_is_under_way_the_two_links_are_disabled_and_a_press_of_them_changes_nothing', async () => {
  for (const [sent, field, typed, other] of [
    [() => codeSent({ kind: 'waits' }), codeBoxes, CODE, 'Use a recovery code'],
    [recoverySent, recoveryField, RECOVERY, 'Use the authenticator app'],
  ] as const) {
    const { shell } = await sent();
    const links = [other, 'Back to sign in'].map((name) => screen.getByRole('link', { name }));

    for (const link of links) {
      expectDisabled(link, true);
      await userEvent.click(link);
      expect(field().value).toBe(typed);
    }

    await act(async () => shell.answerWaiting('POST /v1/sessions/second-factor', INTERNAL_ERROR));
    for (const link of links) {
      expectDisabled(link, false);
    }
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_010_the_session_that_the_api_answered_is_the_one_that_the_window_holds', async () => {
  await codeSent(created);

  expect(await screen.findByText(`Signed in as ${USER}`)).toBeDefined();
  expect(screen.queryByRole('heading', { name: 'Two-step verification' })).toBeNull();
});

test('sign_in_011_a_challenge_that_ran_out_goes_back_to_sign_in_which_says_so_and_keeps_the_email', async () => {
  await codeSent(refusal(401, 'auth.invalid_challenge'));

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(screen.getByText('The code took too long. Sign in again to carry on.')).toBeDefined();
  expect(emailField().value).toBe(EMAIL);
  expect(passwordField().value).toBe('');
  await waitFor(() => expect(document.activeElement).toBe(passwordField()));
});

test('sign_in_011_back_to_sign_in_shows_the_form_with_the_email_and_no_line_and_an_empty_password_which_has_focus', async () => {
  await twoStepShown(userEvent);

  await userEvent.click(screen.getByRole('link', { name: 'Back to sign in' }));

  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(screen.queryByText('The code took too long. Sign in again to carry on.')).toBeNull();
  expect(emailField().value).toBe(EMAIL);
  expect(passwordField().value).toBe('');
  await waitFor(() => expect(document.activeElement).toBe(passwordField()));
});

test('sign_in_012_the_field_of_a_code_shows_unmarked_with_no_line_until_the_api_refuses_a_code', async () => {
  await twoStepShown(userEvent);

  for (const [field, link] of [
    [codeBoxes, 'Use a recovery code'],
    [recoveryField, 'Use the authenticator app'],
    [codeBoxes, null],
  ] as const) {
    expect(field().getAttribute('aria-invalid')).not.toBe('true');
    expect(screen.queryByRole('alert')).toBeNull();
    if (link !== null) {
      await userEvent.click(screen.getByRole('link', { name: link }));
    }
  }
});

test('sign_in_012_a_wrong_code_empties_the_boxes_says_so_and_the_same_challenge_takes_the_next', async () => {
  const { shell, root } = await twoStepShown(userEvent);
  shell.replies(
    'POST /v1/sessions/second-factor',
    refusal(401, 'auth.invalid_second_factor'),
    fieldErrors('/code'),
    fieldErrors('/challenge', '/code'),
    { kind: 'waits' },
  );

  for (const _ of [1, 2, 3]) {
    await expectWrongCode(codeBoxes, WRONG_CODE);
  }
  await expectAccessible(root);

  await userEvent.keyboard(`${CODE}{Enter}`);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('false');
  const bodies = shell.requestsOf('POST /v1/sessions/second-factor');
  expect(bodies).toHaveLength(4);
  expect(new Set(bodies.map((request) => JSON.stringify(request)))).toEqual(
    new Set([
      JSON.stringify({
        operation: 'POST /v1/sessions/second-factor',
        body: { challenge: CHALLENGE, code: CODE },
      }),
    ]),
  );
});

test('sign_in_012_a_wrong_recovery_code_says_so_under_its_field', async () => {
  const { shell } = await recoveryShown();
  shell.replies(
    'POST /v1/sessions/second-factor',
    refusal(401, 'auth.invalid_second_factor'),
    fieldErrors('/recovery_code'),
  );

  for (const _ of [1, 2]) {
    await typeAndPress(recoveryField(), RECOVERY, verifyButton);
    expect((await screen.findByRole('alert')).textContent).toBe(WRONG_RECOVERY);
    expectRightUnder(screen.getByRole('alert'), recoveryField());
    expect(recoveryField().value).toBe('');
    expect(recoveryField().getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  }
});

test('sign_in_013_too_many_tries_says_when_under_verify_which_waits_until_then', async () => {
  const person = personWithClock();
  const { shell, root } = await twoStepShown(person);
  shell.replies('POST /v1/sessions/second-factor', { kind: 'waits' });

  await person.keyboard(`${CODE}{Enter}`);
  await act(async () =>
    shell.answerWaiting(
      'POST /v1/sessions/second-factor',
      refusal(429, 'request.rate_limited', { retry_after: 90 }),
    ),
  );
  const verify = verifyButton();
  expect(waitLine().textContent).toBe('Too many tries. Try again in 2 minutes.');
  expectRightUnder(waitLine(), verify);
  expectWaiting(verify, true);
  expectCodeKept(root, codeBoxes(), CODE);
  await expectAccessible(root);
  const proofs = () => shell.requestsOf('POST /v1/sessions/second-factor').length;
  await expectNoPressTaken(person, verify, proofs, 1);

  moveClock(89_999);
  expect(waitLine().textContent).toBe('Too many tries. Try again in 1 minute.');
  expectWaiting(verify, true);
  await person.type(codeBoxes(), `${CODE}{Enter}`);
  expect(shell.requestsOf('POST /v1/sessions/second-factor')).toHaveLength(1);
  await expectNoPressTaken(person, verify, proofs, 1);
  moveClock(1);
  expectNoWaitLine();
  expectWaiting(verify, false);

  await person.click(verify);
  await act(async () => shell.answerWaiting('POST /v1/sessions/second-factor', UNAVAILABLE));
  expect(shell.requestsOf('POST /v1/sessions/second-factor')).toHaveLength(2);
  expectNoWaitLine();
  expectWaiting(verify, false);
});

test('sign_in_013_the_wait_of_verify_goes_with_the_screen_and_the_next_challenge_takes_a_press', async () => {
  const { shell } = await twoStepShown(userEvent);
  shell.replies('POST /v1/sessions/second-factor', TOO_MANY, { kind: 'waits' });
  await userEvent.keyboard(`${CODE}{Enter}`);
  await waitFor(() => expectWaiting(verifyButton(), true));

  await userEvent.click(screen.getByRole('link', { name: 'Back to sign in' }));
  shell.replies('POST /v1/sessions', challenged);
  await userEvent.type(passwordField(), `${PASSWORD}{Enter}`);
  await screen.findByRole('heading', { name: 'Two-step verification' });

  expectWaiting(verifyButton(), false);
  await userEvent.keyboard(`${CODE}{Enter}`);
  expect(shell.requestsOf('POST /v1/sessions/second-factor')).toHaveLength(2);
});

test('sign_in_013_another_failure_shows_the_toast_that_names_the_code_s_check', async () => {
  const { root } = await codeSent(
    INTERNAL_ERROR,
    fieldErrors('/challenge'),
    // TEST-04's exception: field errors of a refusal of another code than `request.invalid_fields`.
    fieldErrorsOfAnotherCode('/code'),
    { kind: 'no_answer' },
  );

  const region = await screen.findByRole('region');
  expect(within(region).getByText(NOTHING_CHANGED)).toBeDefined();
  expect(within(region).getAllByText("Couldn't verify the code")).toHaveLength(1);
  expectCodeKept(root, codeBoxes(), CODE);

  for (const count of [2, 3]) {
    await userEvent.click(verifyButton());
    expect(within(region).getAllByText("Couldn't verify the code")).toHaveLength(count);
    expectCodeKept(root, codeBoxes(), CODE);
  }

  await userEvent.click(verifyButton());
  expect(within(region).getByText('No connection')).toBeDefined();
  expectCodeKept(root, codeBoxes(), CODE);
});

test('sign_in_013_a_field_error_of_the_code_that_doesnt_show_shows_the_toast_and_the_field_keeps_what_was_typed', async () => {
  const { shell, root } = await twoStepShown(userEvent);
  shell.replies('POST /v1/sessions/second-factor', fieldErrors('/recovery_code'), fieldErrors('/code'));

  await typeAndPress(codeBoxes(), CODE, verifyButton);
  const region = await screen.findByRole('region');
  expect(within(region).getAllByText("Couldn't verify the code")).toHaveLength(1);
  expectCodeKept(root, codeBoxes(), CODE);

  await userEvent.click(screen.getByRole('link', { name: 'Use a recovery code' }));
  await typeAndPress(recoveryField(), RECOVERY, verifyButton);
  await waitFor(() => expect(within(region).getAllByText("Couldn't verify the code")).toHaveLength(2));
  expectCodeKept(root, recoveryField(), RECOVERY);
});
