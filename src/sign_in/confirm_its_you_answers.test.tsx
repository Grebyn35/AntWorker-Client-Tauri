import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  expectAccessible,
  expectNoPressTaken,
  expectRightUnder,
  holderOf,
  moveClock,
  personWithClock,
} from '../../tests/window/page';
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
import {
  CODE,
  PASSWORD,
  passwordRow,
  RECOVERY,
  REFERENCE,
  refusal,
  typeAndPress,
  UNAVAILABLE,
} from '../../tests/window/sign_in';

afterEach(undrawAndRemoveStandInShell);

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
  await expectAccessible(dialog());
});

test('sign_in_027_a_field_error_of_the_password_says_enter_your_password_and_the_password_keeps_what_was_typed', async () => {
  const invalid = (code: string) =>
    refusal(400, 'request.invalid_fields', { errors: [{ field: '/password', code }] });
  await proofAsked([invalid('required'), invalid('too_long')]);

  for (const typed of ['', PASSWORD]) {
    await proveWith(typed);

    await waitFor(() => expect(within(dialog()).getByRole('alert').textContent).toBe('Enter your password.'));
    expectRightUnder(within(dialog()).getByRole('alert'), passwordRow(dialog()));
    expect(passwordOf().getAttribute('aria-invalid')).toBe('true');
    expect(passwordOf().value).toBe(typed);
  }
});

test('sign_in_027_a_wrong_code_of_the_app_or_its_field_error_empties_and_marks_the_boxes_and_says_so_and_the_password_keeps_what_was_typed', async () => {
  const invalid = refusal(400, 'request.invalid_fields', { errors: [{ field: '/code', code: 'format' }] });
  await codeAsked([refusal(403, 'auth.wrong_second_factor'), invalid]);

  for (let tried = 0; tried < 2; tried += 1) {
    await typeAndPress(codeBoxes(), CODE, continueButton);
    await waitFor(() => expect(codeBoxes().value).toBe(''));
    expect(within(dialog()).getByRole('alert').textContent).toBe(WRONG_CODE);
    expectRightUnder(within(dialog()).getByRole('alert'), codeBoxes());
    expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
    expect(passwordOf().value).toBe(PASSWORD);
    expect(passwordOf().getAttribute('aria-invalid')).not.toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  }
  await expectAccessible(dialog());
});

