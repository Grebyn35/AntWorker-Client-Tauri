import { screen, waitFor, within } from '@testing-library/dom';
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
import { ADD, ADDED, addedField, adding, NEW } from '../../tests/window/passwords';
import { expectToastOf } from '../../tests/window/profile';
import { PROOF } from '../../tests/window/proof';
import { WITHOUT_GOOGLE } from '../../tests/window/providers';
import {
  ADD_PASSWORD,
  button,
  dialog,
  dialogs,
  GITHUB_WAY,
  GITLAB_WAY,
  GOOGLE_WAY,
  givesTheProofUp,
  isGone,
  leaves,
  presses,
  requestsSent,
  rowsOf,
  WAYS,
  waysRead,
} from '../../tests/window/security';
import type { StandInShell } from '../../tests/window/shell';
import { fieldErrors, refusal } from '../../tests/window/sign_in';

/** The button of the dialog that sends the password. */
const send = () => dialogs(ADD, 'Add password');

/** The passwords that the window sent `shell`. */
const sent = (shell: StandInShell) => shell.requestsOf(ADD_PASSWORD);

test('security_022_add_password_opens_the_dialog_with_focus_on_its_field_and_names_the_providers', async () => {
  for (const [providers, line] of [
    [
      [GITHUB_WAY],
      "You'll be able to sign in with your email address and this password, as well as through GitHub.",
    ],
    [
      [GITHUB_WAY, GITLAB_WAY, GOOGLE_WAY],
      "You'll be able to sign in with your email address and this password, as well as through GitHub or Google.",
    ],
    [[GITLAB_WAY], "You'll be able to sign in with your email address and this password."],
  ] as const) {
    await adding([], { password: null, providers: [...providers] });

    const how = within(dialog(ADD)).getByText('At least 8 characters.');
    expectInOrder(
      within(dialog(ADD)).getByRole('heading', { name: ADD }),
      within(dialog(ADD)).getByText(line),
      addedField(),
      how,
      dialogs(ADD, 'Cancel'),
      send(),
    );
    expect(addedField().value).toBe('');
    expect(addedField().autocomplete).toBe('new-password');
    expect(dialogs(ADD, 'Show password')).toBeDefined();
    expectNoCopyAndNoCut(addedField());
    await expectAccessible(dialog(ADD));
    undrawAndRemoveStandInShell();
  }
});

