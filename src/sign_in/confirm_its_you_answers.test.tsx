import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  expectDisabled,
  expectNoPressTaken,
  expectWaiting,
  expectWorking,
} from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, expectRightUnder, holderOf } from '../../tests/window/page';
import {
  APP_LINE,
  cancelButton,
  codeAsked,
  codeBoxes,
  continueButton,
  dialog,
  PROVE,
  PROVED,
  passwordOf,
  proofAsked,
  proveWith,
  recoveryAsked,
  recoveryField,
  WRONG_CODE,
  WRONG_PASSWORD,
  WRONG_RECOVERY,
} from '../../tests/window/proof';
import type { StandInShell } from '../../tests/window/shell';
import {
  CODE,
  expectCodeRefused,
  expectWrongCode,
  fieldErrors,
  fieldErrorsOfAnotherCode,
  PASSWORD,
  passwordRow,
  RECOVERY,
  REFERENCE,
  refusal,
  typeAndPress,
  UNAVAILABLE,
} from '../../tests/window/sign_in';

/**
 * Fails where `line` doesn't stand right above the dialog's buttons: the element that holds
 * `Cancel` and `Continue` stands right under it, as `expectRightUnder` reads it.
 */
function expectAboveTheButtons(line: Element): void {
  expectRightUnder(holderOf(cancelButton(), continueButton()), line);
}

test('sign_in_027_a_wrong_password_is_marked_keeps_what_was_typed_and_says_so_under_it_and_takes_focus', async () => {
  await proofAsked([refusal(403, 'auth.wrong_password')]);

  await typeAndPress(passwordOf(), PASSWORD, continueButton);

  const line = await within(dialog()).findByRole('alert');
  expect(line.textContent).toBe(WRONG_PASSWORD);
  expectRightUnder(line, passwordRow(dialog()));
  expect(passwordOf().getAttribute('aria-invalid')).toBe('true');
  expect(passwordOf().value).toBe(PASSWORD);
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
});

test('sign_in_027_a_field_error_of_the_password_says_enter_your_password_and_the_password_keeps_what_was_typed', async () => {
  await proofAsked([fieldErrors('/password'), fieldErrors('/password')]);

  for (const typed of ['', PASSWORD]) {
    await proveWith(typed);

    await waitFor(() => expect(within(dialog()).getByRole('alert').textContent).toBe('Enter your password.'));
    expectRightUnder(within(dialog()).getByRole('alert'), passwordRow(dialog()));
    expect(passwordOf().getAttribute('aria-invalid')).toBe('true');
    expect(passwordOf().value).toBe(typed);
  }
});

test('sign_in_027_a_wrong_code_of_the_app_or_its_field_error_empties_and_marks_the_boxes_and_says_so_and_the_password_keeps_what_was_typed', async () => {
  await codeAsked([refusal(403, 'auth.wrong_second_factor'), fieldErrors('/code')]);

  for (let tried = 0; tried < 2; tried += 1) {
    await expectWrongCode(codeBoxes, WRONG_CODE, continueButton);
    expect(passwordOf().value).toBe(PASSWORD);
    expect(passwordOf().getAttribute('aria-invalid')).not.toBe('true');
  }
});