test('sign_in_027_a_wrong_recovery_code_or_its_field_error_empties_and_marks_its_field_and_says_so', async () => {
  const invalid = refusal(400, 'request.invalid_fields', {
    errors: [{ field: '/recovery_code', code: 'format' }],
  });
  await recoveryAsked([refusal(403, 'auth.wrong_second_factor'), invalid]);

  for (let tried = 0; tried < 2; tried += 1) {
    await typeAndPress(recoveryField(), RECOVERY, continueButton);
    await waitFor(() => expect(recoveryField().value).toBe(''));
    expect(within(dialog()).getByRole('alert').textContent).toBe(WRONG_RECOVERY);
    expectRightUnder(within(dialog()).getByRole('alert'), recoveryField());
    expect(recoveryField().getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  }
  await expectAccessible(dialog());
});

test('sign_in_027_a_wrong_code_where_no_field_of_a_code_showed_shows_the_boxes_marked', async () => {
  await proofAsked([refusal(403, 'auth.wrong_second_factor')]);

  await proveWith();

  expect((await within(dialog()).findByRole('alert')).textContent).toBe(WRONG_CODE);
  expect(within(dialog()).getByText(APP_LINE)).toBeDefined();
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
});

test('sign_in_027_field_errors_of_the_password_and_of_the_code_mark_both_and_focus_goes_to_the_password', async () => {
  const errors = [
    { field: '/code', code: 'format' },
    { field: '/password', code: 'required' },
  ];
  await codeAsked([refusal(400, 'request.invalid_fields', { errors })]);

  await userEvent.keyboard(`${CODE}{Enter}`);

  await waitFor(() => expect(within(dialog()).getAllByRole('alert')).toHaveLength(2));
  expectRightUnder(within(dialog()).getByText('Enter your password.'), passwordRow(dialog()));
  expectRightUnder(within(dialog()).getByText(WRONG_CODE), codeBoxes());
  expect(passwordOf().getAttribute('aria-invalid')).toBe('true');
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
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

    await userEvent.keyboard('{Enter}');

    expect(within(dialog()).queryByRole('alert')).toBeNull();
    expect(field().getAttribute('aria-invalid')).not.toBe('true');
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_028_too_many_tries_says_when_above_the_buttons_empties_the_password_and_the_fields_show_password_the_link_and_continue_wait_until_then', async () => {
  const { shell } = await codeAsked([{ kind: 'waits' }]);
  const person = personWithClock();

  await person.keyboard(`${CODE}{Enter}`);
  await act(async () =>
    shell.answerWaiting(PROVE, refusal(429, 'request.rate_limited', { retry_after: 720 })),
  );

  const line = within(dialog()).getByRole('status');
  expect(line.textContent).toBe('Too many tries. You can try again in 12 minutes.');
  expectAboveTheButtons(line);
  expect(passwordOf().value).toBe('');
  expect(passwordOf().disabled).toBe(true);
  expect(codeBoxes().disabled).toBe(true);
  expect(within(dialog()).getByRole('button', { name: 'Show password' }).hasAttribute('disabled')).toBe(true);
  expect(continueButton().hasAttribute('disabled')).toBe(true);
  expect(cancelButton().hasAttribute('disabled')).toBe(false);
  const link = within(dialog()).getByRole('link', { name: 'Use a recovery code' });
  expect(link.getAttribute('aria-disabled')).toBe('true');
  await expectAccessible(dialog());
  await person.click(link);
  expect(within(dialog()).queryByRole('textbox', { name: 'Recovery code' })).toBeNull();
  const proofs = () => shell.requestsOf(PROVE).length;
  await expectNoPressTaken(person, continueButton(), proofs, 2);

  moveClock(719_999);
  expect(within(dialog()).getByRole('status').textContent).toBe(
    'Too many tries. You can try again in 1 minute.',
  );
  expect(continueButton().hasAttribute('disabled')).toBe(true);
  await expectNoPressTaken(person, continueButton(), proofs, 2);
  moveClock(1);
  expect(within(dialog()).queryByRole('status')).toBeNull();
  expect(passwordOf().disabled).toBe(false);
  expect(codeBoxes().disabled).toBe(false);
  expect(continueButton().hasAttribute('disabled')).toBe(false);
  await person.click(within(dialog()).getByRole('link', { name: 'Use a recovery code' }));
  expect(recoveryField().disabled).toBe(false);
  const show = within(dialog()).getByRole('button', { name: 'Show password' });
  expect(show.hasAttribute('disabled')).toBe(false);
  await person.click(show);
  expect(passwordOf().type).toBe('text');
  await person.click(within(dialog()).getByRole('link', { name: 'Use the authenticator app' }));
  expect(codeBoxes().disabled).toBe(false);
  await person.type(passwordOf(), `${PASSWORD}{Enter}`);
  expect(shell.requestsOf(PROVE)).toHaveLength(3);

  await act(async () => shell.answerWaiting(PROVE, UNAVAILABLE));
  expect(within(dialog()).queryByRole('status')).toBeNull();
  expect(passwordOf().value).toBe(PASSWORD);
  expect(continueButton().hasAttribute('disabled')).toBe(false);
  await person.click(continueButton());
  expect(shell.requestsOf(PROVE)).toHaveLength(4);
  // The test leaves no dialog open, and moves the clock past what React Aria's scope of focus
  // leaves for the next frame as the dialog goes, which the next test would meet otherwise.
  await act(async () => shell.answerWaiting(PROVE, PROVED));
  moveClock(1_000);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('sign_in_028_too_many_tries_where_the_field_of_a_recovery_code_shows_has_the_field_and_its_link_wait_until_then', async () => {
  const { shell } = await recoveryAsked([{ kind: 'waits' }]);
  const person = personWithClock();

  await person.keyboard(`${RECOVERY}{Enter}`);
  await act(async () =>
    shell.answerWaiting(PROVE, refusal(429, 'request.rate_limited', { retry_after: 720 })),
  );

  const link = within(dialog()).getByRole('link', { name: 'Use the authenticator app' });
  expect(recoveryField().disabled).toBe(true);
  expect(link.getAttribute('aria-disabled')).toBe('true');
  await expectAccessible(dialog());
  moveClock(720_000);
  expect(recoveryField().disabled).toBe(false);
  expect(link.getAttribute('aria-disabled')).not.toBe('true');

  // The test leaves no dialog open, and moves the clock past what React Aria's scope of focus
  // leaves for the next frame as the dialog goes, which the next test would meet otherwise.
  await person.type(passwordOf(), `${PASSWORD}{Enter}`);
  await act(async () => shell.answerWaiting(PROVE, PROVED));
  moveClock(1_000);
  expect(screen.queryByRole('dialog')).toBeNull();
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

  await userEvent.keyboard('{Enter}');
  expect(within(dialog()).queryByRole('alert')).toBeNull();
});

test('sign_in_029_too_many_tries_with_no_wait_and_field_errors_of_no_field_that_shows_show_the_line_and_the_code_or_the_recovery_code_stays', async () => {
  // Each field of a code, what shows it, what is typed in it, and the field of the other code, which
  // the field errors name beside `/email` while it doesn't show.
  for (const [shown, field, typed, other] of [
    [codeAsked, codeBoxes, CODE, '/recovery_code'],
    [recoveryAsked, recoveryField, RECOVERY, '/code'],
  ] as const) {
    const errors = [
      { field: '/email', code: 'format' },
      { field: other, code: 'format' },
    ];
    await shown([refusal(429, 'request.rate_limited'), refusal(400, 'request.invalid_fields', { errors })]);
    await userEvent.keyboard(typed);

    for (let tried = 0; tried < 2; tried += 1) {
      await userEvent.keyboard('{Enter}');
      const line = await within(dialog()).findByRole('alert');
      expect(line.textContent).toBe(`Couldn't confirm it's you. Try again, or quote reference ${REFERENCE}.`);
      expect(field().value).toBe(typed);
      expect(field().getAttribute('aria-invalid')).not.toBe('true');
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
  await waitFor(() => expect(continueButton().getAttribute('aria-disabled')).not.toBe('true'));
  expect(within(dialog()).queryByRole('alert')).toBeNull();
  expect(screen.queryByText("Couldn't confirm it's you")).toBeNull();
  expect(screen.getAllByText('No connection')).toHaveLength(1);
  expect(passwordOf().value).toBe(PASSWORD);
  expect(codeBoxes().value).toBe(CODE);
  expect(outcome.ended).toBe(false);
});