test('security_022_the_line_names_no_provider_that_this_app_cant_ask', async () => {
  for (const [providers, line] of [
    [
      [GITHUB_WAY, GOOGLE_WAY],
      "You'll be able to sign in with your email address and this password, as well as through GitHub.",
    ],
    [[GOOGLE_WAY], "You'll be able to sign in with your email address and this password."],
  ] as const) {
    await adding([], { password: null, providers: [...providers] }, WITHOUT_GOOGLE);

    expect(within(dialog(ADD)).getByText(line)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('security_022_cancel_and_esc_close_the_dialog_a_press_outside_it_doesnt_and_each_opening_is_empty', async () => {
  const shell = await adding();
  for (const close of [() => userEvent.click(dialogs(ADD, 'Cancel')), () => userEvent.keyboard('{Escape}')]) {
    await userEvent.type(addedField(), NEW);
    await userEvent.click(document.querySelector('.modal__backdrop') as Element);
    // The press took the focus, which React Aria gives back in the next frame.
    await waitFor(() => expect(document.activeElement).toBe(addedField()));
    expect(addedField().value).toBe(NEW);

    await close();

    await isGone(ADD);
    await focusComesBackTo(() => button('Add password'));
    await presses('Add password');
    await waitFor(() => expect(document.activeElement).toBe(addedField()));
    expect(addedField().value).toBe('');
  }
  expect(sent(shell)).toEqual([]);
});

test('security_023_a_press_and_enter_send_the_password_and_nothing_goes_or_closes_meanwhile', async () => {
  for (const press of [() => userEvent.click(send()), () => userEvent.keyboard('{Enter}')]) {
    const shell = await adding([{ kind: 'waits' }]);
    await userEvent.type(addedField(), NEW);

    await press();

    expect(sent(shell)).toEqual([{ operation: ADD_PASSWORD, body: { password: NEW } }]);
    expectWorking(send(), true);
    expectWaiting(addedField(), true);
    expectDisabled(dialogs(ADD, 'Cancel'), true);
    await expectNoPressTaken(userEvent.setup(), send(), () => sent(shell).length, 1);
    await userEvent.keyboard('{Escape}');
    await settled();
    expect(dialog(ADD)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('security_023_the_password_goes_as_it_was_typed_with_the_spaces_at_its_ends', async () => {
  const shell = await adding([{ kind: 'waits' }]);
  await userEvent.type(addedField(), ` ${NEW} `);

  await userEvent.click(send());

  expect(sent(shell)).toEqual([{ operation: ADD_PASSWORD, body: { password: ` ${NEW} ` } }]);
});

test('security_023_the_dialog_waits_while_the_proof_that_the_api_asks_for_stands_over_it', async () => {
  const shell = await adding([PROOF, ADDED]);
  shell.replies(WAYS, waysRead({ password: null, providers: [GITHUB_WAY] }));
  const [field, cancel, add] = [addedField(), dialogs(ADD, 'Cancel'), send()];

  await userEvent.click(add);

  await screen.findByRole('dialog', { name: "Confirm it's you" });
  expectWorking(add, true);
  expectWaiting(field, true);
  expectDisabled(cancel, true);
  await givesTheProofUp();
  expectWorking(send(), false);
  expect(within(dialog(ADD)).queryByRole('alert')).toBeNull();
  expect(sent(shell)).toHaveLength(1);
});

test('security_023_once_the_password_is_added_the_page_shows_it_with_focus_on_its_button_and_a_toast', async () => {
  await adding([ADDED]);
  await userEvent.type(addedField(), NEW);

  await userEvent.click(send());

  await isGone(ADD);
  expect(rowsOf('Sign-in methods').slice(0, 2)).toEqual([
    ['Password', 'Set on Mar 12, 2026', 'Change password', 'Remove'],
    ['GitHub', 'Connected on Apr 2, 2026', 'Disconnect'],
  ]);
  expect(
    within(toastOf('Password added')).getByText(
      'You can now sign in with your email address and this password.',
    ),
  ).toBeDefined();
  await focusComesBackTo(() => button('Change password'));
});

test('security_023_a_password_that_is_added_once_the_person_left_the_page_is_said', async () => {
  const shell = await adding([{ kind: 'waits' }]);
  await userEvent.type(addedField(), NEW);
  await userEvent.click(send());
  await leaves();

  await act(async () => shell.answerWaiting(ADD_PASSWORD, ADDED));

  await waitFor(() => expect(toastOf('Password added')).toBeDefined());
});

test('security_024_a_refused_password_is_said_under_its_field_until_the_next_press', async () => {
  for (const [typed, line] of [
    ['seven77', 'At least 8 characters.'],
    ['password1', 'This password is too easy to guess. Choose another.'],
  ] as const) {
    const shell = await adding([fieldErrors('/password'), { kind: 'waits' }]);
    await userEvent.type(addedField(), typed);

    await userEvent.click(send());

    await waitFor(() => expect(addedField().getAttribute('aria-invalid')).toBe('true'));
    expect(within(dialog(ADD)).getByText(line)).toBeDefined();
    expect(addedField().value).toBe(typed);
    expect(document.activeElement).toBe(addedField());
    await userEvent.type(addedField(), 'x');
    expect(within(dialog(ADD)).getByText(line)).toBeDefined();
    await userEvent.click(send());
    expect(sent(shell)).toHaveLength(2);
    expect(addedField().getAttribute('aria-invalid')).not.toBe('true');
    undrawAndRemoveStandInShell();
  }
});

test('security_024_any_other_failure_is_said_above_the_buttons_and_the_dialog_keeps_what_was_typed', async () => {
  for (const failure of failuresOfEachKind('request.email_unverified')) {
    const shell = await adding([failure]);
    await userEvent.type(addedField(), NEW);

    await userEvent.click(send());

    if (failure.kind === 'no_answer' || failure.kind === 'answered') {
      await expectToastOf(failure, "Couldn't add the password");
      expect(within(dialog(ADD)).queryByRole('alert')).toBeNull();
    } else {
      const line = await within(dialog(ADD)).findByRole('alert');
      expect(line.textContent).toMatch(/^Couldn't add the password\. Try again/);
    }
    expect(addedField().value).toBe(NEW);
    expect(shell.requestsOf(WAYS)).toHaveLength(1);
    undrawAndRemoveStandInShell();
  }
});

test('security_024_after_too_many_tries_the_button_waits_with_a_line_above_it', async () => {
  await adding([TOO_MANY]);

  await userEvent.click(send());

  const line = await within(dialog(ADD)).findByText('Too many tries. You can try again in 12 minutes.');
  expectInOrder(addedField(), line, dialogs(ADD, 'Cancel'));
  expectWaiting(send(), true);
});

test('security_024_where_another_device_added_one_meanwhile_the_ways_are_read_again', async () => {
  const shell = await adding([refusal(409, 'auth.password_already_set')]);

  await userEvent.click(send());

  await within(dialog(ADD)).findByRole('alert');
  await requestsSent(shell, WAYS, 2);
});

test('security_024_a_failure_that_comes_once_the_dialog_has_gone_is_a_toast', async () => {
  const shell = await adding([{ kind: 'waits' }]);
  await userEvent.click(send());
  await act(async () => screen.getByText('To another page').click());

  await act(async () => shell.answerWaiting(ADD_PASSWORD, fieldErrors('/password')));

  await waitFor(() => expect(toastOf("Couldn't add the password")).toBeDefined());
});
