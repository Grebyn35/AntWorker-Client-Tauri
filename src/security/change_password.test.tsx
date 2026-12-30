import { waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, TOO_MANY } from '../../tests/window/answers';
import {
  aFrameDrawn,
  expectDisabled,
  expectNoPressTaken,
  expectWaiting,
  expectWorking,
  focusComesBackTo,
} from '../../tests/window/controls';
import { expectNoCopyAndNoCut } from '../../tests/window/copy';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, expectInOrder, toastOf } from '../../tests/window/page';
import {
  CHANGE,
  changing,
  codeBoxes,
  currentField,
  NEW,
  newField,
  OLD,
  recoveryField,
  typesPasswords,
} from '../../tests/window/passwords';
import { expectToastOf } from '../../tests/window/profile';
import { WRONG_CODE, WRONG_PASSWORD, WRONG_RECOVERY } from '../../tests/window/proof';
import {
  button,
  CHANGE_PASSWORD,
  CHANGED,
  dialog,
  dialogs,
  factorsFrame,
  holdsTheChanged,
  isGone,
  leaves,
  NO_APP,
  presses,
  WITH_APP,
} from '../../tests/window/security';
import type { StandInShell } from '../../tests/window/shell';
import { fieldErrors, refusal } from '../../tests/window/sign_in';

/** The button of the dialog that sends the change. */
const send = () => dialogs(CHANGE, 'Change password');

/** The changes that the window sent `shell`. */
const sent = (shell: StandInShell) => shell.requestsOf(CHANGE_PASSWORD);

/** The recovery code that the tests type. */
const RECOVERY = '7K2M-9QXD-4T8R-HV3N-6WPC-1ZBY';

/** The change with the two passwords that the tests type, and `more`. */
const change = (more: object = {}) => ({
  operation: CHANGE_PASSWORD,
  body: { current_password: OLD, password: NEW, ...more },
});

test('security_017_change_password_opens_the_dialog_of_two_empty_fields_with_focus_on_the_first', async () => {
  await changing();

  const open = dialog(CHANGE);
  expect(within(open).getByRole('heading', { name: 'Change password' })).toBeDefined();
  const line = within(open).getByText('Every other device is signed out.');
  const how = within(open).getByText('At least 8 characters.');
  expectInOrder(line, currentField(), newField(), how, dialogs(CHANGE, 'Cancel'), send());
  expect([currentField().value, newField().value]).toEqual(['', '']);
  expect([currentField().autocomplete, newField().autocomplete]).toEqual([
    'current-password',
    'new-password',
  ]);
  expect(within(open).queryByLabelText('Code from your authenticator app')).toBeNull();
  await expectAccessible(open);
  // Each field shows what it holds by a button of its own.
  const [showCurrent, showNew] = within(open).getAllByRole('button', { name: 'Show password' });
  await userEvent.click(showNew as HTMLElement);
  expect([currentField().type, newField().type]).toEqual(['password', 'text']);
  await userEvent.click(showCurrent as HTMLElement);
  expect(currentField().type).toBe('text');
  for (const field of [currentField(), newField()]) {
    expectNoCopyAndNoCut(field);
  }
});

test('security_017_an_account_with_an_app_is_asked_for_its_code_or_a_recovery_code_in_its_place', async () => {
  await changing([], WITH_APP);

  expectInOrder(newField(), codeBoxes(), dialogs(CHANGE, 'Use a recovery code', 'link'), send());
  await userEvent.type(codeBoxes(), '123');
  await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
  await waitFor(() => expect(document.activeElement).toBe(recoveryField()));
  expect(recoveryField().value).toBe('');
  expectNoCopyAndNoCut(recoveryField());
  expect(within(dialog(CHANGE)).queryByLabelText('Code from your authenticator app')).toBeNull();
  await userEvent.type(recoveryField(), '7K2M');
  await userEvent.click(dialogs(CHANGE, 'Use the authenticator app', 'link'));
  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  expect(codeBoxes().value).toBe('');
});

