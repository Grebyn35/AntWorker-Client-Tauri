import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { aFrameDrawn, focusComesBackTo } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  CHANGE,
  change,
  changesSent,
  changing,
  codeBoxes,
  currentField,
  NEW,
  newField,
  RECOVERY,
  recoveryField,
  sendButton,
  typesPasswords,
} from '../../tests/window/passwords';
import { WRONG_CODE, WRONG_RECOVERY } from '../../tests/window/proof';
import {
  button,
  CHANGE_PASSWORD,
  dialog,
  dialogs,
  FACTORS,
  factorsFrame,
  isGone,
  NO_APP,
  presses,
  WITH_APP,
} from '../../tests/window/security';
import { fieldErrors, refusal } from '../../tests/window/sign_in';

test('security_020_a_code_that_is_refused_beside_a_password_leaves_it_the_focus', async () => {
  for (const [pointer, field] of [
    ['/current_password', currentField],
    ['/password', newField],
  ] as const) {
    await changing([fieldErrors('/code', pointer)], WITH_APP);

    await userEvent.click(sendButton());

    expect(await within(dialog(CHANGE)).findByText(WRONG_CODE)).toBeDefined();
    expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field());
    undrawAndRemoveStandInShell();
  }
});

test('security_020_where_the_api_asks_for_a_code_the_boxes_show_with_focus_and_the_code_goes_too', async () => {
  const shell = await changing([refusal(403, 'auth.second_factor_required'), { kind: 'waits' }]);
  await typesPasswords();

  await userEvent.click(sendButton());

  await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
  expect(within(dialog(CHANGE)).queryByRole('alert')).toBeNull();
  await userEvent.type(codeBoxes(), '482915');
  await userEvent.click(sendButton());
  expect(changesSent(shell)[1]).toEqual(change({ code: '482915' }));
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

    await userEvent.click(sendButton());

    await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
    expect(codeBoxes().value).toBe('');
    expect(codeBoxes().getAttribute('aria-invalid')).toBe(String(isWrong));
    undrawAndRemoveStandInShell();
  }
});

test('security_017_each_opening_asks_for_the_code_of_the_app_first_in_empty_boxes', async () => {
  await changing([], WITH_APP);
  await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
  await userEvent.type(recoveryField(), '7K2M');
  await userEvent.click(dialogs(CHANGE, 'Cancel'));
  await isGone(CHANGE);

  await presses('Change password');

  expect(codeBoxes().value).toBe('');
  expect(within(dialog(CHANGE)).queryByLabelText('Recovery code')).toBeNull();
});