test('sign_in_027_a_wrong_recovery_code_or_its_field_error_empties_and_marks_its_field_and_says_so', async () => {
  await recoveryAsked([refusal(403, 'auth.wrong_second_factor'), fieldErrors('/recovery_code')]);

  for (let tried = 0; tried < 2; tried += 1) {
    await typeAndPress(recoveryField(), RECOVERY, continueButton);
    await waitFor(() => expect(recoveryField().value).toBe(''));
    expect(within(dialog()).getByRole('alert').textContent).toBe(WRONG_RECOVERY);
    expectRightUnder(within(dialog()).getByRole('alert'), recoveryField());
    expect(recoveryField().getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  }
});

test('sign_in_027_a_wrong_code_where_no_field_of_a_code_showed_shows_the_boxes_marked', async () => {
  await proofAsked([refusal(403, 'auth.wrong_second_factor')]);

  await proveWith();

  await expectCodeRefused(codeBoxes, WRONG_CODE);
  expect(within(dialog()).getByText(APP_LINE)).toBeDefined();
});

test('sign_in_027_field_errors_of_the_password_and_of_the_code_mark_both_and_focus_goes_to_the_password', async () => {
  await codeAsked([fieldErrors('/code', '/password')]);

  await userEvent.keyboard(`${CODE}{Enter}`);

  await waitFor(() => expect(within(dialog()).getAllByRole('alert')).toHaveLength(2));
  expectRightUnder(within(dialog()).getByText('Enter your password.'), passwordRow(dialog()));
  expectRightUnder(within(dialog()).getByText(WRONG_CODE), codeBoxes());
  expect(passwordOf().getAttribute('aria-invalid')).toBe('true');
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
  expect([passwordOf().value, codeBoxes().value]).toEqual([PASSWORD, '']);
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
});

test('sign_in_027_a_wrong_password_or_a_field_error_of_the_password_alone_leaves_the_code_as_typed_and_unmarked', async () => {
  await codeAsked([refusal(403, 'auth.wrong_password'), fieldErrors('/password')]);
  await userEvent.keyboard(CODE);

  for (const said of [WRONG_PASSWORD, 'Enter your password.']) {
    await userEvent.click(continueButton());

    await waitFor(() => expect(within(dialog()).getByRole('alert').textContent).toBe(said));
    expect(codeBoxes().value).toBe(CODE);
    expect(codeBoxes().getAttribute('aria-invalid')).not.toBe('true');
  }
});

test('sign_in_027_the_next_press_of_continue_takes_the_marks_and_the_lines_away', async () => {
  for (const [shown, field, typed] of [
    [() => proofAsked([refusal(403, 'auth.wrong_password'), { kind: 'waits' }]), passwordOf, PASSWORD],
    [() => codeAsked([refusal(403, 'auth.wrong_second_factor'), { kind: 'waits' }]), codeBoxes, CODE],
    [
      () => recoveryAsked([refusal(403, 'auth.wrong_second_factor'), { kind: 'waits' }]),
      recoveryField,
      RECOVERY,
    ],
  ] as const) {
    await shown();
    await userEvent.type(field(), `${typed}{Enter}`);
    await within(dialog()).findByRole('alert');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    // A letter takes neither away.
    await userEvent.type(field(), '1');
    expect(within(dialog()).getByRole('alert')).toBeDefined();
    expect(field().getAttribute('aria-invalid')).toBe('true');

    await userEvent.keyboard('{Enter}');

    expect(within(dialog()).queryByRole('alert')).toBeNull();
    expect(field().getAttribute('aria-invalid')).not.toBe('true');
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_027_the_mark_of_the_password_stays_as_the_link_shows_the_other_code', async () => {
  await codeAsked([refusal(403, 'auth.wrong_password')]);
  await userEvent.click(continueButton());
  await waitFor(() => expect(within(dialog()).getByRole('alert').textContent).toBe(WRONG_PASSWORD));

  await userEvent.click(within(dialog()).getByRole('link', { name: 'Use a recovery code' }));

  expect(recoveryField()).toBeDefined();
  expect(within(dialog()).getByRole('alert').textContent).toBe(WRONG_PASSWORD);
  expect(passwordOf().getAttribute('aria-invalid')).toBe('true');
});

/**
 * Answers the proof that waits on `shell` with {@link PROVED}, which closes the dialog, moves the clock
 * past what React Aria's scope of focus leaves for the next frame as the dialog goes, and fails unless
 * no dialog shows: the next test would meet the dialog, or what waits for that frame, otherwise.
 */
async function closedByTheProof(shell: StandInShell): Promise<void> {
  await act(async () => shell.answerWaiting(PROVE, PROVED));
  moveClock(1_000);
  expect(screen.queryByRole('dialog')).toBeNull();
}

test('sign_in_028_too_many_tries_says_when_above_the_buttons_empties_the_password_and_until_then_the_fields_and_continue_wait_and_show_password_and_the_link_are_disabled', async () => {
  const { shell } = await codeAsked([{ kind: 'waits' }]);
  const person = personWithClock();

  await person.keyboard(`${CODE}{Enter}`);
  await act(async () => shell.answerWaiting(PROVE, TOO_MANY));

  const line = within(dialog()).getByRole('status');
  expect(line.textContent).toBe('Too many tries. You can try again in 12 minutes.');
  expectAboveTheButtons(line);
  expect(passwordOf().value).toBe('');
  expectWaiting(passwordOf(), true);
  expectWaiting(codeBoxes(), true);
  expectDisabled(within(dialog()).getByRole('button', { name: 'Show password' }), true);
  expectWaiting(continueButton(), true);
  expectDisabled(cancelButton(), false);
  const link = within(dialog()).getByRole('link', { name: 'Use a recovery code' });
  expectDisabled(link, true);
  await expectAccessible(dialog());
  await person.click(link);
  expect(within(dialog()).queryByRole('textbox', { name: 'Recovery code' })).toBeNull();
  const proofs = () => shell.requestsOf(PROVE).length;
  await expectNoPressTaken(person, continueButton(), proofs, 2);

  moveClock(719_999);
  expect(within(dialog()).getByRole('status').textContent).toBe(
    'Too many tries. You can try again in 1 minute.',
  );
  expectWaiting(passwordOf(), true);
  expectWaiting(codeBoxes(), true);
  expectDisabled(within(dialog()).getByRole('button', { name: 'Show password' }), true);
  expectDisabled(link, true);
  expectWaiting(continueButton(), true);
  await expectNoPressTaken(person, continueButton(), proofs, 2);
  moveClock(1);
  expect(within(dialog()).queryByRole('status')).toBeNull();
  expectWaiting(passwordOf(), false);
  expectWaiting(codeBoxes(), false);
  expectWaiting(continueButton(), false);
  await person.click(within(dialog()).getByRole('link', { name: 'Use a recovery code' }));
  expectWaiting(recoveryField(), false);
  const show = within(dialog()).getByRole('button', { name: 'Show password' });
  expectDisabled(show, false);
  await person.click(show);
  expect(passwordOf().type).toBe('text');
  await person.click(within(dialog()).getByRole('link', { name: 'Use the authenticator app' }));
  expectWaiting(codeBoxes(), false);
  await person.type(passwordOf(), `${PASSWORD}{Enter}`);
  expect(shell.requestsOf(PROVE)).toHaveLength(3);

  await act(async () => shell.answerWaiting(PROVE, UNAVAILABLE));
  expect(within(dialog()).queryByRole('status')).toBeNull();
  expect(passwordOf().value).toBe(PASSWORD);
  expectWaiting(continueButton(), false);
  await person.click(continueButton());
  expect(shell.requestsOf(PROVE)).toHaveLength(4);
  await closedByTheProof(shell);
});

test('sign_in_028_too_many_tries_where_the_field_of_a_recovery_code_shows_has_the_field_wait_and_its_link_disabled_until_then', async () => {
  const { shell } = await recoveryAsked([{ kind: 'waits' }]);
  const person = personWithClock();

  await person.keyboard(`${RECOVERY}{Enter}`);
  await act(async () => shell.answerWaiting(PROVE, TOO_MANY));

  const link = within(dialog()).getByRole('link', { name: 'Use the authenticator app' });
  expectWaiting(recoveryField(), true);
  expectDisabled(link, true);
  await expectAccessible(dialog());
  moveClock(720_000);
  expectWaiting(recoveryField(), false);
  expectWaiting(link, false);

  await person.type(passwordOf(), `${PASSWORD}{Enter}`);
  await closedByTheProof(shell);
});

test('sign_in_029_another_refusal_shows_the_line_above_the_buttons_with_the_reference_and_the_dialog_keeps_what_was_typed', async () => {
  await proofAsked([INTERNAL_ERROR, { kind: 'waits' }]);

  await proveWith();

  const line = await within(dialog()).findByRole('alert');
  expect(line.textContent).toBe(`Couldn't confirm it's you. Try again, or quote reference ${REFERENCE}.`);
  const copy = within(dialog()).getByRole('button', { name: 'Copy reference' });
  expectAboveTheButtons(holderOf(line, copy));
  expect(passwordOf().value).toBe(PASSWORD);
  await expectAccessible(dialog());

  await userEvent.type(passwordOf(), 'x');
  expect(within(dialog()).getByRole('alert')).toBeDefined();
  await userEvent.keyboard('{Enter}');
  expect(within(dialog()).queryByRole('alert')).toBeNull();
});

test('sign_in_029_too_many_tries_with_no_wait_field_errors_of_no_field_that_shows_and_field_errors_of_another_code_show_the_line_and_the_code_or_the_recovery_code_stays', async () => {
  // Each field of a code, what shows it, what is typed in it, and its pointer, and the field of the
  // other code, which the field errors name beside `/email` while it doesn't show.
  for (const [shown, field, typed, named, other] of [
    [codeAsked, codeBoxes, CODE, '/code', '/recovery_code'],
    [recoveryAsked, recoveryField, RECOVERY, '/recovery_code', '/code'],
  ] as const) {
    await shown([
      refusal(429, 'request.rate_limited'),
      fieldErrors('/email', other),
      // TEST-04's exception: field errors of a refusal of another code than `request.invalid_fields`.
      fieldErrorsOfAnotherCode('/password', named),
    ]);
    await userEvent.keyboard(typed);

    for (let tried = 0; tried < 3; tried += 1) {
      await userEvent.keyboard('{Enter}');
      const line = await within(dialog()).findByRole('alert');
      expect(line.textContent).toBe(`Couldn't confirm it's you. Try again, or quote reference ${REFERENCE}.`);
      expect(field().value).toBe(typed);
      expect(field().getAttribute('aria-invalid')).not.toBe('true');
      expect(passwordOf().getAttribute('aria-invalid')).not.toBe('true');
    }
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_029_an_answer_that_the_copy_doesnt_document_shows_the_line_with_no_reference', async () => {
  await proofAsked([{ kind: 'undocumented' }]);

  await proveWith();

  expect((await within(dialog()).findByRole('alert')).textContent).toBe(
    "Couldn't confirm it's you. Try again.",
  );
  expect(within(dialog()).queryByRole('button', { name: 'Copy reference' })).toBeNull();
});

test('sign_in_029_no_answer_shows_the_toast_of_no_connection_and_answered_says_nothing_and_the_dialog_stays_with_what_was_typed', async () => {
  const { shell, outcome } = await codeAsked([
    { kind: 'no_answer' },
    { kind: 'answered', code: 'request.unauthenticated' },
  ]);

  await userEvent.keyboard(`${CODE}{Enter}`);
  expect(await screen.findByText('No connection')).toBeDefined();
  expect(within(dialog()).queryByRole('alert')).toBeNull();
  expect(codeBoxes().value).toBe(CODE);

  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(shell.requestsOf(PROVE)).toHaveLength(3));
  await waitFor(() => expectWorking(continueButton(), false));
  expect(within(dialog()).queryByRole('alert')).toBeNull();
  expect(screen.queryByText("Couldn't confirm it's you")).toBeNull();
  expect(screen.getAllByText('No connection')).toHaveLength(1);
  expect(passwordOf().value).toBe(PASSWORD);
  expect(codeBoxes().value).toBe(CODE);
  expect(outcome.ended).toBe(false);
});
