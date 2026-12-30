import { waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, TOO_MANY } from '../../tests/window/answers';
import {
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
  change,
  changesSent,
  changing,
  codeBoxes,
  currentField,
  NEW,
  newField,
  OLD,
  RECOVERY,
  recoveryField,
  sendButton,
  typesPasswords,
} from '../../tests/window/passwords';
import { expectToastOf } from '../../tests/window/profile';
import { WRONG_CODE, WRONG_PASSWORD } from '../../tests/window/proof';
import {
  button,
  CHANGE_PASSWORD,
  CHANGED,
  dialog,
  dialogs,
  holdsTheChanged,
  isGone,
  leaves,
  presses,
  WITH_APP,
} from '../../tests/window/security';
import { fieldErrors, refusal } from '../../tests/window/sign_in';

test('security_017_change_password_opens_the_dialog_of_two_empty_fields_with_focus_on_the_first', async () => {
  await changing();

  const open = dialog(CHANGE);
  expect(within(open).getByRole('heading', { name: 'Change password' })).toBeDefined();
  const line = within(open).getByText('Every other device is signed out.');
  const how = within(open).getByText('At least 8 characters.');
  expectInOrder(line, currentField(), newField(), how, dialogs(CHANGE, 'Cancel'), sendButton());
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

  expectInOrder(newField(), codeBoxes(), dialogs(CHANGE, 'Use a recovery code', 'link'), sendButton());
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
  expect(changesSent(shell)).toEqual([]);
});