test('security_017_esc_in_the_field_of_a_code_closes_the_dialog_too_with_the_focus_back_on_the_button', async () => {
  await changing([], WITH_APP);
  await userEvent.click(codeBoxes());
  await aFrameDrawn();

  await userEvent.keyboard('{Escape}');

  await isGone(CHANGE);
  await focusComesBackTo(() => button('Change password'));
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

test('security_017_the_field_of_a_code_goes_with_the_app_also_once_the_api_refused_or_asked_for_a_code', async () => {
  const removed = factorsFrame('second_factor.removed');
  for (const [failure, factors, frames] of [
    [refusal(403, 'auth.wrong_second_factor'), [WITH_APP, NO_APP], [removed]],
    // An app that another device added, of which the page learns later, and which goes again.
    [
      refusal(403, 'auth.second_factor_required'),
      [NO_APP, WITH_APP, NO_APP],
      [factorsFrame('second_factor.enabled'), removed],
    ],
    // One of which the page learns nothing until it reads that it has gone, in an answer of its own.
    [refusal(403, 'auth.second_factor_required'), [NO_APP, { ...NO_APP }], [removed]],
  ] as const) {
    const shell = await changing([failure, { kind: 'waits' }], ...factors);
    await userEvent.click(sendButton());
    await waitFor(() => expect(document.activeElement).toBe(codeBoxes()));
    for (const frame of frames) {
      const reads = shell.requestsOf(FACTORS).length;
      await act(async () => shell.frame(frame));
      await waitFor(() => expect(shell.requestsOf(FACTORS)).toHaveLength(reads + 1));
      await settled();
    }

    await waitFor(() => expect(within(dialog(CHANGE)).queryByRole('link')).toBeNull());
    await typesPasswords();
    await userEvent.click(sendButton());

    expect(changesSent(shell)[1]).toEqual(change());
    undrawAndRemoveStandInShell();
  }
});

test('security_017_the_field_of_a_code_that_went_with_the_app_shows_as_at_first_with_another', async () => {
  const shell = await changing([refusal(403, 'auth.wrong_second_factor')], WITH_APP, NO_APP, WITH_APP);
  await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
  await userEvent.click(sendButton());
  await within(dialog(CHANGE)).findByText(WRONG_RECOVERY);
  await userEvent.type(recoveryField(), '7K2M');
  await act(async () => shell.frame(factorsFrame('second_factor.removed')));
  await waitFor(() => expect(within(dialog(CHANGE)).queryByRole('link')).toBeNull());

  await act(async () => shell.frame(factorsFrame('second_factor.enabled')));

  await waitFor(() => expect(codeBoxes().value).toBe(''));
  expect(codeBoxes().getAttribute('aria-invalid')).toBe('false');
  expect(within(dialog(CHANGE)).queryByRole('alert')).toBeNull();
});

test('security_017_the_field_of_a_code_that_goes_while_the_focus_is_in_another_leaves_it_there', async () => {
  const shell = await changing([], WITH_APP, NO_APP);
  await userEvent.click(newField());
  await aFrameDrawn();

  await act(async () => shell.frame(factorsFrame('second_factor.removed')));

  await waitFor(() => expect(within(dialog(CHANGE)).queryByRole('link')).toBeNull());
  expect(document.activeElement).toBe(newField());
});

test('security_017_a_read_that_still_finds_the_app_leaves_the_field_of_a_code_as_it_is', async () => {
  const shell = await changing([], WITH_APP, { ...WITH_APP, recovery_codes_left: 7 });
  await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
  await userEvent.type(recoveryField(), '7K2M');

  await act(async () => shell.frame(factorsFrame('recovery_codes.issued')));

  // On the page under the dialog.
  expect(await screen.findByText('7 of 10 left')).toBeDefined();
  expect(recoveryField().value).toBe('7K2M');
});

test('security_019_the_mark_of_a_password_stays_as_the_field_of_a_code_goes_with_the_app', async () => {
  const shell = await changing([fieldErrors('/current_password', '/code')], WITH_APP, NO_APP);
  await userEvent.click(sendButton());
  await within(dialog(CHANGE)).findByText(WRONG_CODE);

  await act(async () => shell.frame(factorsFrame('second_factor.removed')));

  await waitFor(() => expect(within(dialog(CHANGE)).queryByText(WRONG_CODE)).toBeNull());
  expect(within(dialog(CHANGE)).getByText('Enter your current password.')).toBeDefined();
});

test('security_020_what_shows_as_the_answer_comes_says_whether_the_boxes_show_so', async () => {
  for (const [failure, isWrong] of [
    [refusal(403, 'auth.second_factor_required'), false],
    [refusal(403, 'auth.wrong_second_factor'), true],
  ] as const) {
    const shell = await changing([{ kind: 'waits' }], WITH_APP, NO_APP);
    await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));
    await userEvent.type(recoveryField(), RECOVERY);
    await userEvent.click(sendButton());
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

  await userEvent.click(sendButton());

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

    await userEvent.click(sendButton());

    const said = await within(dialog(CHANGE)).findByText(WRONG_CODE);
    expect(said.getAttribute('role')).toBe('alert');
    expect(codeBoxes().value).toBe('');
    expect(codeBoxes().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(codeBoxes());
    await userEvent.type(codeBoxes(), '1');
    expect(within(dialog(CHANGE)).getByText(WRONG_CODE)).toBeDefined();
    await userEvent.click(sendButton());
    expect(changesSent(shell)).toHaveLength(2);
    expect(within(dialog(CHANGE)).queryByText(WRONG_CODE)).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('security_020_the_link_to_the_other_field_leaves_the_mark_of_a_password', async () => {
  await changing([fieldErrors('/current_password', '/code')], WITH_APP);
  await userEvent.click(sendButton());
  await within(dialog(CHANGE)).findByText(WRONG_CODE);

  await userEvent.click(dialogs(CHANGE, 'Use a recovery code', 'link'));

  expect(within(dialog(CHANGE)).queryByText(WRONG_CODE)).toBeNull();
  expect(within(dialog(CHANGE)).getByText('Enter your current password.')).toBeDefined();
});

test('security_020_a_wrong_code_of_an_account_whose_app_the_page_didnt_know_of_shows_the_boxes_so', async () => {
  await changing([refusal(403, 'auth.wrong_second_factor')]);

  await userEvent.click(sendButton());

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

    await userEvent.click(sendButton());

    expect(await within(dialog(CHANGE)).findByText(WRONG_RECOVERY)).toBeDefined();
    expect(recoveryField().value).toBe('');
    expect(document.activeElement).toBe(recoveryField());
    await userEvent.click(dialogs(CHANGE, 'Use the authenticator app', 'link'));
    expect(codeBoxes().getAttribute('aria-invalid')).toBe('false');
    expect(within(dialog(CHANGE)).queryByRole('alert')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});