test('security_017_cancel_and_esc_close_the_dialog_a_press_outside_it_doesnt_and_each_opening_starts_anew', async () => {
  const shell = await changing();
  for (const close of [
    () => userEvent.click(dialogs(CHANGE, 'Cancel')),
    () => userEvent.keyboard('{Escape}'),
  ]) {
    await typesPasswords();
    await userEvent.click(document.querySelector('.modal__backdrop') as Element);
    // The press took the focus, which React Aria gives back in the next frame.
    await waitFor(() => expect(document.activeElement).toBe(newField()));
    expect(newField().value).toBe(NEW);

    await close();

    await isGone(CHANGE);
    await focusComesBackTo(() => button('Change password'));
    await presses('Change password');
    await waitFor(() => expect(document.activeElement).toBe(currentField()));
    expect([currentField().value, newField().value]).toEqual(['', '']);
  }
  expect(sent(shell)).toEqual([]);
});

test('security_018_a_press_and_enter_in_a_field_send_the_two_passwords_and_nothing_goes_or_closes_meanwhile', async () => {
  for (const press of [() => userEvent.click(send()), () => userEvent.keyboard('{Enter}')]) {
    const shell = await changing([{ kind: 'waits' }]);
    await typesPasswords();

    await press();

    expect(sent(shell)).toEqual([change()]);
    expectWorking(send(), true);
    expectWaiting(currentField(), true);
    expectWaiting(newField(), true);
    expectDisabled(dialogs(CHANGE, 'Cancel'), true);
    await expectNoPressTaken(userEvent.setup(), send(), () => sent(shell).length, 1);
    await userEvent.keyboard('{Escape}');
    await settled();
    expect(dialog(CHANGE)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('security_018_what_is_no_password_is_sent_too', async () => {
  const shell = await changing([{ kind: 'waits' }]);

  await userEvent.click(send());

  expect(sent(shell)).toEqual([{ operation: CHANGE_PASSWORD, body: { current_password: '', password: '' } }]);
});

test('security_018_what_is_no_code_is_sent_too_in_the_field_that_shows', async () => {
  const shell = await changing([fieldErrors('/code'), { kind: 'waits' }], WITH_APP);

  await userEvent.click(send());
  await within(dialog(CHANGE)).findByText(WRONG_CODE);
  await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
  await userEvent.click(send());

  const nothing = { current_password: '', password: '' };
  expect(sent(shell)).toEqual([
    { operation: CHANGE_PASSWORD, body: { ...nothing, code: '' } },
    { operation: CHANGE_PASSWORD, body: { ...nothing, recovery_code: '' } },
  ]);
});

test('security_018_the_passwords_go_as_they_were_typed_with_the_spaces_at_their_ends', async () => {
  const shell = await changing([{ kind: 'waits' }]);
  await userEvent.type(currentField(), ` ${OLD} `);
  await userEvent.type(newField(), ` ${NEW} `);

  await userEvent.click(send());

  expect(sent(shell)).toEqual([
    { operation: CHANGE_PASSWORD, body: { current_password: ` ${OLD} `, password: ` ${NEW} ` } },
  ]);
});

test('security_018_the_code_of_the_app_goes_with_them_or_a_recovery_code_in_its_field', async () => {
  const shell = await changing([{ kind: 'waits' }], WITH_APP);
  await typesPasswords(NEW, '482915');
  await userEvent.click(send());
  expect(sent(shell)).toEqual([change({ code: '482915' })]);
  expectWaiting(codeBoxes(), true);
  expectDisabled(dialogs(CHANGE, 'Use a recovery code', 'link'), true);
  await act(async () => shell.answerWaiting(CHANGE_PASSWORD, fieldErrors('/code')));

  await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
  await userEvent.type(recoveryField(), RECOVERY);
  await userEvent.click(send());

  expect(sent(shell)[1]).toEqual(change({ recovery_code: RECOVERY }));
});

test('security_018_once_the_password_is_changed_the_dialog_closes_the_window_holds_the_session_and_a_toast_says_so', async () => {
  const shell = await changing([CHANGED]);
  await typesPasswords();

  await userEvent.click(send());

  await isGone(CHANGE);
  expect(holdsTheChanged()).toBe(true);
  const toast = toastOf('Password changed');
  expect(within(toast).getByText('Every other device was signed out.')).toBeDefined();
  await focusComesBackTo(() => button('Change password'));
  expect(sent(shell)).toHaveLength(1);
});

test('security_019_a_refused_password_is_said_under_its_field_which_keeps_it_and_takes_focus', async () => {
  const long = `${'a'.repeat(129)}`;
  for (const [failure, typed, field, line] of [
    [refusal(403, 'auth.wrong_password'), NEW, currentField, WRONG_PASSWORD],
    [fieldErrors('/current_password'), NEW, currentField, 'Enter your current password.'],
    [fieldErrors('/password'), 'seven77', newField, 'At least 8 characters.'],
    [fieldErrors('/password'), long, newField, 'At most 128 characters.'],
    [fieldErrors('/password'), 'password1', newField, 'This password is too easy to guess. Choose another.'],
  ] as const) {
    const shell = await changing([failure, { kind: 'waits' }]);
    await typesPasswords(typed);

    await userEvent.click(send());

    const said = await within(dialog(CHANGE)).findByText(line);
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(field().getAttribute('aria-describedby')?.split(' ')).toContain(said.closest('[id]')?.id);
    expect(document.activeElement).toBe(field());
    expect([currentField().value, newField().value]).toEqual([OLD, typed]);
    const other = field === currentField ? newField() : currentField();
    expect(other.getAttribute('aria-invalid')).not.toBe('true');
    // An account whose app the page doesn't know of is asked for no code yet.
    expect(within(dialog(CHANGE)).queryByLabelText('Code from your authenticator app')).toBeNull();
    // The mark stays while the person types.
    await userEvent.type(field(), 'x');
    expect(within(dialog(CHANGE)).getByText(line)).toBeDefined();
    await userEvent.click(send());
    expect(sent(shell)).toHaveLength(2);
    expect(field().getAttribute('aria-invalid')).not.toBe('true');
    undrawAndRemoveStandInShell();
  }
});

test('security_019_a_refused_password_leaves_the_code_that_was_typed', async () => {
  await changing([refusal(403, 'auth.wrong_password')], WITH_APP);
  await typesPasswords(NEW, '482915');

  await userEvent.click(send());

  await within(dialog(CHANGE)).findByText(WRONG_PASSWORD);
  expect(codeBoxes().value).toBe('482915');
});

test('security_019_where_both_are_refused_each_says_so_and_the_first_takes_focus', async () => {
  await changing([fieldErrors('/password', '/current_password')]);

  await userEvent.click(send());

  expect(await within(dialog(CHANGE)).findByText('Enter your current password.')).toBeDefined();
  expect(newField().getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(currentField());
});

test('security_020_a_code_that_is_refused_beside_a_password_leaves_it_the_focus', async () => {
  for (const [pointer, field] of [
    ['/current_password', currentField],
    ['/password', newField],
  ] as const) {
    await changing([fieldErrors('/code', pointer)], WITH_APP);

    await userEvent.click(send());

    expect(await within(dialog(CHANGE)).findByText(WRONG_CODE)).toBeDefined();
    expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field());
    undrawAndRemoveStandInShell();
  }
});

test('security_020_where_the_api_asks_for_a_code_the_boxes_show_with_focus_and_the_code_goes_too', async () => {
  const shell = await changing([refusal(403, 'auth.second_factor_required'), { kind: 'waits' }]);
  await typesPasswords();

  await userEvent.click(send());

  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  expect(within(dialog(CHANGE)).queryByRole('alert')).toBeNull();
  await userEvent.type(codeBoxes(), '482915');
  await userEvent.click(send());
  expect(sent(shell)[1]).toEqual(change({ code: '482915' }));
});

test('security_020_the_boxes_show_so_also_where_a_recovery_codes_field_went_with_the_app', async () => {
  for (const [failure, isWrong] of [
    [refusal(403, 'auth.second_factor_required'), false],
    [refusal(403, 'auth.wrong_second_factor'), true],
  ] as const) {
    const shell = await changing([failure], WITH_APP, NO_APP);
    await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
    await userEvent.type(recoveryField(), '7K2M');
    await act(async () => shell.frame(factorsFrame('second_factor.removed')));
    await waitFor(() => expect(within(dialog(CHANGE)).queryByLabelText('Recovery code')).toBeNull());

    await userEvent.click(send());

    await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
    expect(codeBoxes().value).toBe('');
    expect(codeBoxes().getAttribute('aria-invalid')).toBe(String(isWrong));
    undrawAndRemoveStandInShell();
  }
});

test('security_017_the_field_of_a_code_that_goes_with_the_app_gives_its_focus_to_the_first_field', async () => {
  for (const focused of [codeBoxes, () => dialogs(CHANGE, 'Use a recovery code', 'link')]) {
    const shell = await changing([], WITH_APP, NO_APP);
    act(() => focused().focus());
    // For a frame after the focus moved, React Aria gives it back to where it came from by itself.
    await aFrameDrawn();
    expect(document.activeElement).toBe(focused());

    await act(async () => shell.frame(factorsFrame('second_factor.removed')));

    await waitFor(() => expect(within(dialog(CHANGE)).queryByRole('link')).toBeNull());
    expect(document.activeElement).toBe(currentField());
    undrawAndRemoveStandInShell();
  }
});

test('security_020_what_shows_as_the_answer_comes_says_whether_the_boxes_show_so', async () => {
  for (const [failure, isWrong] of [
    [refusal(403, 'auth.second_factor_required'), false],
    [refusal(403, 'auth.wrong_second_factor'), true],
  ] as const) {
    const shell = await changing([{ kind: 'waits' }], WITH_APP, NO_APP);
    await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
    await userEvent.type(recoveryField(), RECOVERY);
    await userEvent.click(send());
    await act(async () => shell.frame(factorsFrame('second_factor.removed')));
    await waitFor(() => expect(within(dialog(CHANGE)).queryByLabelText('Recovery code')).toBeNull());

    await act(async () => shell.answerWaiting(CHANGE_PASSWORD, failure));

    await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
    expect(codeBoxes().getAttribute('aria-invalid')).toBe(String(isWrong));
    expect(within(dialog(CHANGE)).queryByText(/Couldn't change the password/)).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_020_a_code_that_is_asked_for_while_its_field_shows_is_any_other_failure', async () => {
  await changing([refusal(403, 'auth.second_factor_required')], WITH_APP);

  await userEvent.click(send());

  const line = await within(dialog(CHANGE)).findByRole('alert');
  expect(line.textContent).toMatch(/^Couldn't change the password\. Try again/);
});

test('security_020_a_wrong_code_is_said_under_its_field_which_is_emptied_until_the_next_press', async () => {
  for (const failure of [
    refusal(403, 'auth.wrong_second_factor'),
    fieldErrors('/code'),
    fieldErrors('/recovery_code'),
  ]) {
    const shell = await changing([failure, { kind: 'waits' }], WITH_APP);
    await typesPasswords(NEW, '482915');

    await userEvent.click(send());

    const said = await within(dialog(CHANGE)).findByText(WRONG_CODE);
    expect(said.getAttribute('role')).toBe('alert');
    expect(codeBoxes().value).toBe('');
    expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(codeBoxes());
    await userEvent.type(codeBoxes(), '1');
    expect(within(dialog(CHANGE)).getByText(WRONG_CODE)).toBeDefined();
    await userEvent.click(send());
    expect(sent(shell)).toHaveLength(2);
    expect(within(dialog(CHANGE)).queryByText(WRONG_CODE)).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_020_the_link_to_the_other_field_leaves_the_mark_of_a_password', async () => {
  await changing([fieldErrors('/current_password', '/code')], WITH_APP);
  await userEvent.click(send());
  await within(dialog(CHANGE)).findByText(WRONG_CODE);

  await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));

  expect(within(dialog(CHANGE)).queryByText(WRONG_CODE)).toBeNull();
  expect(within(dialog(CHANGE)).getByText('Enter your current password.')).toBeDefined();
});

test('security_020_a_wrong_code_of_an_account_whose_app_the_page_didnt_know_of_shows_the_boxes_so', async () => {
  await changing([refusal(403, 'auth.wrong_second_factor')]);

  await userEvent.click(send());

  expect(await within(dialog(CHANGE)).findByText(WRONG_CODE)).toBeDefined();
  expect(document.activeElement).toBe(codeBoxes());
});

test('security_020_a_wrong_recovery_code_is_said_under_its_field_until_the_link_to_the_other', async () => {
  for (const failure of [
    refusal(403, 'auth.wrong_second_factor'),
    fieldErrors('/code'),
    fieldErrors('/recovery_code'),
  ]) {
    await changing([failure], WITH_APP);
    await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
    await userEvent.type(recoveryField(), RECOVERY);

    await userEvent.click(send());

    expect(await within(dialog(CHANGE)).findByText(WRONG_RECOVERY)).toBeDefined();
    expect(recoveryField().value).toBe('');
    expect(document.activeElement).toBe(recoveryField());
    await userEvent.click(dialogs(CHANGE, 'Use the authenticator app', 'link'));
    expect(codeBoxes().getAttribute('aria-invalid')).toBe('false');
    expect(within(dialog(CHANGE)).queryByRole('alert')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_021_after_too_many_tries_the_button_waits_with_a_line_above_it_and_enter_sends_nothing', async () => {
  const shell = await changing([TOO_MANY]);
  await typesPasswords();

  await userEvent.click(send());

  const line = await within(dialog(CHANGE)).findByText('Too many tries. You can try again in 12 minutes.');
  expect(line.getAttribute('role')).toBe('status');
  expectInOrder(newField(), line, dialogs(CHANGE, 'Cancel'), send());
  expectWaiting(send(), true);
  await expectNoPressTaken(userEvent.setup(), send(), () => sent(shell).length, 1);
  await userEvent.type(newField(), '{Enter}');
  expect(sent(shell)).toHaveLength(1);
  expect(currentField().value).toBe(OLD);
});

test('security_021_any_other_failure_is_said_above_the_buttons_and_the_dialog_keeps_what_was_typed', async () => {
  for (const failure of failuresOfEachKind('request.email_unverified')) {
    const shell = await changing([failure, { kind: 'waits' }], WITH_APP);
    await typesPasswords(NEW, '482915');

    await userEvent.click(send());

    if (failure.kind === 'no_answer' || failure.kind === 'answered') {
      await expectToastOf(failure, "Couldn't change the password");
      expect(within(dialog(CHANGE)).queryByRole('alert')).toBeNull();
    } else {
      const line = await within(dialog(CHANGE)).findByRole('alert');
      expect(line.textContent).toMatch(/^Couldn't change the password\. Try again/);
      expectInOrder(codeBoxes(), line, dialogs(CHANGE, 'Cancel'));
      await userEvent.type(newField(), 'x{Backspace}');
      expect(within(dialog(CHANGE)).getByRole('alert')).toBe(line);
    }
    expect([currentField(), newField(), codeBoxes()].map(({ value }) => value)).toEqual([OLD, NEW, '482915']);
    expectWorking(send(), false);
    await userEvent.click(send());
    expect(sent(shell)).toHaveLength(2);
    expect(within(dialog(CHANGE)).queryByRole('alert')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_021_a_failure_that_comes_once_the_dialog_has_gone_is_a_toast', async () => {
  for (const failure of [refusal(403, 'auth.wrong_password'), TOO_MANY]) {
    const shell = await changing([{ kind: 'waits' }]);
    await userEvent.click(send());
    await leaves();

    await act(async () => shell.answerWaiting(CHANGE_PASSWORD, failure));

    const toast = await waitFor(() => toastOf("Couldn't change the password"));
    await userEvent.click(within(toast).getByRole('button', { name: 'Close' }));
    undrawAndRemoveStandInShell();
  }
});