test('security_018_a_press_and_enter_in_a_field_send_the_two_passwords_and_nothing_goes_or_closes_meanwhile', async () => {
  for (const press of [() => userEvent.click(sendButton()), () => userEvent.keyboard('{Enter}')]) {
    const shell = await changing([{ kind: 'waits' }]);
    await typesPasswords();

    await press();

    expect(changesSent(shell)).toEqual([change()]);
    expectWorking(sendButton(), true);
    expectWaiting(currentField(), true);
    expectWaiting(newField(), true);
    expectDisabled(dialogs(CHANGE, 'Cancel'), true);
    await expectNoPressTaken(userEvent.setup(), sendButton(), () => changesSent(shell).length, 1);
    await userEvent.keyboard('{Escape}');
    await settled();
    expect(dialog(CHANGE)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('security_018_what_is_no_password_is_sent_too', async () => {
  const shell = await changing([{ kind: 'waits' }]);

  await userEvent.click(sendButton());

  expect(changesSent(shell)).toEqual([
    { operation: CHANGE_PASSWORD, body: { current_password: '', password: '' } },
  ]);
});

test('security_018_what_is_no_code_is_sent_too_in_the_field_that_shows', async () => {
  const shell = await changing([fieldErrors('/code'), { kind: 'waits' }], WITH_APP);

  await userEvent.click(sendButton());
  await within(dialog(CHANGE)).findByText(WRONG_CODE);
  await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
  await userEvent.click(sendButton());

  const nothing = { current_password: '', password: '' };
  expect(changesSent(shell)).toEqual([
    { operation: CHANGE_PASSWORD, body: { ...nothing, code: '' } },
    { operation: CHANGE_PASSWORD, body: { ...nothing, recovery_code: '' } },
  ]);
});

test('security_018_the_passwords_go_as_they_were_typed_with_the_spaces_at_their_ends', async () => {
  const shell = await changing([{ kind: 'waits' }]);
  await userEvent.type(currentField(), ` ${OLD} `);
  await userEvent.type(newField(), ` ${NEW} `);

  await userEvent.click(sendButton());

  expect(changesSent(shell)).toEqual([
    { operation: CHANGE_PASSWORD, body: { current_password: ` ${OLD} `, password: ` ${NEW} ` } },
  ]);
});

test('security_018_the_code_of_the_app_goes_with_them_or_a_recovery_code_in_its_field', async () => {
  const shell = await changing([{ kind: 'waits' }], WITH_APP);
  await typesPasswords(NEW, '482915');
  await userEvent.click(sendButton());
  expect(changesSent(shell)).toEqual([change({ code: '482915' })]);
  expectWaiting(codeBoxes(), true);
  expectDisabled(dialogs(CHANGE, 'Use a recovery code', 'link'), true);
  await act(async () => shell.answerWaiting(CHANGE_PASSWORD, fieldErrors('/code')));

  await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
  await userEvent.type(recoveryField(), RECOVERY);
  await userEvent.click(sendButton());

  expect(changesSent(shell)[1]).toEqual(change({ recovery_code: RECOVERY }));
});

test('security_018_once_the_password_is_changed_the_dialog_closes_the_window_holds_the_session_and_a_toast_says_so', async () => {
  const shell = await changing([CHANGED]);
  await typesPasswords();

  await userEvent.click(sendButton());

  await isGone(CHANGE);
  expect(holdsTheChanged()).toBe(true);
  const toast = toastOf('Password changed');
  expect(within(toast).getByText('Every other device was signed out.')).toBeDefined();
  await focusComesBackTo(() => button('Change password'));
  expect(changesSent(shell)).toHaveLength(1);
});

test('security_018_a_password_that_is_changed_once_the_person_left_the_page_is_said_and_its_session_held', async () => {
  const shell = await changing([{ kind: 'waits' }]);
  await typesPasswords();
  await userEvent.click(sendButton());
  await leaves();

  await act(async () => shell.answerWaiting(CHANGE_PASSWORD, CHANGED));

  await waitFor(() => expect(toastOf('Password changed')).toBeDefined());
  expect(holdsTheChanged()).toBe(true);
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

    await userEvent.click(sendButton());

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
    await userEvent.click(sendButton());
    expect(changesSent(shell)).toHaveLength(2);
    expect(field().getAttribute('aria-invalid')).not.toBe('true');
    undrawAndRemoveStandInShell();
  }
});

test('security_019_a_refused_password_leaves_the_code_that_was_typed', async () => {
  await changing([refusal(403, 'auth.wrong_password')], WITH_APP);
  await typesPasswords(NEW, '482915');

  await userEvent.click(sendButton());

  await within(dialog(CHANGE)).findByText(WRONG_PASSWORD);
  expect(codeBoxes().value).toBe('482915');
});

test('security_019_where_both_are_refused_each_says_so_and_the_first_takes_focus', async () => {
  await changing([fieldErrors('/password', '/current_password')]);

  await userEvent.click(sendButton());

  expect(await within(dialog(CHANGE)).findByText('Enter your current password.')).toBeDefined();
  expect(newField().getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(currentField());
});

test('security_021_after_too_many_tries_the_button_waits_with_a_line_above_it_and_enter_sends_nothing', async () => {
  const shell = await changing([TOO_MANY]);
  await typesPasswords();

  await userEvent.click(sendButton());

  const line = await within(dialog(CHANGE)).findByText('Too many tries. You can try again in 12 minutes.');
  expect(line.getAttribute('role')).toBe('status');
  expectInOrder(newField(), line, dialogs(CHANGE, 'Cancel'), sendButton());
  expectWaiting(sendButton(), true);
  await expectNoPressTaken(userEvent.setup(), sendButton(), () => changesSent(shell).length, 1);
  await userEvent.type(newField(), '{Enter}');
  expect(changesSent(shell)).toHaveLength(1);
  expect(currentField().value).toBe(OLD);
});

test('security_021_any_other_failure_is_said_above_the_buttons_and_the_dialog_keeps_what_was_typed', async () => {
  for (const failure of failuresOfEachKind('request.email_unverified')) {
    const shell = await changing([failure, { kind: 'waits' }], WITH_APP);
    await typesPasswords(NEW, '482915');

    await userEvent.click(sendButton());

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
    expectWorking(sendButton(), false);
    await userEvent.click(sendButton());
    expect(changesSent(shell)).toHaveLength(2);
    expect(within(dialog(CHANGE)).queryByRole('alert')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_021_a_failure_that_comes_once_the_dialog_has_gone_is_a_toast', async () => {
  for (const failure of [refusal(403, 'auth.wrong_password'), TOO_MANY]) {
    const shell = await changing([{ kind: 'waits' }]);
    await userEvent.click(sendButton());
    await leaves();

    await act(async () => shell.answerWaiting(CHANGE_PASSWORD, failure));

    const toast = await waitFor(() => toastOf("Couldn't change the password"));
    await userEvent.click(within(toast).getByRole('button', { name: 'Close' }));
    undrawAndRemoveStandInShell();
  }
});
